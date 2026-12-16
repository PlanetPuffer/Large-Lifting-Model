import os
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

from workouts.coach import DemoCoach, VersionDraft
from workouts.coach.demo import _flags_in
from workouts.coach.moves import MOVES, REGISTRY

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


def lower_body(**changes):
    return build(workout_type="hypertrophy", target_area="lower body", length_minutes=60, **changes)


def adjust_lower(draft, change_request):
    return adjust(draft, change_request, workout_type="hypertrophy", target_area="lower body")


def tools(draft):
    return set().union(*(REGISTRY[n].tools for n in names(draft)))


def test_no_barbell_swaps_barbell_lifts_that_have_no_barbell_in_the_name():
    before = lower_body(include="front squat")
    assert "Front Squat" in names(before)

    after = adjust_lower(before, "No barbell, my lower back is tight")

    assert "Front Squat" not in names(after)
    assert "barbell" not in tools(after)
    assert "back" not in flags(after)
    assert "Nothing in this session conflicts" not in after.summary


@pytest.mark.parametrize(
    ("word", "include", "equipment"),
    [
        ("barbell", "front squat", "full_gym"),
        ("dumbbell", "dumbbell", "full_gym"),
        ("dumbbells", "dumbbell", "full_gym"),
        ("machines", "machine", "full_gym"),
        ("cables", "cable", "full_gym"),
        ("bands", "banded", "home_basic"),
    ],
)
def test_avoided_equipment_is_removed_and_never_chosen_as_a_replacement(word, include, equipment):
    changes = {"include": include, "equipment": equipment, "target_area": ""}
    before = build(length_minutes=60, **changes)
    wanted = word.rstrip("s")
    assert wanted in tools(before)

    after = adjust(before, f"no {word} today", **changes)

    assert wanted not in tools(after)
    assert "Nothing in this session conflicts" not in after.summary


def test_avoided_equipment_is_kept_out_of_generation_too():
    draft = build(exclude="barbell, machines", length_minutes=60)

    assert not tools(draft) & {"barbell", "machine"}


@pytest.mark.parametrize(
    "text",
    [
        "my lower back is tight",
        "tight lower back",
        "my back is sore",
        "stiff back",
        "I tweaked my back",
        "back is achy",
        "lower back pain",
        "my back hurts",
        "bad back",
        "pain in my lower back",
    ],
)
def test_back_discomfort_is_recognised_in_natural_phrasings(text):
    assert "back" in _flags_in(text)


@pytest.mark.parametrize(
    "text",
    [
        "upper back day",
        "go back to basics",
        "come back stronger",
        "back squat",
        "no back squat today",
        "my knee is sore, back to normal soon",
        "tight shoulders",
    ],
)
def test_back_in_other_senses_is_not_a_flag(text):
    assert "back" not in _flags_in(text)


def test_upper_back_target_area_still_means_upper_body():
    draft = build(target_area="upper back", workout_type="hypertrophy")

    assert draft.title == "Upper-Body Hypertrophy"


def test_back_squat_request_does_not_trigger_a_back_swap():
    before = lower_body(include="conventional deadlift")
    assert "Conventional Deadlift" in names(before)

    after = adjust_lower(before, "no back squat")

    assert "Barbell Back Squat" not in names(after)
    assert "Conventional Deadlift" in names(after)


def test_knee_request_swaps_step_up_for_a_knee_safe_move():
    before = build(
        workout_type="hypertrophy",
        target_area="lower body",
        equipment="dumbbells",
        include="step-up",
    )
    assert "Dumbbell Step-Up" in names(before)

    after = adjust(
        before,
        "My knee is sore today",
        workout_type="hypertrophy",
        target_area="lower body",
        equipment="dumbbells",
    )

    assert "Dumbbell Step-Up" not in names(after)
    assert "Reverse Lunge" not in names(after)
    assert "knee" not in flags(after)


@pytest.mark.parametrize("equipment", ["full_gym", "dumbbells", "home_basic", "bodyweight"])
@pytest.mark.parametrize("area", ["lower body", "", "legs"])
@pytest.mark.parametrize("workout_type", ["strength", "hypertrophy", "circuit", "hiit"])
def test_knee_swaps_never_choose_knee_flagged_moves(equipment, area, workout_type):
    changes = {"equipment": equipment, "target_area": area, "workout_type": workout_type}
    before = build(length_minutes=60, **changes)

    after = adjust(before, "my knee is sore", **changes)

    swapped_in = set(names(after)) - set(names(before))
    assert not any("knee" in REGISTRY[n].flags for n in swapped_in)
    assert "knee" not in flags(after)


LOWER_SESSION = {"squat", "hinge", "lunge", "legacc", "c_lower", "c_full", "core", "c_core"}
KNEE_EXEMPT = {"Single-Leg Romanian Deadlift", "Glute Bridge March"}


def test_every_knee_loading_move_is_knee_flagged():
    loading = [
        m
        for m in MOVES
        if (
            m.pattern in {"squat", "lunge", "c_lower"}
            or "jump" in m.flags
            or any(word in m.name.lower() for word in ("squat", "lunge", "step-up"))
        )
        and m.name not in KNEE_EXEMPT
    ]

    assert len(loading) >= 15
    assert [m.name for m in loading if "knee" not in m.flags] == []


@pytest.mark.parametrize("equipment", ["dumbbells", "bodyweight"])
@pytest.mark.parametrize("workout_type", ["strength", "hypertrophy", "circuit"])
def test_knee_complaint_never_brings_other_body_areas_into_a_lower_body_session(
    equipment, workout_type
):
    changes = {"equipment": equipment, "workout_type": workout_type, "target_area": "lower body"}
    before = build(length_minutes=60, **changes)

    after = adjust(before, "my knee is sore", **changes)

    for name in set(names(after, "main")) - set(names(before, "main")):
        assert REGISTRY[name].pattern in LOWER_SESSION, name
    assert "knee" not in flags(after)


def test_a_move_without_a_safe_replacement_is_removed():
    changes = {"equipment": "bodyweight", "workout_type": "hiit", "target_area": "lower body"}
    before = build(length_minutes=40, **changes)
    assert any("knee" in REGISTRY[n].flags for n in names(before, "main"))

    after = adjust(before, "my knee hurts", **changes)

    assert "knee" not in flags(after)
    assert "Removed" in after.summary or "Swapped" in after.summary
    assert "Kept" not in after.summary


def test_two_knee_moves_with_no_swap_are_kept_with_a_note():
    exercises = [
        {
            "name": name,
            "section": "main",
            "sets": 3,
            "reps": "12",
            "duration_seconds": None,
            "rest_seconds": 20,
            "cue": REGISTRY[name].cue,
        }
        for name in ("Squat to Reach", "Lateral Skater Step")
    ]
    version = {"title": "Lower-Body Circuit", "summary": "", "exercises": exercises, "index": 0}
    changes = {"workout_type": "circuit", "equipment": "bodyweight", "target_area": "lower body"}

    after = DemoCoach().adjust(PROFILE, request(**changes), [version], "my knee is sore")

    assert names(after) == ["Squat to Reach", "Lateral Skater Step"]
    assert "Kept Squat to Reach; there's no knee-friendly swap" in after.summary
    assert "Kept Lateral Skater Step; there's no knee-friendly swap" in after.summary


def test_no_bar_removes_every_barbell_and_bar_move():
    before = lower_body(include="front squat")
    assert "Barbell Back Squat" in names(before)

    after = adjust_lower(before, "without the bar")

    assert not tools(after) & {"barbell", "bar"}


def test_every_move_needing_equipment_has_gear():
    assert [m.name for m in MOVES if m.equip == "gym" and not m.gear] == []


def test_no_machines_removes_the_rower():
    draft = build(include="easy rowing")
    assert "Easy Rowing" in names(draft)

    after = adjust(draft, "no machines")

    assert "Easy Rowing" not in names(after)
    assert "machine" not in tools(after)


@pytest.mark.parametrize(
    "text",
    ["my back's tight", "back tightness", "my back is on fire", "tightness in my lower back"],
)
def test_more_back_phrasings(text):
    assert "back" in _flags_in(text)


def test_back_complaint_never_swaps_a_hinge_for_a_back_flagged_move():
    before = lower_body(include="romanian deadlift")
    assert "back" in flags(before)

    after = adjust_lower(before, "my lower back is tight")

    assert "back" not in flags(after)


def test_unrecognised_requests_say_so():
    after = adjust(build(), "surprise me")

    assert "couldn't match" in after.summary


def test_gear_with_a_move_word_removes_only_those_moves():
    before = build(include="dumbbell row, dumbbell step-up", target_area="", length_minutes=75)
    rows = {n for n in names(before) if "Dumbbell Row" in n}
    assert rows

    after = adjust(before, "no dumbbell rows")

    assert not {n for n in names(after) if "Row" in n and "dumbbell" in REGISTRY[n].tools}
    assert "Dumbbell Step-Up" in names(after)


def test_no_pull_up_bar_targets_the_pull_up_not_the_barbell_lifts():
    before = build(include="pull-up, front squat", target_area="", length_minutes=75)
    assert {"Pull-Up", "Front Squat"} <= set(names(before))

    after = adjust(before, "no pull-up bar")

    assert "Pull-Up" not in names(after)
    assert "Front Squat" in names(after)


def test_a_bare_gear_phrase_removes_the_whole_class():
    before = build(include="pull-up, front squat", target_area="", length_minutes=75)

    after = adjust(before, "no bar")

    assert not tools(after) & {"bar", "barbell"}


def test_the_same_request_and_rewrites_give_the_same_workout_in_every_process():
    # String hashing is salted per process, so this catches iteration over sets of names.
    script = (
        "from types import SimpleNamespace\n"
        "from workouts.coach import DemoCoach\n"
        f"request = {REQUEST!r}\n"
        "profile = SimpleNamespace(\n"
        "    injuries='Old left shoulder strain', favourite_type='strength', goal=''\n"
        ")\n"
        "coach = DemoCoach()\n"
        "first = coach.generate(profile, request, [])\n"
        "print(first.model_dump_json())\n"
        "versions = [first.model_dump()]\n"
        "for change in ('no jumping', 'shorter', 'harder', 'my knee is sore'):\n"
        "    versions.append(coach.adjust(profile, request, versions, change).model_dump())\n"
        "    print(versions[-1])\n"
    )
    outputs = {
        subprocess.run(
            [sys.executable, "-c", script],
            cwd=Path(__file__).resolve().parent.parent,
            env={**os.environ, "PYTHONHASHSEED": seed},
            capture_output=True,
            text=True,
            check=True,
        ).stdout
        for seed in ("1", "2", "3", "4")
    }
    assert len(outputs) == 1
