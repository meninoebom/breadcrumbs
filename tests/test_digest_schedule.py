"""Writing digests with Claude, on a schedule, and reporting the ones that fail."""

from datetime import date, datetime, timezone
from types import SimpleNamespace
from unittest.mock import patch

import anthropic
import httpx
import pytest
from sqlmodel import select

from app import scheduler
from app.digest import generate
from app.models import Digest, DigestFailure, DigestStatus, DigestType, Theme, Visibility

WEEK = (date(2026, 6, 1), date(2026, 6, 7))


def _block(type_, **fields):
    return SimpleNamespace(type=type_, **fields)


def _reply(*blocks, stop_reason="end_turn"):
    return SimpleNamespace(content=list(blocks), stop_reason=stop_reason)


@pytest.fixture(name="claude")
def claude_fixture(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test")
    with patch.object(generate.anthropic, "Anthropic") as client:
        create = client.return_value.messages.create
        create.return_value = _reply(_block("text", text="A quiet week."))
        yield create


@pytest.fixture(name="run_weekly")
def run_weekly_fixture(session, monkeypatch):
    monkeypatch.setattr(scheduler, "engine", session.get_bind())
    monkeypatch.setattr(scheduler, "get_current_week_bounds", lambda: WEEK)
    return scheduler.scheduled_generate


@pytest.fixture(name="published_theme")
def published_theme_fixture(session):
    session.add(
        Theme(
            body_md="A thought",
            visibility=Visibility.published,
            published_at=datetime(2026, 6, 3, tzinfo=timezone.utc),
        )
    )
    session.commit()


def _retired_model():
    request = httpx.Request("POST", "https://api.anthropic.com/v1/messages")
    return anthropic.NotFoundError(
        "model: gone", response=httpx.Response(404, request=request), body=None
    )


def test_summary_ignores_thinking(claude):
    claude.return_value = _reply(
        _block("thinking", thinking=""), _block("text", text="A quiet week.")
    )
    assert generate._write_summary("system", "prompt") == "A quiet week."


@pytest.mark.parametrize("stop_reason", ["max_tokens", "refusal"])
def test_an_unfinished_summary_is_an_error(claude, stop_reason):
    claude.return_value = _reply(_block("text", text="A qui"), stop_reason=stop_reason)
    with pytest.raises(ValueError, match=stop_reason):
        generate._write_summary("system", "prompt")


def test_schedule_writes_a_draft(session, claude, run_weekly, published_theme):
    run_weekly()
    digest = session.exec(select(Digest)).one()
    assert (digest.summary_md, digest.status) == ("A quiet week.", DigestStatus.draft)


def test_a_failure_shows_until_the_digest_is_written(
    client, session, claude, run_weekly, published_theme
):
    claude.side_effect = _retired_model()
    run_weekly()
    run_weekly()
    [failure] = client.get("/api/digests/failures").json()
    assert (failure["digest_type"], failure["period_start"]) == ("weekly", "2026-06-01")
    assert "model: gone" in failure["error"]

    claude.side_effect = None
    response = client.post(
        "/api/digests/generate?period_start=2026-06-01&period_end=2026-06-07"
    )
    assert response.status_code == 201
    assert client.get("/api/digests/failures").json() == []


def test_a_week_with_nothing_published_is_not_a_failure(session, claude, run_weekly):
    run_weekly()
    claude.assert_not_called()
    assert session.exec(select(DigestFailure)).all() == []


def test_a_monthly_digest_does_not_block_the_week_starting_that_day(
    session, claude, run_weekly, published_theme
):
    session.add(
        Digest(
            title="June 2026",
            summary_md="June.",
            digest_type=DigestType.monthly,
            period_start=date(2026, 6, 1),
            period_end=date(2026, 6, 30),
        )
    )
    session.commit()
    run_weekly()
    assert len(session.exec(select(Digest)).all()) == 2


def test_failures_are_private(client_no_auth):
    assert client_no_auth.get("/api/digests/failures").status_code == 401


def test_publishing_records_the_first_publication_date(client):
    theme = client.post("/api/themes", json={"body_md": "Draft"}).json()
    url = f"/api/themes/{theme['id']}"

    def published_at():
        from app.api import app
        from app.db import get_session

        return app.dependency_overrides[get_session]().get(Theme, theme["id"]).published_at

    assert published_at() is None
    client.put(url, json={"visibility": "published"})
    first = published_at()
    assert first is not None
    client.put(url, json={"visibility": "draft"})
    client.put(url, json={"visibility": "published"})
    assert published_at() == first
