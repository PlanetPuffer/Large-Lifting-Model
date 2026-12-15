from datetime import datetime, timedelta

import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.utils import timezone

from workouts.coach.moves import REGISTRY
from workouts.models import Workout

User = get_user_model()


@pytest.fixture
def demo(settings, db):
    settings.DEMO_MODE = True


def test_guest_is_404_outside_demo_mode(client, settings, db):
    settings.DEMO_MODE = False

    response = client.post("/api/auth/guest/")

    assert response.status_code == 404
    assert User.objects.count() == 0


def test_guest_sign_in_returns_tokens_and_user(client, demo):
    response = client.post("/api/auth/guest/")

    assert response.status_code == 200
    body = response.json()
    assert body["user"]["is_guest"] is True
    assert body["user"]["email"].startswith("guest-") and body["user"]["email"].endswith(
        "@demo.local"
    )
    assert (body["user"]["first_name"], body["user"]["last_name"]) == ("Alex", "Rivera")
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {body['access']}")
    me = client.get("/api/me/").json()
    assert me["onboarded"] is True
    assert me["experience"] == "intermediate"
    assert me["favourite_type"] == "hypertrophy"
    assert me["goal"] == "Build strength for a first powerlifting meet"
    assert me["injuries"] == "Old left shoulder strain"


def test_each_guest_is_a_fresh_user(client, demo):
    one = client.post("/api/auth/guest/").json()["user"]
    two = client.post("/api/auth/guest/").json()["user"]

    assert one["id"] != two["id"] and one["email"] != two["email"]


def test_guest_history_is_seeded_relative_to_now(client, demo):
    body = client.post("/api/auth/guest/").json()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {body['access']}")

    rows = client.get("/api/workouts/").json()

    assert 12 <= len(rows) <= 14
    assert all(r["completed_at"] and r["rating"] and r["actual_minutes"] for r in rows)
    assert {r["rating"] for r in rows} >= {2, 3, 4, 5}
    assert len({r["workout_type"] for r in rows}) >= 5
    ages = [(timezone.now() - datetime.fromisoformat(r["created"])).days for r in rows]
    assert min(ages) <= 2 and 28 <= max(ages) <= 35
    assert rows == sorted(rows, key=lambda r: r["created"], reverse=True)


def test_guest_seed_includes_one_adjusted_workout(client, demo):
    body = client.post("/api/auth/guest/").json()
    user = User.objects.get(pk=body["user"]["id"])

    adjusted = [w for w in Workout.objects.filter(user=user) if len(w.versions) == 2]

    assert len(adjusted) == 1
    workout = adjusted[0]
    assert workout.selected_version == 1
    assert workout.versions[1]["change_request"] == "no jumping"
    assert [v["based_on"] for v in workout.versions] == [None, 0]
    before = {e["name"] for e in workout.versions[0]["exercises"]}
    after = {e["name"] for e in workout.versions[1]["exercises"]}
    assert before != after
    assert any("jump" in REGISTRY[n].flags for n in before)
    assert not any("jump" in REGISTRY[n].flags for n in after)


def test_guest_gets_a_personal_recommendation(client, demo):
    body = client.post("/api/auth/guest/").json()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {body['access']}")

    recommendation = client.get("/api/recommendation/").json()

    assert recommendation["kind"] == "personal"
    assert recommendation["reason"]


def test_prune_guests_removes_only_stale_guests(client, demo, user):
    stale = User.objects.get(pk=client.post("/api/auth/guest/").json()["user"]["id"])
    fresh = User.objects.get(pk=client.post("/api/auth/guest/").json()["user"]["id"])
    User.objects.filter(pk=stale.pk).update(date_joined=timezone.now() - timedelta(hours=25))
    User.objects.filter(pk=user.pk).update(date_joined=timezone.now() - timedelta(days=90))

    call_command("prune_guests")

    assert set(User.objects.values_list("pk", flat=True)) == {fresh.pk, user.pk}
    assert not Workout.objects.filter(user=stale).exists()
    assert Workout.objects.filter(user=fresh).exists()


def test_guest_sign_in_is_throttled_per_ip(client, demo, user, monkeypatch):
    monkeypatch.setattr("accounts.views.demo.create_guest", lambda: user)

    statuses = [client.post("/api/auth/guest/").status_code for _ in range(11)]

    assert statuses == [200] * 10 + [429]


def test_guest_throttle_rate_comes_from_the_environment(monkeypatch):
    import importlib

    from config import settings as settings_module

    try:
        monkeypatch.setenv("GUEST_THROTTLE_RATE", "3/minute")
        assert importlib.reload(settings_module).REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"] == {
            "guest": "3/minute"
        }
        monkeypatch.delenv("GUEST_THROTTLE_RATE")
        assert importlib.reload(settings_module).REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"] == {
            "guest": "10/hour"
        }
        monkeypatch.setenv("GUEST_THROTTLE_RATE", "")
        assert importlib.reload(settings_module).REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"] == {
            "guest": "10/hour"
        }
    finally:
        monkeypatch.undo()
        importlib.reload(settings_module)
