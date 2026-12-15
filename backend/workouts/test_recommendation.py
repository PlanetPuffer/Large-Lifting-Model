from datetime import UTC, date, datetime

import pytest

from accounts import services as account_services
from workouts import services
from workouts.models import DailyRecommendation

from .conftest import CountingCoach, FailingCoach


def test_empty_profile_and_no_history_gets_starter(auth_client, use_coach):
    use_coach(FailingCoach())

    response = auth_client.get("/api/recommendation/")

    assert response.status_code == 200
    body = response.json()
    assert body["kind"] == "starter"
    assert body["date"] == datetime.now(UTC).date().isoformat()
    assert body["headline"] and body["reason"]
    assert body["request"]["difficulty"] == "easy"
    assert body["request"]["equipment"] == "bodyweight"
    assert DailyRecommendation.objects.count() == 0


def test_starter_follows_the_profile(auth_client, user):
    profile = account_services.get_or_create_profile(user)
    profile.experience = "advanced"
    profile.favourite_type = "hiit"
    profile.goal = "Run a 10k"
    profile.injuries = "Sore wrist"
    profile.save()

    body = auth_client.get("/api/recommendation/").json()

    assert body["kind"] == "starter"
    assert body["request"]["workout_type"] == "hiit"
    assert body["request"]["difficulty"] == "hard"
    assert "Sore wrist" in body["request"]["notes"]
    assert "Run a 10k" in body["reason"]


def test_personal_recommendation_uses_history_and_is_cached(auth_client, request_body, use_coach):
    coach = use_coach(CountingCoach())
    workout = auth_client.post("/api/workouts/", request_body, format="json").json()
    auth_client.patch(
        f"/api/workouts/{workout['id']}/", {"completed": True, "rating": 5}, format="json"
    )

    first = auth_client.get("/api/recommendation/").json()
    second = auth_client.get("/api/recommendation/").json()

    assert first["kind"] == "personal"
    assert first == second
    assert coach.recommend_calls == 1
    assert DailyRecommendation.objects.count() == 1
    assert set(first["request"]) == set(request_body)
    assert first["request"]["difficulty"] == "hard"


def test_recommendation_is_recomputed_on_a_new_utc_day(user, request_body, use_coach, monkeypatch):
    coach = use_coach(CountingCoach())
    services.create_workout(user, request_body)

    class Day1(datetime):
        @classmethod
        def now(cls, tz=None):
            return datetime(2026, 3, 1, 23, 59, tzinfo=tz)

    class Day2(datetime):
        @classmethod
        def now(cls, tz=None):
            return datetime(2026, 3, 2, 0, 1, tzinfo=tz)

    monkeypatch.setattr(services, "datetime", Day1)
    one = services.get_recommendation(user)
    monkeypatch.setattr(services, "datetime", Day2)
    two = services.get_recommendation(user)

    assert (one["date"], two["date"]) == ("2026-03-01", "2026-03-02")
    assert coach.recommend_calls == 2
    assert set(DailyRecommendation.objects.values_list("date", flat=True)) == {
        date(2026, 3, 1),
        date(2026, 3, 2),
    }


def test_recommendation_is_per_user(auth_client, other_client, request_body, use_coach):
    use_coach(CountingCoach())
    auth_client.post("/api/workouts/", request_body, format="json")

    assert auth_client.get("/api/recommendation/").json()["kind"] == "personal"
    assert other_client.get("/api/recommendation/").json()["kind"] == "starter"


def test_coach_failure_is_502_and_not_cached(auth_client, user, request_body, use_coach):
    services.create_workout(user, request_body)
    use_coach(FailingCoach())

    response = auth_client.get("/api/recommendation/")

    assert response.status_code == 502
    assert response.json() == {
        "detail": "The coach couldn't suggest a workout right now. Try again."
    }
    assert DailyRecommendation.objects.count() == 0


@pytest.fixture(autouse=True)
def _no_real_coach(use_coach):
    use_coach(CountingCoach())


def test_no_history_gets_starter_even_with_a_cached_personal_row(auth_client, user):
    today = datetime.now(UTC).date()
    DailyRecommendation.objects.create(
        user=user, date=today, payload={"date": today.isoformat(), "kind": "personal"}
    )

    assert auth_client.get("/api/recommendation/").json()["kind"] == "starter"
