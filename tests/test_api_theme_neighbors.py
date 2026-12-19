"""The newer and older links at the end of a theme page."""

from datetime import datetime, timezone

import pytest

from app.models import Theme, Visibility


def _theme(session, body, day, visibility=Visibility.published):
    theme = Theme(
        body_md=body,
        visibility=visibility,
        created_at=datetime(2026, 5, day, tzinfo=timezone.utc),
    )
    session.add(theme)
    session.flush()
    return theme


def _neighbors(client, theme):
    data = client.get(f"/api/themes/{theme.id}/neighbors").json()
    return {k: v and v["body_md"] for k, v in data.items()}


def test_returns_the_closest_theme_on_each_side(session, client_no_auth):
    themes = [_theme(session, f"May {d}", d) for d in (4, 1, 3, 2, 5)]
    assert _neighbors(client_no_auth, themes[2]) == {"newer": "May 4", "older": "May 2"}


def test_the_newest_and_oldest_themes_have_one_neighbor(session, client_no_auth):
    old, new = _theme(session, "Old", 1), _theme(session, "New", 2)
    assert _neighbors(client_no_auth, new) == {"newer": None, "older": "Old"}
    assert _neighbors(client_no_auth, old) == {"newer": "New", "older": None}


def test_themes_created_at_the_same_moment_are_all_reachable(session, client_no_auth):
    first, second, third = (_theme(session, b, 1) for b in ("a", "b", "c"))
    assert _neighbors(client_no_auth, second) == {"newer": "c", "older": "a"}


@pytest.mark.parametrize("client_fixture_name", ["client_no_auth", "client"])
def test_drafts_are_never_neighbors(session, request, client_fixture_name):
    client = request.getfixturevalue(client_fixture_name)
    _theme(session, "Old", 1)
    _theme(session, "Secret", 2, Visibility.draft)
    new = _theme(session, "New", 3)
    assert _neighbors(client, new) == {"newer": None, "older": "Old"}


def test_a_draft_has_no_public_neighbors_page(session, client_no_auth):
    draft = _theme(session, "Secret", 1, Visibility.draft)
    assert client_no_auth.get(f"/api/themes/{draft.id}/neighbors").status_code == 404
