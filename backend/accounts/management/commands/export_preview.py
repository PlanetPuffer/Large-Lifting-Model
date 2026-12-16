import itertools
import json
from datetime import UTC, date, datetime
from pathlib import Path
from unittest import mock

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts import demo
from accounts.serializers import ProfileSerializer, UserSerializer
from workouts import services
from workouts.coach import DemoCoach
from workouts.models import Workout
from workouts.serializers import DIFFICULTIES, EQUIPMENT, WorkoutSerializer

# The seed is taken at a fixed instant so the output only changes when the code does.
# The preview shifts every date by (now - ANCHOR) when a visitor signs in.
ANCHOR = datetime(2026, 1, 15, 12, 0, tzinfo=UTC)

TYPES = ["strength", "hypertrophy", "cardio", "hiit", "circuit", "mobility", "yoga"]
# "" and the Build page's focus suggestions.
FOCUS = ["", "Full body", "Upper body", "Lower body", "Core", "Arms"]
LENGTHS = [10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90, 120]
# The web app's quick changes, in the order AdjustPanel shows them.
CHIPS = ["No jumping", "Shorter", "Easier", "Harder", "Go easy on my shoulder"]
EXERCISE_FIELDS = ["section", "sets", "reps", "duration_seconds", "rest_seconds"]

DEFAULT_OUT = Path(settings.BASE_DIR).parent / "frontend" / "src" / "preview" / "fixtures"


class _AnchorDate(date):
    @classmethod
    def today(cls):
        return ANCHOR.date()


def _request(wtype, difficulty, equipment, focus, length):
    return {
        "length_minutes": length,
        "difficulty": difficulty,
        "workout_type": wtype,
        "target_area": focus,
        "equipment": equipment,
        "include": "",
        "exclude": "",
        "notes": "",
    }


class _Tables:
    """Interns moves, exercises, titles, summaries and versions so each is written once."""

    def __init__(self):
        self.moves, self.exercises, self.titles, self.summaries = {}, {}, {}, {}
        self.states, self.versions = {}, {}

    @staticmethod
    def _id(table, key):
        return table.setdefault(key, len(table))

    def version(self, title, summary, exercises):
        ids = tuple(
            self._id(
                self.exercises,
                (
                    self._id(self.moves, (e["name"], e["cue"])),
                    *(e[f] for f in EXERCISE_FIELDS),
                ),
            )
            for e in exercises
        )
        state = self._id(self.states, (self._id(self.titles, title), ids))
        return self._id(self.versions, (state, self._id(self.summaries, summary))), state

    def dump(self):
        return {
            "moves": [list(k) for k in self.moves],
            "exercises": [list(k) for k in self.exercises],
            "titles": list(self.titles),
            "summaries": list(self.summaries),
            "states": [[title, list(ids)] for title, ids in self.states],
            "versions": [list(k) for k in self.versions],
        }


class Command(BaseCommand):
    help = "Write the GitHub Pages preview fixtures from the demo seed and the DemoCoach."

    def add_arguments(self, parser):
        parser.add_argument("--out", type=Path, default=DEFAULT_OUT)

    def handle(self, *args, **options):
        with (
            mock.patch("django.utils.timezone.now", return_value=ANCHOR),
            mock.patch("accounts.demo.date", _AnchorDate),
            mock.patch("accounts.demo.secrets.token_hex", return_value="preview"),
            transaction.atomic(),
        ):
            user = demo.create_guest()
            guest = self._guest(user)
            coach = self._coach(user.profile, services.recent_workouts(user), guest)
            transaction.set_rollback(True)

        out = options["out"]
        out.mkdir(parents=True, exist_ok=True)
        (out / "guest.json").write_text(json.dumps(guest, indent=2, sort_keys=True) + "\n")
        (out / "coach.json").write_text(json.dumps(coach, separators=(",", ":")) + "\n")
        self.stdout.write(
            f"Wrote {len(guest['workouts'])} workouts, {len(coach['generate'])} generated "
            f"and {len(coach['versions'])} distinct versions to {out}"
        )

    def _guest(self, user):
        workouts = WorkoutSerializer(Workout.objects.filter(user=user), many=True).data
        # Ids from 1 in insertion order, so the output doesn't depend on database sequences.
        renumber = {old: new for new, old in enumerate(sorted(w["id"] for w in workouts), 1)}
        recommendation = services.get_recommendation(user)
        return {
            "anchor": ANCHOR.isoformat(),
            "user": {k: v for k, v in UserSerializer(user).data.items() if k != "id"},
            "profile": ProfileSerializer(user.profile).data,
            "workouts": [{**w, "id": renumber[w["id"]]} for w in workouts],
            "recommendation": {k: v for k, v in recommendation.items() if k != "date"},
            "starter": services.starter_request(user.profile),
        }

    def _coach(self, profile, recent, guest):
        coach = DemoCoach()
        tables = _Tables()
        adjust = {}

        def generate(request):
            draft = coach.generate(profile, request, recent)
            version = {
                "title": draft.title,
                "summary": draft.summary,
                "exercises": [e.model_dump() for e in draft.exercises],
            }
            vid, _ = tables.version(**version)
            return vid, version

        def rewrite(request, history, depth):
            """Runs every quick change on the last version of `history`, `depth` levels deep."""
            base = history[-1]
            _, state = tables.version(base["title"], base["summary"], base["exercises"])
            key = (TYPES.index(request["workout_type"]), EQUIPMENT.index(request["equipment"]))
            results = []
            for chip in CHIPS:
                draft = coach.adjust(profile, request, history, chip)
                version = {
                    "title": draft.title,
                    "summary": draft.summary,
                    "exercises": [e.model_dump() for e in draft.exercises],
                }
                vid, _ = tables.version(**version)
                results.append(vid)
                if depth > 1:
                    rewrite(request, [*history, version], depth - 1)
            # The preview finds results by request type, equipment and the version's content.
            # Two versions with the same content must therefore rewrite the same way.
            if adjust.setdefault((*key, state), results) != results:
                raise CommandError(f"Conflicting rewrites for {base['title']}")

        grid = []
        for wtype, difficulty, equipment, focus, length in itertools.product(
            TYPES, DIFFICULTIES, EQUIPMENT, FOCUS, LENGTHS
        ):
            request = _request(wtype, difficulty, equipment, focus, length)
            vid, version = generate(request)
            grid.append(vid)
            rewrite(request, [version], 1)

        exact = []
        for request in (guest["recommendation"]["request"], guest["starter"]["request"]):
            vid, version = generate(request)
            exact.append({"request": request, "version": vid})
            rewrite(request, [version], 2)

        for workout in guest["workouts"]:
            for version in workout["versions"]:
                history = services.lineage(workout["versions"], version["index"])
                rewrite(workout["request"], history, 2)

        return {
            **tables.dump(),
            "grid": {
                "types": TYPES,
                "difficulties": DIFFICULTIES,
                "equipment": EQUIPMENT,
                "focus": FOCUS,
                "lengths": LENGTHS,
            },
            "generate": grid,
            "exact": exact,
            "chips": CHIPS,
            "adjust": [[*key, results] for key, results in adjust.items()],
        }
