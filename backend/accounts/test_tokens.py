import pytest

from accounts import services


@pytest.mark.django_db
def test_refresh_rotates_and_blacklists_old_token(client, tokens):
    response = client.post("/api/auth/refresh/", {"refresh": tokens["refresh"]}, format="json")

    assert response.status_code == 200
    body = response.json()
    assert body["access"] and body["refresh"] != tokens["refresh"]

    reuse = client.post("/api/auth/refresh/", {"refresh": tokens["refresh"]}, format="json")
    assert reuse.status_code == 401
    assert "detail" in reuse.json()


@pytest.mark.django_db
def test_logout_blacklists_refresh(auth_client, tokens):
    response = auth_client.post("/api/auth/logout/", {"refresh": tokens["refresh"]}, format="json")

    assert response.status_code == 204
    refresh = auth_client.post("/api/auth/refresh/", {"refresh": tokens["refresh"]}, format="json")
    assert refresh.status_code == 401


@pytest.mark.django_db
def test_logout_requires_authentication(client, tokens):
    response = client.post("/api/auth/logout/", {"refresh": tokens["refresh"]}, format="json")

    assert response.status_code == 401


@pytest.mark.django_db
def test_logout_rejects_garbage_token(auth_client):
    response = auth_client.post("/api/auth/logout/", {"refresh": "nope"}, format="json")

    assert response.status_code == 400
    assert response.json() == {"detail": "Invalid refresh token"}


@pytest.mark.django_db
def test_logout_rejects_another_users_token(auth_client, django_user_model):
    other = django_user_model.objects.create_user(username="b@example.com", email="b@example.com")
    other_tokens = services.issue_tokens(other)

    response = auth_client.post(
        "/api/auth/logout/", {"refresh": other_tokens["refresh"]}, format="json"
    )

    assert response.status_code == 400
    still_valid = auth_client.post(
        "/api/auth/refresh/", {"refresh": other_tokens["refresh"]}, format="json"
    )
    assert still_valid.status_code == 200


@pytest.mark.django_db
def test_refresh_token_rejected_as_access(client, tokens):
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['refresh']}")

    response = client.get("/api/me/")

    assert response.status_code == 401


@pytest.mark.django_db
def test_missing_token_rejected(client):
    assert client.get("/api/me/").status_code == 401
