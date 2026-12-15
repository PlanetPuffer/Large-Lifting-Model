import pytest

from accounts import services
from accounts.models import Profile


@pytest.mark.django_db
def test_get_returns_contract_shape(auth_client):
    response = auth_client.get("/api/me/")

    assert response.status_code == 200
    assert response.json() == {
        "first_name": "Ada",
        "last_name": "Lovelace",
        "email": "ada@example.com",
        "onboarded": False,
        "date_of_birth": None,
        "gender": None,
        "height_cm": None,
        "weight_kg": None,
        "experience": None,
        "favourite_type": None,
        "goal": "",
        "injuries": "",
        "notes": "",
    }


@pytest.mark.django_db
def test_get_creates_missing_profile(client, django_user_model):
    user = django_user_model.objects.create_user(username="c@example.com", email="c@example.com")
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {services.issue_tokens(user)['access']}")

    assert client.get("/api/me/").status_code == 200
    assert Profile.objects.filter(user=user).exists()


@pytest.mark.django_db
def test_patch_updates_profile_and_user(auth_client, user):
    response = auth_client.patch(
        "/api/me/",
        {
            "first_name": "Augusta",
            "height_cm": 170.5,
            "weight_kg": 62,
            "gender": "female",
            "date_of_birth": "1990-05-01",
            "goal": "Build strength",
            "injuries": "Left knee",
        },
        format="json",
    )

    assert response.status_code == 200
    body = response.json()
    assert body["first_name"] == "Augusta"
    assert body["height_cm"] == 170.5
    user.refresh_from_db()
    assert user.first_name == "Augusta"
    assert user.profile.injuries == "Left knee"


@pytest.mark.django_db
def test_patch_can_clear_names(auth_client, user):
    response = auth_client.patch("/api/me/", {"first_name": "", "last_name": ""}, format="json")

    assert response.status_code == 200
    user.refresh_from_db()
    assert (user.first_name, user.last_name) == ("", "")


@pytest.mark.django_db
def test_patch_cannot_change_email_or_onboarded(auth_client, user):
    auth_client.patch("/api/me/", {"email": "evil@example.com", "onboarded": True}, format="json")

    user.refresh_from_db()
    assert user.email == "ada@example.com"
    assert user.profile.onboarded is False


@pytest.mark.django_db
def test_onboarded_requires_experience_and_favourite_type(auth_client):
    one = auth_client.patch("/api/me/", {"experience": "beginner"}, format="json")
    assert one.json()["onboarded"] is False

    both = auth_client.patch("/api/me/", {"favourite_type": "yoga"}, format="json")
    assert both.json()["onboarded"] is True


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("payload", "field"),
    [
        ({"experience": "expert"}, "experience"),
        ({"favourite_type": "crossfit"}, "favourite_type"),
        ({"gender": "robot"}, "gender"),
        ({"height_cm": 5}, "height_cm"),
        ({"weight_kg": 1000}, "weight_kg"),
        ({"date_of_birth": "2999-01-01"}, "date_of_birth"),
    ],
)
def test_patch_validation_errors_use_field_shape(auth_client, payload, field):
    response = auth_client.patch("/api/me/", payload, format="json")

    assert response.status_code == 400
    assert field in response.json()


@pytest.mark.django_db
def test_put_not_allowed(auth_client):
    assert auth_client.put("/api/me/", {}, format="json").status_code == 405


@pytest.mark.django_db
def test_delete_removes_user_and_profile(auth_client, user, django_user_model):
    response = auth_client.delete("/api/me/")

    assert response.status_code == 204
    assert not django_user_model.objects.filter(pk=user.pk).exists()
    assert not Profile.objects.exists()


@pytest.mark.django_db
def test_me_requires_authentication(client):
    assert client.get("/api/me/").status_code == 401


@pytest.mark.django_db
def test_refresh_after_account_deletion_is_unauthorized(auth_client, client, tokens):
    assert auth_client.delete("/api/me/").status_code == 204

    response = client.post("/api/auth/refresh/", {"refresh": tokens["refresh"]}, format="json")

    assert response.status_code == 401
    assert "detail" in response.json()
