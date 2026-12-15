from types import SimpleNamespace

import pytest

from workouts.coach import DemoCoach
from workouts.coach.base import CoachError

GOOD_VERSION = {
    "title": "Full-Body Strength",
    "summary": "Heavy compound lifts.",
    "exercises": [
        {
            "name": "Goblet Squat",
            "section": "main",
            "sets": 3,
            "reps": "10",
            "duration_seconds": None,
            "rest_seconds": 90,
            "cue": "Chest up.",
        }
    ],
}

REQUEST = {
    "length_minutes": 45,
    "difficulty": "medium",
    "workout_type": "strength",
    "target_area": "full body",
    "equipment": "full_gym",
    "include": "",
    "exclude": "",
    "notes": "",
}


class FakeClient:
    def __init__(self, replies):
        self.replies = list(replies)
        self.calls = []
        self.models = SimpleNamespace(generate_content=self._generate)

    def _generate(self, model, contents, config):
        self.calls.append({"model": model, "contents": contents, "config": config})
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return SimpleNamespace(text=reply)


class FailingCoach:
    def generate(self, *args, **kwargs):
        raise CoachError("boom")

    adjust = recommend = generate


class RecordingCoach(DemoCoach):
    def __init__(self):
        self.histories = []

    def adjust(self, profile, request, versions, change_request):
        self.histories.append(versions)
        return super().adjust(profile, request, versions, change_request)


class CountingCoach(DemoCoach):
    def __init__(self):
        self.recommend_calls = 0

    def recommend(self, profile, recent):
        self.recommend_calls += 1
        return super().recommend(profile, recent)


@pytest.fixture
def request_body():
    return dict(REQUEST)


@pytest.fixture
def use_coach(monkeypatch):
    def install(coach):
        monkeypatch.setattr("workouts.services.get_coach", lambda: coach)
        return coach

    return install
