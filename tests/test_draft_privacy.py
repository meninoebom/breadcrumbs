"""Drafts are visible to the admin and to nobody else."""

import pytest

from app import auth
from app.models import Breadcrumb, Tag, Theme, Visibility


@pytest.fixture(name="themes")
def themes_fixture(session):
    tag = Tag(name="ai")
    draft = Theme(body_md="Secret draft", visibility=Visibility.draft, tags=[tag])
    published = Theme(
        body_md="Public thought", visibility=Visibility.published, tags=[tag]
    )
    session.add_all([draft, published])
    session.flush()
    session.add_all(
        [
            Breadcrumb(body_md="Secret crumb", theme_id=draft.id),
            Breadcrumb(body_md="Public crumb", theme_id=published.id),
        ]
    )
    session.flush()
    return {"draft": draft.id, "published": published.id}


@pytest.fixture(name="admin_headers")
def admin_headers_fixture(monkeypatch):
    monkeypatch.setattr(auth, "JWT_SECRET", "test-secret-that-is-long-enough-for-hs256")
    return {"Authorization": f"Bearer {auth.create_access_token()}"}


LIST_PATHS = [
    "/api/themes",
    "/api/themes?visibility=draft",
    "/api/themes?q=secret",
    "/api/themes?tag=ai",
    "/api/tags/ai/themes",
]


@pytest.mark.parametrize("path", LIST_PATHS)
def test_lists_hide_drafts_from_the_public(client_no_auth, themes, path):
    response = client_no_auth.get(path)
    assert response.status_code == 200
    assert themes["draft"] not in [t["id"] for t in response.json()]


@pytest.mark.parametrize("path", LIST_PATHS)
def test_lists_show_drafts_to_the_admin(client_no_auth, themes, admin_headers, path):
    response = client_no_auth.get(path, headers=admin_headers)
    assert themes["draft"] in [t["id"] for t in response.json()]


@pytest.mark.parametrize("suffix", ["", "/breadcrumbs"])
def test_single_draft_is_not_found_for_the_public(client_no_auth, themes, suffix):
    assert client_no_auth.get(f"/api/themes/{themes['draft']}{suffix}").status_code == 404
    assert client_no_auth.get(f"/api/themes/{themes['published']}{suffix}").status_code == 200


@pytest.mark.parametrize("suffix", ["", "/breadcrumbs"])
def test_single_draft_is_readable_by_the_admin(
    client_no_auth, themes, admin_headers, suffix
):
    response = client_no_auth.get(
        f"/api/themes/{themes['draft']}{suffix}", headers=admin_headers
    )
    assert response.status_code == 200


def test_bad_token_is_rejected_instead_of_silently_hiding_drafts(
    client_no_auth, themes, admin_headers
):
    response = client_no_auth.get(
        "/api/themes", headers={"Authorization": "Bearer expired"}
    )
    assert response.status_code == 401
