# Digests (Weekly & Monthly Summaries)

**What:** AI-generated summaries that appear inline in the main feed, interleaved chronologically with regular breadcrumbs. Weekly summaries (2-4 sentences) recap the week's themes. Monthly summaries (3-6 sentences) synthesize weekly summaries into higher-altitude arcs via progressive summarization.

## Architecture
- `app/digest/` -- Generation (Claude), email (Resend), sending, API routes
- Models: `Digest`, `DigestType`, `Subscriber`, `DigestSend` (in `app/models.py`)
- `DigestType` enum: `weekly` or `monthly` -- stored on the `Digest` model
- Frontend: summaries render inline via the `AiSummary` component in the main feed
- Writer dashboard: digests interleaved chronologically with themes, clickable detail page at `/writer/digests/$digestId`
- Confirm/unsubscribe pages: `/digest/confirm`, `/digest/unsubscribe`
- Scheduler: `app/scheduler.py` -- APScheduler `BackgroundScheduler` with three cron jobs
- AI indicator: every summary is headed "Summary written by AI"

## How summaries appear in the feed
- The feed merges themes and published weekly digests into one list, newest first
- Weekly summaries are placed by `period_start`, so in the newest-first feed they come after every theme from that week
- A monthly summary shows only when its month is opened, after all of that month's themes
- Different visual treatment: sans-serif, smaller and lighter than Brandon's writing
- The period shows under the heading: "February 2026" or "February 1 to February 7"
- Summaries are hidden when tag/search filters are active

## Progressive summarization
- Weekly digests summarize themes first published that week (`Theme.published_at`, stamped by a listener in `app/models.py`), plus their breadcrumbs. A draft finished later counts in the week it goes live
- Monthly digests summarize published weekly digests (not raw content)
- Fallback: if no weekly digests exist for a month, falls back to raw content
- This creates a pyramid of abstraction: weekly captures details, monthly captures trends
- Future: yearly summaries from monthly summaries

## Admin workflow (manual or agent)
1. `POST /api/digests/generate?period_start=YYYY-MM-DD&period_end=YYYY-MM-DD&digest_type=weekly` -- Claude writes a summary (draft)
2. `POST /api/digests/generate?digest_type=monthly` -- generates monthly from weekly summaries (auto-detects previous month bounds)
3. `POST /api/digests/{id}/publish` -- Makes it visible in the feed
4. `POST /api/digests/{id}/send` -- (Optional) deliver to email subscribers

## Scheduler (APScheduler)
- In-process `BackgroundScheduler` in `app/scheduler.py`, gated behind `ENABLE_SCHEDULER=true`
- Sunday 6am PT (14:00 UTC): generates a draft weekly digest for the past week
- 1st of month 6am PT (14:00 UTC): generates a draft monthly digest for the previous month
- Tuesday 6am PT (14:00 UTC): publishes and sends any draft digests (weekly or monthly)
- Idempotent: checks for existing digest with same `period_start` + `digest_type` before generating
- A failed run is stored in `digest_failure` and shown in the writer, with a "Try again" button, until that digest exists. A period with nothing published is not a failure
- Each job creates its own `Session(engine)` since it runs outside request context
- **Known limitation:** generating early in the week/month then generating again later does NOT update the draft -- it skips because one already exists. Regeneration not yet implemented.

## Legacy cron endpoint (still available)
`POST /api/internal/weekly-digest?secret=X&auto_send=true`
- Needs `CRON_SECRET` env var set
- Superseded by APScheduler but kept for manual triggering

## Email subscriptions (modular, can be removed)
- `SubscribeWidget` (double opt-in) ends the feed and each theme page, but not filtered views
- Sending needs both a working `RESEND_API_KEY` and crumb.blog verified in Resend (DNS is at Porkbun). Check with a test send (`POST /api/digests/{id}/send-test`), which returns Resend's reason when it fails
- Signups send at most one confirmation per address and 30 in total per day, because anyone can type in anyone's address. The Resend quota (100 a day) is shared with other projects
- Confirm and unsubscribe are POSTs behind a button, so mail scanners that open links don't trigger them
- Each email is recorded as it goes out. A failed send leaves the digest unsent, and "Send to Subscribers" emails only the readers who were missed. An interrupted Tuesday run stays a draft and resumes the next Tuesday
- A digest published by hand before Tuesday is not emailed until someone clicks "Send to Subscribers"
- Resend for delivery (RESEND_API_KEY env var)
- Emails contain the short summary + link to homepage
- Subscriber flow is fully independent of summary display

## Key constraints
- `UNIQUE(period_start, digest_type)` on digest -- prevents duplicate digests per period and type
- `UNIQUE(digest_id, subscriber_id)` on digest_send -- prevents double-sending
- Indexes on `confirmation_token` and `unsubscribe_token` for fast lookups

## Model
`MODEL` in `app/digest/generate.py`. Anthropic retires models on a fixed date, and calls to a retired one fail. Digests stopped on 2026-06-15 this way, and stayed stopped for six months because the error was only logged as "skipped".

## Generation prompts
Live in `app/digest/generate.py`. Weekly: `SYSTEM_PROMPT` (journalist capsule recap). Monthly: `MONTHLY_SYSTEM_PROMPT` (magazine month-in-review). Both third-person, warm, observational.

## Future direction
Yearly summaries from monthly summaries. Digest regeneration for updating drafts.
