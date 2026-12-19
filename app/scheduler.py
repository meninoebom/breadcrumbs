"""In-process weekly digest scheduler using APScheduler.

Two jobs:
- Sunday 2pm UTC (6am PT): generate a draft digest for the past week
- Tuesday 2pm UTC (6am PT): publish the draft and send to subscribers
"""

import logging
from collections.abc import Callable
from datetime import date

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from sqlmodel import Session, col, select

from app.db import engine
from app.digest.generate import (
    NothingToSummarize,
    generate_digest,
    generate_monthly_digest,
    get_current_month_bounds,
    get_current_week_bounds,
)
from app.digest.send import send_digest_to_subscribers
from app.models import Digest, DigestFailure, DigestStatus, DigestType

logger = logging.getLogger(__name__)

scheduler = BackgroundScheduler()


def _generate(
    digest_type: DigestType,
    generate: Callable[[Session, date, date], Digest],
    period_start: date,
    period_end: date,
) -> None:
    with Session(engine) as session:
        existing = session.exec(
            select(Digest)
            .where(Digest.period_start == period_start)
            .where(Digest.digest_type == digest_type)
        ).first()
        if existing:
            logger.info("%s digest already exists for %s (id=%d), skipping", digest_type.value, period_start, existing.id)
            return

        try:
            digest = generate(session, period_start, period_end)
            session.commit()
            logger.info("Generated draft %s digest id=%d for %s", digest_type.value, digest.id, period_start)
        except NothingToSummarize as e:
            logger.info("No %s digest for %s: %s", digest_type.value, period_start, e)
        except Exception as e:
            session.rollback()
            logger.exception("Could not generate the %s digest for %s", digest_type.value, period_start)
            _record_failure(session, digest_type, period_start, period_end, str(e))


def _record_failure(
    session: Session,
    digest_type: DigestType,
    period_start: date,
    period_end: date,
    error: str,
) -> None:
    failure = session.exec(
        select(DigestFailure)
        .where(DigestFailure.period_start == period_start)
        .where(DigestFailure.digest_type == digest_type)
    ).first() or DigestFailure(
        digest_type=digest_type, period_start=period_start, period_end=period_end, error=error
    )
    failure.error = error
    session.add(failure)
    session.commit()


def scheduled_generate():
    """Generate a draft digest for the most recently completed week."""
    _generate(DigestType.weekly, generate_digest, *get_current_week_bounds())


def scheduled_monthly_generate():
    """Generate a draft monthly digest for the most recently completed month."""
    _generate(DigestType.monthly, generate_monthly_digest, *get_current_month_bounds())


def scheduled_publish_and_send():
    """Publish all draft digests and send to subscribers."""
    with Session(engine) as session:
        drafts = session.exec(
            select(Digest)
            .where(Digest.status == DigestStatus.draft)
            .order_by(col(Digest.period_start).asc())
        ).all()

        if not drafts:
            logger.info("No draft digests to publish, skipping")
            return

        for digest in drafts:
            try:
                # Publishing comes last: an interrupted run stays a draft, so the
                # next one picks it up and emails only the readers it missed.
                result = send_digest_to_subscribers(session, digest)
                if digest.status == DigestStatus.draft:
                    digest.status = DigestStatus.published
                    session.add(digest)
                session.commit()
                logger.info(
                    "Published and sent digest id=%d: sent=%d, failed=%d, skipped=%d",
                    digest.id, result["sent"], result["failed"], result["skipped"],
                )
            except Exception:
                session.rollback()
                logger.exception("Unexpected error publishing/sending digest id=%d", digest.id)


def start_scheduler():
    """Add jobs and start the scheduler."""
    scheduler.add_job(
        scheduled_generate,
        CronTrigger(day_of_week="sun", hour=14, minute=0),
        id="weekly_digest_generate",
        replace_existing=True,
    )
    scheduler.add_job(
        scheduled_publish_and_send,
        CronTrigger(day_of_week="tue", hour=14, minute=0),
        id="weekly_digest_send",
        replace_existing=True,
    )
    scheduler.add_job(
        scheduled_monthly_generate,
        CronTrigger(day="1", hour=14, minute=0),
        id="monthly_digest_generate",
        replace_existing=True,
    )
    scheduler.start()
    logger.info("Scheduler started: weekly generate=Sun 14:00, weekly send=Tue 14:00, monthly generate=1st 14:00 UTC")


def shutdown_scheduler():
    """Gracefully shut down the scheduler."""
    scheduler.shutdown(wait=False)
    logger.info("Scheduler shut down")
