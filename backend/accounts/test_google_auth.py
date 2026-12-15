from unittest.mock import patch

import pytest
from django.contrib.auth import get_user_model
from google.auth.exceptions import GoogleAuthError, TransportError

from accounts.models import Profile

URL = "/api/auth/google/"
VERIFY = "accounts.services.id_token.verify_oauth2_token"
CLAIMS = {
    "email": "New.User@Example.com",
    "email_verified": True,
    "given_name": "New",
    "family_name": "User",
}


@pytest.fixture(autouse=True)
def google_configured(settings):
    settings.GOOGLE_CLIENT_ID = "client-id.apps.googleusercontent.com"


@pytest.mark.django_db
def test_new_user_is_created_with_profile(client):
    with patch(VERIFY, return_value=CLAIMS) as verify:
        response = client.post(URL, {"credential": "tok"}, format="json")

    assert response.status_code == 200
    assert verify.call_args.args[0] == "tok"
    assert verify.call_args.args[2] == "client-id.apps.googleusercontent.com"
    body = response.json()
    assert body["user"]["email"] == "new.user@example.com"
    assert body["user"]["first_name"] == "New"
    assert body["user"]["is_guest"] is False
    assert body["access"] and body["refresh"]
    user = get_user_model().objects.get(email="new.user@example.com")
    assert Profile.objects.filter(user=user).count() == 1


@pytest.mark.django_db
def test_existing_user_is_reused(client, user):
    claims = {**CLAIMS, "email": "ADA@example.com"}
    with patch(VERIFY, return_value=claims) as verify:
        response = client.post(URL, {"credential": "tok"}, format="json")

    assert verify.call_args.args[2] == "client-id.apps.googleusercontent.com"
    assert response.status_code == 200
    assert response.json()["user"]["id"] == user.id
    assert get_user_model().objects.count() == 1


@pytest.mark.django_db
def test_existing_user_without_profile_gets_one(client):
    user = get_user_model().objects.create_user(username="x@example.com", email="x@example.com")
    with patch(VERIFY, return_value={**CLAIMS, "email": "x@example.com"}):
        response = client.post(URL, {"credential": "tok"}, format="json")

    assert response.status_code == 200
    assert Profile.objects.filter(user=user).exists()


@pytest.mark.django_db
@pytest.mark.parametrize("error", [ValueError("bad"), GoogleAuthError("bad")])
def test_invalid_token(client, error):
    with patch(VERIFY, side_effect=error):
        response = client.post(URL, {"credential": "tok"}, format="json")

    assert response.status_code == 400
    assert response.json() == {"detail": "Invalid Google credential"}
    assert not get_user_model().objects.exists()


@pytest.mark.django_db
def test_transport_error_is_bad_gateway(client):
    with patch(VERIFY, side_effect=TransportError("certs unreachable")):
        response = client.post(URL, {"credential": "tok"}, format="json")

    assert response.status_code == 502
    assert "detail" in response.json()
    assert not get_user_model().objects.exists()


@pytest.mark.django_db
def test_concurrent_creation_reuses_existing_user(client):
    existing = get_user_model().objects.create_user(username="new.user@example.com")
    with patch(VERIFY, return_value=CLAIMS):
        response = client.post(URL, {"credential": "tok"}, format="json")

    assert response.status_code == 200
    assert response.json()["user"]["id"] == existing.id
    assert Profile.objects.filter(user=existing).count() == 1


@pytest.mark.django_db
def test_unverified_email_rejected(client):
    with patch(VERIFY, return_value={**CLAIMS, "email_verified": False}):
        response = client.post(URL, {"credential": "tok"}, format="json")

    assert response.status_code == 400
    assert not get_user_model().objects.exists()


@pytest.mark.django_db
def test_not_configured(client, settings):
    settings.GOOGLE_CLIENT_ID = ""
    with patch(VERIFY) as verify:
        response = client.post(URL, {"credential": "tok"}, format="json")

    assert response.status_code == 400
    assert response.json() == {"detail": "Google sign-in is not configured"}
    verify.assert_not_called()


@pytest.mark.django_db
def test_missing_credential(client):
    response = client.post(URL, {}, format="json")

    assert response.status_code == 400
    assert "credential" in response.json()
