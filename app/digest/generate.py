"""Digest generation: gather content and ask Claude to write weekly/monthly digests."""

import calendar
import os
from datetime import date, datetime, timedelta, timezone

import anthropic
from sqlmodel import Session, col, select

from app.models import (
    Breadcrumb,
    Digest,
    DigestStatus,
    DigestType,
    Tag,
    Theme,
    Visibility,
)

MODEL = "claude-sonnet-5-5"


class NothingToSummarize(ValueError):
    """The period has no published themes, so there is no digest to write."""


SYSTEM_PROMPT = """\
You are writing a brief weekly summary for Brandon's blog, crumb.blog.

Your job: summarize what was published this week in 2-4 sentences, like a journalist \
writing a capsule recap. Mention the main topics touched on, note which thread seemed \
most active or important, and if there's a mood or direction emerging, name it.

Style: plain, warm, observational. Third-person perspective ("This week touched on..." \
not "I thought about..."). No hype, no clickbait, no emojis. Think: a thoughtful friend \
summarizing what you missed.

Rules:
- 2-4 sentences max. Be concise.
- If there's only 1 theme: one sentence is fine.
- If there are 0 themes: respond with exactly "SKIP" and nothing else.
- Return ONLY the summary text. No markdown headers, no metadata.
"""


def gather_week_content(
    session: Session,
    period_start: date,
    period_end: date,
) -> str:
    """Pull themes first published in the period, with their breadcrumbs, formatted for Claude."""
    start_dt = datetime.combine(period_start, datetime.min.time(), tzinfo=timezone.utc)
    end_dt = datetime.combine(period_end, datetime.max.time(), tzinfo=timezone.utc)

    themes = session.exec(
        select(Theme)
        .where(Theme.visibility == Visibility.published)
        .where(col(Theme.published_at) >= start_dt)
        .where(col(Theme.published_at) <= end_dt)
        .order_by(col(Theme.published_at))
    ).all()

    if not themes:
        return ""

    parts: list[str] = []
    for theme in themes:
        tag_names = [t.name for t in theme.tags]
        tags_str = ", ".join(tag_names) if tag_names else "(untagged)"

        breadcrumbs = session.exec(
            select(Breadcrumb)
            .where(Breadcrumb.theme_id == theme.id)
            .order_by(col(Breadcrumb.created_at))
        ).all()

        section = f"## Theme: {theme.body_md[:80]}...\nTags: {tags_str}\nBreadcrumbs: {len(breadcrumbs)}\n"
        for bc in breadcrumbs:
            section += f"\n- {bc.body_md}"

        parts.append(section)

    return "\n\n---\n\n".join(parts)


def _write_summary(system: str, prompt: str) -> str:
    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        raise ValueError("ANTHROPIC_API_KEY is not set")

    try:
        response = anthropic.Anthropic(api_key=api_key).messages.create(
            model=MODEL,
            max_tokens=4000,
            output_config={"effort": "low"},
            system=system,
            messages=[{"role": "user", "content": prompt}],
        )
    except anthropic.APIError as e:
        # A malformed key appears in the chained error, which the scheduler logs.
        raise ValueError(f"Claude could not write the digest: {e}") from None

    text = "".join(b.text for b in response.content if b.type == "text").strip()
    if response.stop_reason != "end_turn" or not text:
        raise ValueError(f"Claude stopped before finishing the digest ({response.stop_reason}).")
    if text == "SKIP":
        raise NothingToSummarize("Claude found nothing to summarize for this period.")
    return text


def generate_digest(
    session: Session,
    period_start: date,
    period_end: date,
) -> Digest:
    """Generate a weekly digest for the given week using Claude."""
    content = gather_week_content(session, period_start, period_end)

    if not content:
        raise NothingToSummarize("No themes were published in this period.")

    summary_md = _write_summary(
        SYSTEM_PROMPT,
        f"Here's what was published on crumb.blog this week "
        f"({period_start.isoformat()} to {period_end.isoformat()}):\n\n{content}",
    )

    digest = Digest(
        title=f"Week of {period_start.isoformat()}",
        summary_md=summary_md,
        period_start=period_start,
        period_end=period_end,
        status=DigestStatus.draft,
    )
    session.add(digest)
    session.flush()
    session.refresh(digest)
    return digest


def get_current_week_bounds() -> tuple[date, date]:
    """Return (Monday, Sunday) for the most recently completed week."""
    today = date.today()
    # Go back to last Sunday
    last_sunday = today - timedelta(days=today.isoweekday())
    last_monday = last_sunday - timedelta(days=6)
    return last_monday, last_sunday


# ---------- monthly digest ----------

MONTHLY_SYSTEM_PROMPT = """\
You are writing a monthly summary for Brandon's blog, crumb.blog.

You'll receive the weekly summaries from this month. Your job: synthesize them into \
a 3-6 sentence monthly recap that identifies the threads connecting the weeks, \
notes any evolution in thinking, and names the month's dominant mood or direction.

Style: plain, warm, observational. Third-person perspective. Think: a magazine \
columnist writing a month-in-review column. Slightly more reflective than the \
weekly recaps — you're looking for patterns and arcs, not just topics.

Rules:
- 3-6 sentences. More reflective than weekly, but still concise.
- If there's only 1 weekly summary: 2-3 sentences is fine.
- If there are 0 weekly summaries: respond with exactly "SKIP" and nothing else.
- Return ONLY the summary text. No markdown headers, no metadata.
"""


def get_current_month_bounds() -> tuple[date, date]:
    """Return (first day, last day) of the most recently completed month."""
    today = date.today()
    first_of_this_month = today.replace(day=1)
    last_of_prev_month = first_of_this_month - timedelta(days=1)
    first_of_prev_month = last_of_prev_month.replace(day=1)
    return first_of_prev_month, last_of_prev_month


def gather_month_content(
    session: Session,
    period_start: date,
    period_end: date,
) -> str:
    """Pull published weekly digest summaries for the given month.

    Falls back to raw theme content if no weekly digests exist.
    """
    digests = session.exec(
        select(Digest)
        .where(Digest.digest_type == DigestType.weekly)
        .where(Digest.status != DigestStatus.draft)
        .where(col(Digest.period_start) >= period_start)
        .where(col(Digest.period_end) <= period_end)
        .order_by(col(Digest.period_start))
    ).all()

    if digests:
        parts = []
        for d in digests:
            parts.append(f"## {d.title}\n{d.summary_md}")
        return "\n\n---\n\n".join(parts)

    # Fallback: use raw content if no weekly digests exist
    return gather_week_content(session, period_start, period_end)


def generate_monthly_digest(
    session: Session,
    period_start: date,
    period_end: date,
) -> Digest:
    """Generate a monthly digest using weekly summaries (progressive summarization)."""
    content = gather_month_content(session, period_start, period_end)

    if not content:
        raise NothingToSummarize("No themes were published in this month.")

    month_name = period_start.strftime("%B %Y")
    summary_md = _write_summary(
        MONTHLY_SYSTEM_PROMPT,
        f"Here are the weekly summaries from crumb.blog for "
        f"{month_name} ({period_start.isoformat()} to {period_end.isoformat()}):"
        f"\n\n{content}",
    )

    digest = Digest(
        title=month_name,
        summary_md=summary_md,
        digest_type=DigestType.monthly,
        period_start=period_start,
        period_end=period_end,
        status=DigestStatus.draft,
    )
    session.add(digest)
    session.flush()
    session.refresh(digest)
    return digest
