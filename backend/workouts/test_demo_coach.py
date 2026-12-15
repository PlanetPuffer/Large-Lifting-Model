from types import SimpleNamespace

import pytest

from workouts.coach import DemoCoach, VersionDraft
from workouts.coach.moves import REGISTRY

from .conftest import REQUEST

PROFILE = SimpleNamespace(
    injuries="", favourite_type="strength", goal="", experience="intermediate"
)
TYPES = ["strength", "hypertrophy", "cardio", "hiit", "circuit", "mobility", "yoga"]


def request(**changes):
    return {**REQUEST, **changes}


def build(**changes):
    return DemoCoach().generate(PROFILE, request(**changes), [])


def adjust(draft, change_request, **changes):
    version = {**draft.model_dump(), "index": 0, "change_request": None}
    return DemoCoach().adjust(PROFILE, request(**changes), [version], change_request)


def names(draft, section=None):
    return [e.name for e in draft.exercises if section is None or e.section == section]


def flags(draft):
    return set().union(*(REGISTRY[n].flags for n in names(draft)))


@pytest.mark.parametrize("workout_type", TYPES)
@pytest.mark.parametrize("difficulty", ["easy", "medium", "hard"])
@pytest.mark.parametrize("equipment", ["full_gym", "dumbbells", "bodyweight", "home_basic"])
@pytest.mark.parametrize("area", ["", "upper body", "legs", "core", "arms"])
def test_every_combination_is_a_valid_complete_workout(workout_type, difficulty, equipment, area):
    draft = build(
        workout_type=workout_type, difficulty=difficulty, equipment=equipment, target_area=area
    )

    VersionDraft.model_validate(draft.model_dump())
    sections = [e.section for e in draft.exercises]
    assert sections == sorted(sections, key=["warmup", "main", "cooldown"].index)
    assert sections.count("main") >= 2
    assert len(set(names(draft))) == len(names(draft))
    assert all(e.cue for e in draft.exercises)
    assert draft.title and draft.summary


def test_is_deterministic():
    assert build() == build()


def test_scales_with_length():
    short = build(length_minutes=20)
    long = build(length_minutes=90)

    assert len(names(long, "main")) > len(names(short, "main"))
    assert max(e.sets for e in long.exercises if e.section == "main") > max(
        e.sets for e in short.exercises if e.section == "main"
    )


def test_prescriptions_follow_type_and_difficulty():
    strength = build(workout_type="strength", difficulty="hard", target_area="")
    hypertrophy = build(workout_type="hypertrophy", difficulty="medium", target_area="")
    hiit = build(workout_type="hiit", difficulty="medium", equipment="bodyweight")

    lift = next(e for e in strength.exercises if e.section == "main" and e.reps)
    assert lift.reps.startswith("3") and lift.rest_seconds >= 150
    pump = next(e for e in hypertrophy.exercises if e.section == "main" and e.reps)
    assert pump.reps.startswith("10") and pump.rest_seconds <= 90
    work = [e for e in hiit.exercises if e.section == "main"]
    assert all(e.duration_seconds == 40 and e.rest_seconds == 20 for e in work)


def test_equipment_is_respected():
    draft = build(equipment="bodyweight", workout_type="strength")

    assert {REGISTRY[n].equip for n in names(draft)} == {"body"}


def test_target_area_selects_matching_movements():
    lower = build(target_area="legs", workout_type="strength")
    upper = build(target_area="upper body", workout_type="strength")

    assert {REGISTRY[n].pattern for n in names(lower, "main")} <= {"squat", "hinge", "lunge"}
    assert {REGISTRY[n].pattern for n in names(upper, "main")} <= {"push", "pull", "press", "arms"}


def test_exclude_keywords_and_include_are_honoured():
    draft = build(
        workout_type="hiit", exclude="burpees, squat", include="mountain climber", length_minutes=40
    )

    assert not any("burpee" in n.lower() or "squat" in n.lower() for n in names(draft))
    assert "Mountain Climber" in names(draft, "main")


def test_injuries_in_the_profile_steer_selection():
    hurt = SimpleNamespace(injuries="Old left shoulder strain", favourite_type=None)

    draft = DemoCoach().generate(hurt, request(difficulty="easy", target_area="upper body"), [])

    assert "shoulder" not in flags(draft)
    assert "shoulder" in draft.summary


def test_avoids_repeating_the_last_workout():
    first = build()
    recent = [{"version": first.model_dump()}]

    second = DemoCoach().generate(PROFILE, request(), recent)

    assert len(set(names(first, "main")) & set(names(second, "main"))) < len(names(first, "main"))


def jumpy(**changes):
    return build(
        workout_type="hiit",
        equipment="bodyweight",
        include="jump squat, high knees",
        length_minutes=40,
        **changes,
    )


def test_no_jumping_swaps_jump_movements():
    before = jumpy()
    assert "jump" in flags(before)

    after = adjust(before, "no jumping", workout_type="hiit", equipment="bodyweight")

    assert "jump" not in flags(after)
    assert all(e.duration_seconds == 40 for e in after.exercises if e.section == "main")
    assert len(names(after, "main")) == len(names(before, "main"))
    assert set(names(after)) != set(names(before))
    assert "swapped" in after.summary.lower()


def test_negations_with_other_words_are_understood():
    before = jumpy()

    after = adjust(before, "Please, no burpees and no jump squats", workout_type="hiit")

    assert "Jump Squat" not in names(after)


def test_shorter_trims_the_main_block():
    before = build(length_minutes=60)

    after = adjust(before, "can we cut it down? less time please")

    assert len(names(after, "main")) < len(names(before, "main"))
    assert names(after, "warmup") == names(before, "warmup")


@pytest.mark.parametrize("area", ["knee", "shoulder"])
def test_body_part_requests_swap_the_affected_movements(area):
    before = build(workout_type="hypertrophy", target_area="", length_minutes=60)
    assert area in flags(before)

    after = adjust(before, f"my {area} hurts", workout_type="hypertrophy")

    assert area not in flags(after)
    assert len(names(after, "main")) >= len(names(before, "main")) - 1


def test_harder_and_easier_change_the_volume():
    before = build(difficulty="medium")

    harder = adjust(before, "make it harder")
    easier = adjust(before, "this is too hard, go easier")

    main = lambda draft: [e for e in draft.exercises if e.section == "main"]  # noqa: E731
    assert [e.sets for e in main(harder)] > [e.sets for e in main(before)]
    assert [e.sets for e in main(easier)] < [e.sets for e in main(before)]
    assert (
        main(harder)[0].rest_seconds < main(before)[0].rest_seconds < main(easier)[0].rest_seconds
    )


def test_unknown_requests_get_a_generic_swap():
    before = build()

    after = adjust(before, "surprise me")

    assert names(after, "main")[:2] != names(before, "main")[:2]
    assert names(after, "main")[2:] == names(before, "main")[2:]


def test_recommendation_alternates_areas_and_steps_up_after_a_great_session():
    workout = {
        "created": "2026-03-01T10:00:00+00:00",
        "request": request(target_area="lower body"),
        "version": build(target_area="lower body").model_dump(),
        "completed_at": "2026-03-01T11:00:00+00:00",
        "rating": 5,
    }

    draft = DemoCoach().recommend(PROFILE, [workout])

    assert draft.request.target_area == "upper body"
    assert draft.request.difficulty == "hard"
    assert "5/5" in draft.reason
