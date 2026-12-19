"""Send a published digest to all confirmed subscribers."""

import logging
from datetime import datetime, timezone

import mistune
from tenacity import before_sleep_log, retry, stop_after_attempt, wait_exponential

from sqlmodel import Session, select

from app.models import (
    Digest,
    DigestSend,
    DigestStatus,
    SendStatus,
    Subscriber,
)
from app.digest.email import send_digest_email

logger = logging.getLogger(__name__)


# Renderer that escapes raw HTML blocks in the markdown source,
# preventing injection from unexpected LLM output.
_markdown = mistune.create_markdown(escape=True)


def markdown_to_html(md: str) -> str:
    """Convert markdown prose to simple HTML for email (raw HTML escaped)."""
    return _markdown(md)


@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(min=1, max=10),
    before_sleep=before_sleep_log(logger, logging.WARNING),
    reraise=True,
)
def _send_one(
    email: str,
    unsubscribe_token: str,
    digest_title: str,
    digest_html: str,
    digest_id: int,
    idempotency_key: str,
) -> None:
    send_digest_email(
        email, unsubscribe_token, digest_title, digest_html, digest_id, idempotency_key
    )


def send_digest_to_subscribers(session: Session, digest: Digest) -> dict:
    """Send a digest to all confirmed, non-unsubscribed subscribers.

    Commits a DigestSend record after each email, so a run that is interrupted
    or partly fails can be repeated without emailing anyone twice.

    Returns a summary dict with sent/failed/skipped counts.
    """
    digest_html = markdown_to_html(digest.summary_md)

    subscribers = session.exec(
        select(Subscriber)
        .where(Subscriber.confirmed_at != None)  # noqa: E711
        .where(Subscriber.unsubscribed_at == None)  # noqa: E711
    ).all()

    sent = 0
    failed = 0
    skipped = 0

    for sub in subscribers:
        send_record = session.exec(
            select(DigestSend)
            .where(DigestSend.digest_id == digest.id)
            .where(DigestSend.subscriber_id == sub.id)
        ).first()
        if send_record and send_record.status == SendStatus.sent:
            skipped += 1
            continue

        send_record = send_record or DigestSend(digest_id=digest.id, subscriber_id=sub.id)

        try:
            _send_one(
                email=sub.email,
                unsubscribe_token=sub.unsubscribe_token,
                digest_title=digest.title,
                digest_html=digest_html,
                digest_id=digest.id,
                idempotency_key=f"digest-{digest.id}-{sub.id}",
            )
            send_record.status = SendStatus.sent
            send_record.sent_at = datetime.now(timezone.utc)
            sent += 1
        except Exception as e:
            logger.error("Failed to send digest %d to %s: %s", digest.id, sub.email, e)
            send_record.status = SendStatus.failed
            failed += 1

        session.add(send_record)
        session.commit()

    # A failure leaves the digest unsent so the writer can send it again.
    if failed == 0 and sent + skipped > 0:
        digest.status = DigestStatus.sent
        digest.sent_at = datetime.now(timezone.utc)
        session.add(digest)
        session.flush()
    elif failed > 0:
        logger.error(
            "Digest %d: %d of %d sends failed, not marking it sent",
            digest.id, failed, len(subscribers),
        )

    return {"sent": sent, "failed": failed, "skipped": skipped}


def send_test_email(digest: Digest, email: str) -> None:
    """Send a single test email for QA (doesn't create DigestSend records)."""
    digest_html = markdown_to_html(digest.summary_md)
    # Use a dummy unsubscribe token for test emails
    send_digest_email(
        email=email,
        unsubscribe_token="test-preview",
        digest_title=f"[TEST] {digest.title}",
        digest_html=digest_html,
        digest_id=digest.id,
    )
