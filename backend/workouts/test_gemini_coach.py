import json

import pytest

from workouts.coach import CoachError, GeminiCoach, RecommendationDraft, VersionDraft, prompts

from .conftest import GOOD_VERSION, REQUEST, FakeClient

GOOD_RECOMMENDATION = {
    "headline": "Upper-body hypertrophy, 45 minutes",
    "reason": "You trained legs two days ago.",
    "request": REQUEST,
}


def coach(*replies):
    client = FakeClient(replies)
    return GeminiCoach("key", "gemini-test", client=client), client


def test_parses_good_json(user):
    gemini, client = coach(json.dumps(GOOD_VERSION))

    draft = gemini.generate(user.profile, REQUEST, [])

    assert isinstance(draft, VersionDraft)
    assert draft.exercises[0].name == "Goblet Squat"
    call = client.calls[0]
    assert call["model"] == "gemini-test"
    assert call["config"].response_mime_type == "application/json"
    assert call["config"].response_schema is VersionDraft


def test_parses_fenced_json(user):
    gemini, client = coach("```json\n" + json.dumps(GOOD_VERSION) + "\n```")

    assert gemini.generate(user.profile, REQUEST, []).title == "Full-Body Strength"
    assert len(client.calls) == 1


def test_retries_once_after_a_schema_violation(user):
    bad = {**GOOD_VERSION, "exercises": [{**GOOD_VERSION["exercises"][0], "section": "finisher"}]}
    gemini, client = coach(json.dumps(bad), json.dumps(GOOD_VERSION))

    draft = gemini.generate(user.profile, REQUEST, [])

    assert draft.title == "Full-Body Strength"
    assert len(client.calls) == 2


@pytest.mark.parametrize(
    "bad",
    [
        {**GOOD_VERSION, "exercises": []},
        {**GOOD_VERSION, "title": ""},
        {**GOOD_VERSION, "summary": "x" * 301},
        {**GOOD_VERSION, "exercises": [{**GOOD_VERSION["exercises"][0], "sets": 0}]},
        {**GOOD_VERSION, "exercises": [GOOD_VERSION["exercises"][0]] * 41},
        {"title": "No exercises key", "summary": "x"},
    ],
)
def test_rejects_schema_violations_after_one_retry(user, bad):
    gemini, client = coach(json.dumps(bad), json.dumps(bad))

    with pytest.raises(CoachError):
        gemini.generate(user.profile, REQUEST, [])

    assert len(client.calls) == 2


def test_truncated_and_empty_output_fail_after_one_retry(user):
    gemini, client = coach('{"title": "Cut off', None)

    with pytest.raises(CoachError):
        gemini.generate(user.profile, REQUEST, [])

    assert len(client.calls) == 2


def test_transport_error_is_not_retried(user):
    gemini, client = coach(ConnectionError("down"))

    with pytest.raises(CoachError) as caught:
        gemini.generate(user.profile, REQUEST, [])

    assert isinstance(caught.value.__cause__, ConnectionError)
    assert len(client.calls) == 1


def test_adjust_prompt_includes_current_version_and_change(user):
    gemini, client = coach(json.dumps(GOOD_VERSION))
    versions = [{**GOOD_VERSION, "index": 0, "change_request": None}]

    gemini.adjust(user.profile, REQUEST, versions, "no jumping")

    prompt = client.calls[0]["contents"]
    assert "Goblet Squat" in prompt and "no jumping" in prompt


def test_recommend_parses_recommendation(user):
    gemini, client = coach(json.dumps(GOOD_RECOMMENDATION))

    draft = gemini.recommend(user.profile, [])

    assert isinstance(draft, RecommendationDraft)
    assert draft.request.workout_type == "strength"
    assert client.calls[0]["config"].response_schema is RecommendationDraft


def test_recommendation_with_an_out_of_range_request_is_rejected(user):
    bad = {**GOOD_RECOMMENDATION, "request": {**REQUEST, "length_minutes": 500}}
    gemini, _ = coach(json.dumps(bad), json.dumps(bad))

    with pytest.raises(CoachError):
        gemini.recommend(user.profile, [])


def test_profile_prompt_omits_empty_fields_and_identity(user):
    block = prompts.profile_block(user.profile)

    assert "ada@example.com" not in block and "Ada" not in block
    assert "injuries" not in block


def test_client_has_a_request_timeout():
    real = GeminiCoach("key", "gemini-test")

    assert real.client._api_client._http_options.timeout == 30_000


def test_timeout_surfaces_as_coach_error(user):
    gemini, client = coach(TimeoutError("read timed out"))

    with pytest.raises(CoachError):
        gemini.recommend(user.profile, [])

    assert len(client.calls) == 1
