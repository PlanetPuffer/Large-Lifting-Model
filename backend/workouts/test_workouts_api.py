import json

import pytest

from accounts import services as account_services
from workouts import services
from workouts.coach import GeminiCoach
from workouts.models import Workout

from .conftest import GOOD_VERSION, FailingCoach, FakeClient, RecordingCoach


@pytest.fixture
def workout(auth_client, request_body):
    return auth_client.post("/api/workouts/", request_body, format="json").json()


def test_requires_authentication(client):
    assert client.get("/api/workouts/").status_code == 401
    assert client.get("/api/recommendation/").status_code == 401


def test_create_workout(auth_client, user, request_body):
    response = auth_client.post("/api/workouts/", request_body, format="json")

    assert response.status_code == 201
    body = response.json()
    assert body["request"] == request_body
    assert body["selected_version"] == 0
    assert body["completed_at"] is None and body["rating"] is None
    version = body["versions"][0]
    assert version["index"] == 0 and version["change_request"] is None
    assert version["title"] and version["summary"]
    assert {e["section"] for e in version["exercises"]} == {"warmup", "main", "cooldown"}
    assert Workout.objects.get(pk=body["id"]).user == user


@pytest.mark.parametrize(
    "change",
    [
        {"length_minutes": 5},
        {"length_minutes": 121},
        {"difficulty": "brutal"},
        {"workout_type": "swimming"},
        {"equipment": "barn"},
    ],
)
def test_create_validates_request(auth_client, request_body, change):
    response = auth_client.post("/api/workouts/", {**request_body, **change}, format="json")

    assert response.status_code == 400
    assert next(iter(change)) in response.json()
    assert Workout.objects.count() == 0


def test_optional_request_fields_default_to_empty(auth_client, request_body):
    for field in ("target_area", "include", "exclude", "notes"):
        del request_body[field]

    response = auth_client.post("/api/workouts/", request_body, format="json")

    assert response.status_code == 201
    assert response.json()["request"]["target_area"] == ""


def test_list_is_newest_first_and_own_only(auth_client, other_client, request_body):
    first = auth_client.post("/api/workouts/", request_body, format="json").json()
    second = auth_client.post(
        "/api/workouts/", {**request_body, "workout_type": "yoga"}, format="json"
    ).json()
    other_client.post("/api/workouts/", request_body, format="json")

    rows = auth_client.get("/api/workouts/").json()

    assert [r["id"] for r in rows] == [second["id"], first["id"]]
    assert set(rows[0]) == {
        "id",
        "created",
        "title",
        "workout_type",
        "difficulty",
        "length_minutes",
        "completed_at",
        "rating",
        "actual_minutes",
    }
    assert rows[0]["workout_type"] == "yoga"
    assert rows[0]["title"] == second["versions"][0]["title"]


def test_retrieve_workout(auth_client, workout):
    assert auth_client.get(f"/api/workouts/{workout['id']}/").json() == workout


def test_delete_workout(auth_client, workout):
    assert auth_client.delete(f"/api/workouts/{workout['id']}/").status_code == 204
    assert auth_client.get(f"/api/workouts/{workout['id']}/").status_code == 404


def test_other_users_workout_is_404_and_untouched(auth_client, other_client, workout):
    url = f"/api/workouts/{workout['id']}/"

    assert other_client.get(url).status_code == 404
    assert (
        other_client.patch(url, {"rating": 1, "completed": True}, format="json").status_code == 404
    )
    assert (
        other_client.post(
            url + "adjust/", {"change_request": "no jumping"}, format="json"
        ).status_code
        == 404
    )
    assert other_client.delete(url).status_code == 404
    assert auth_client.get(url).json() == workout


def test_missing_workout_is_404(auth_client):
    assert auth_client.get("/api/workouts/9999/").status_code == 404


def test_adjust_appends_and_selects_new_version(auth_client, workout):
    response = auth_client.post(
        f"/api/workouts/{workout['id']}/adjust/", {"change_request": "no jumping"}, format="json"
    )

    assert response.status_code == 201
    body = response.json()
    assert len(body["versions"]) == 2
    assert body["selected_version"] == 1
    assert body["versions"][0] == workout["versions"][0]
    assert body["versions"][1]["index"] == 1
    assert body["versions"][1]["change_request"] == "no jumping"
    assert body["versions"][0]["based_on"] is None
    assert body["versions"][1]["based_on"] == 0


def test_adjust_builds_on_the_selected_version(auth_client, workout):
    url = f"/api/workouts/{workout['id']}/"
    auth_client.post(url + "adjust/", {"change_request": "harder"}, format="json")
    auth_client.patch(url, {"selected_version": 0}, format="json")

    body = auth_client.post(url + "adjust/", {"change_request": "easier"}, format="json").json()

    assert [v["index"] for v in body["versions"]] == [0, 1, 2]
    assert [v["based_on"] for v in body["versions"]] == [None, 0, 0]
    assert body["selected_version"] == 2


def test_adjust_passes_the_coach_only_the_selected_lineage(auth_client, workout, use_coach):
    coach = use_coach(RecordingCoach())
    url = f"/api/workouts/{workout['id']}/"
    auth_client.post(url + "adjust/", {"change_request": "harder"}, format="json")
    auth_client.patch(url, {"selected_version": 0}, format="json")
    auth_client.post(url + "adjust/", {"change_request": "easier"}, format="json")
    auth_client.post(url + "adjust/", {"change_request": "shorter"}, format="json")

    body = auth_client.get(url).json()
    assert [v["based_on"] for v in body["versions"]] == [None, 0, 0, 2]
    # v4 builds on v3, which went back to v1: the "harder" branch is not part of its history.
    assert [[v["index"] for v in history] for history in coach.histories] == [[0], [0], [0, 2]]


@pytest.mark.parametrize("change_request", ["", "x" * 501])
def test_adjust_validates_change_request(auth_client, workout, change_request):
    response = auth_client.post(
        f"/api/workouts/{workout['id']}/adjust/", {"change_request": change_request}, format="json"
    )

    assert response.status_code == 400
    assert "change_request" in response.json()


def test_patch_completed_sets_and_clears_completed_at(auth_client, workout):
    url = f"/api/workouts/{workout['id']}/"

    done = auth_client.patch(url, {"completed": True}, format="json").json()
    assert done["completed_at"] is not None

    again = auth_client.patch(url, {"completed": True}, format="json").json()
    assert again["completed_at"] == done["completed_at"]

    cleared = auth_client.patch(url, {"completed": False}, format="json").json()
    assert cleared["completed_at"] is None


def test_patch_feedback_fields(auth_client, workout):
    url = f"/api/workouts/{workout['id']}/"

    body = auth_client.patch(
        url,
        {"rating": 4, "comments": "Felt strong", "actual_minutes": 47},
        format="json",
    ).json()

    assert (body["rating"], body["comments"], body["actual_minutes"]) == (4, "Felt strong", 47)
    cleared = auth_client.patch(url, {"rating": None}, format="json").json()
    assert cleared["rating"] is None


@pytest.mark.parametrize(
    "payload",
    [{"rating": 0}, {"rating": 6}, {"actual_minutes": 0}, {"selected_version": -1}],
)
def test_patch_rejects_invalid_values(auth_client, workout, payload):
    response = auth_client.patch(f"/api/workouts/{workout['id']}/", payload, format="json")

    assert response.status_code == 400


def test_selected_version_out_of_range_is_400(auth_client, workout):
    url = f"/api/workouts/{workout['id']}/"

    response = auth_client.patch(url, {"selected_version": 1}, format="json")

    assert response.status_code == 400
    assert "selected_version" in response.json()
    assert auth_client.get(url).json()["selected_version"] == 0


def test_selected_version_can_go_back(auth_client, workout):
    url = f"/api/workouts/{workout['id']}/"
    auth_client.post(url + "adjust/", {"change_request": "shorter"}, format="json")

    body = auth_client.patch(url, {"selected_version": 0}, format="json").json()

    assert body["selected_version"] == 0


def test_coach_failure_on_create_is_502_and_stores_nothing(
    auth_client, request_body, use_coach, caplog
):
    use_coach(FailingCoach())

    response = auth_client.post("/api/workouts/", request_body, format="json")

    assert response.status_code == 502
    assert response.json() == {"detail": "The coach couldn't build a workout right now. Try again."}
    assert Workout.objects.count() == 0
    assert "Coach failed to build a workout" in caplog.text


def test_coach_failure_on_adjust_is_502_and_changes_nothing(auth_client, workout, use_coach):
    use_coach(FailingCoach())
    url = f"/api/workouts/{workout['id']}/"

    response = auth_client.post(url + "adjust/", {"change_request": "harder"}, format="json")

    assert response.status_code == 502
    assert "detail" in response.json()
    assert auth_client.get(url).json() == workout


def test_malformed_gemini_output_never_stores_a_partial_workout(
    auth_client, request_body, use_coach
):
    client = FakeClient(['{"title": "Half a workout"', "not json at all"])
    use_coach(GeminiCoach("key", "model", client=client))

    response = auth_client.post("/api/workouts/", request_body, format="json")

    assert response.status_code == 502
    assert len(client.calls) == 2
    assert Workout.objects.count() == 0


def test_prompts_carry_only_the_requesters_profile(
    auth_client, other_client, user, request_body, use_coach
):
    profile = account_services.get_or_create_profile(user)
    profile.injuries = "Torn left meniscus"
    profile.save()
    client = FakeClient([json.dumps(GOOD_VERSION)] * 2)
    use_coach(GeminiCoach("key", "model", client=client))

    auth_client.post("/api/workouts/", request_body, format="json")
    other_client.post("/api/workouts/", request_body, format="json")

    mine, theirs = (call["contents"] for call in client.calls)
    assert "Torn left meniscus" in mine and "Torn right hamstring" not in mine
    assert "Torn right hamstring" in theirs and "Torn left meniscus" not in theirs
    assert "ada@example.com" not in mine


def test_recent_workouts_are_the_last_three_of_that_user(user, other_client, request_body):
    for _ in range(4):
        services.create_workout(user, request_body)
    services.create_workout(other_client.user, request_body)

    recent = services.recent_workouts(user)

    assert len(recent) == 3
    assert recent[0]["created"] >= recent[1]["created"] >= recent[2]["created"]
    assert set(recent[0]) == {"created", "request", "version", "completed_at", "rating"}


@pytest.mark.parametrize("action", ["adjust", "recommend"])
def test_gemini_timeout_is_502_for_adjust_and_recommend(auth_client, workout, use_coach, action):
    use_coach(GeminiCoach("key", "model", client=FakeClient([TimeoutError("slow")])))
    url = f"/api/workouts/{workout['id']}/"

    if action == "adjust":
        response = auth_client.post(url + "adjust/", {"change_request": "harder"}, format="json")
    else:
        response = auth_client.get("/api/recommendation/")

    assert response.status_code == 502
    assert response.json()["detail"].startswith("The coach couldn't")
    assert auth_client.get(url).json() == workout


def test_adjust_and_recommend_prompts_carry_only_the_requesters_profile(
    auth_client, other_client, user, request_body, use_coach
):
    profile = account_services.get_or_create_profile(user)
    profile.injuries = "Torn left meniscus"
    profile.save()
    recommendation = {"headline": "Go", "reason": "Rest day done.", "request": request_body}
    replies = [json.dumps(GOOD_VERSION)] * 2 + [json.dumps(recommendation)]
    replies *= 2
    client = FakeClient(replies)
    use_coach(GeminiCoach("key", "model", client=client))
    for who in (auth_client, other_client):
        created = who.post("/api/workouts/", request_body, format="json").json()
        who.post(
            f"/api/workouts/{created['id']}/adjust/", {"change_request": "harder"}, format="json"
        )
        assert who.get("/api/recommendation/").status_code == 200

    prompts = [call["contents"] for call in client.calls]
    assert len(prompts) == 6
    mine, theirs = prompts[:3], prompts[3:]
    assert all("Torn left meniscus" in p and "Torn right hamstring" not in p for p in mine)
    assert all("Torn right hamstring" in p and "Torn left meniscus" not in p for p in theirs)


def test_concurrent_style_updates_do_not_overwrite_each_other(user, request_body):
    created = services.create_workout(user, request_body)
    stale = Workout.objects.get(pk=created.pk)

    services.adjust_workout(created, "harder")
    services.adjust_workout(stale, "easier")
    services.apply_update(stale, {"rating": 4})

    final = Workout.objects.get(pk=created.pk)
    assert len(final.versions) == 3
    assert [v["index"] for v in final.versions] == [0, 1, 2]
    assert [v["based_on"] for v in final.versions] == [None, 0, 0]
    assert final.rating == 4 and final.selected_version == 2


def test_lineage_follows_based_on_back_to_the_original():
    versions = [
        {"index": 0, "based_on": None},
        {"index": 1, "based_on": 0},
        {"index": 2, "based_on": 0},
        {"index": 3, "based_on": 2},
        {"index": 4, "based_on": None},
    ]

    assert [v["index"] for v in services.lineage(versions, 3)] == [0, 2, 3]
    assert [v["index"] for v in services.lineage(versions, 0)] == [0]
    # A rewrite stored before parents were recorded stands alone.
    assert [v["index"] for v in services.lineage(versions, 4)] == [4]
