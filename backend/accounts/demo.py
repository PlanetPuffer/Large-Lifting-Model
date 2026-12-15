import secrets
from datetime import date, timedelta

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from workouts.coach import DemoCoach
from workouts.models import Workout

from . import services
from .models import Experience, WorkoutType

User = get_user_model()

GUEST_DOMAIN = "demo.local"

# (days ago, type, difficulty, minutes, target area, equipment, rating, actual minutes)
SEED_PLAN = [
    (1, "hypertrophy", "medium", 50, "upper body", "full_gym", 4, 52),
    (3, "strength", "hard", 60, "lower body", "full_gym", 5, 64),
    (4, "mobility", "easy", 20, "", "bodyweight", 4, 20),
    (6, "circuit", "medium", 35, "full body", "dumbbells", 3, 38),
    (8, "strength", "medium", 55, "upper body", "full_gym", 4, 55),
    (11, "cardio", "easy", 30, "", "full_gym", 3, 32),
    (13, "strength", "hard", 60, "lower body", "full_gym", 5, 61),
    (16, "hiit", "medium", 25, "full body", "bodyweight", 2, 22),
    (19, "hypertrophy", "medium", 45, "arms", "dumbbells", 4, 47),
    (22, "yoga", "easy", 30, "", "bodyweight", 5, 30),
    (26, "strength", "medium", 50, "full body", "full_gym", 4, 54),
    (31, "cardio", "medium", 40, "", "full_gym", 3, 41),
]
ADJUSTED = (9, "hiit", "hard", 30, "full body", "bodyweight", 4, 28, "no jumping")
ADJUSTED_INCLUDE = "jump squat, high knees"


def _request(wtype, difficulty, minutes, area, equipment, include=""):
    return {
        "length_minutes": minutes,
        "difficulty": difficulty,
        "workout_type": wtype,
        "target_area": area,
        "equipment": equipment,
        "include": include,
        "exclude": "",
        "notes": "",
    }


def _version(draft, index, created, change_request=None):
    return {
        "index": index,
        "title": draft.title,
        "summary": draft.summary,
        "exercises": [e.model_dump() for e in draft.exercises],
        "change_request": change_request,
        "created": created.isoformat(),
    }


def _seed(user, profile):
    coach = DemoCoach()
    now = timezone.now()
    entries = [(*row, None) for row in SEED_PLAN] + [ADJUSTED]
    for days_ago, wtype, difficulty, minutes, area, equipment, rating, actual, change in entries:
        created = now - timedelta(days=days_ago, hours=3)
        include = ADJUSTED_INCLUDE if change else ""
        request = _request(wtype, difficulty, minutes, area, equipment, include)
        draft = coach.generate(profile, request, [])
        versions = [_version(draft, 0, created)]
        if change:
            adjusted = coach.adjust(profile, request, versions, change)
            versions.append(_version(adjusted, 1, created + timedelta(minutes=2), change))
        Workout.objects.create(
            user=user,
            created=created,
            request=request,
            versions=versions,
            selected_version=len(versions) - 1,
            completed_at=created + timedelta(minutes=actual + 5),
            rating=rating,
            actual_minutes=actual,
        )


@transaction.atomic
def create_guest():
    email = f"guest-{secrets.token_hex(6)}@{GUEST_DOMAIN}"
    user = User(username=email, email=email, first_name="Alex", last_name="Rivera")
    user.set_unusable_password()
    user.save()
    profile = services.get_or_create_profile(
        user,
        is_guest=True,
        date_of_birth=date.today().replace(year=date.today().year - 29, day=1),
        gender="other",
        height_cm=178,
        weight_kg=82,
        experience=Experience.INTERMEDIATE,
        favourite_type=WorkoutType.HYPERTROPHY,
        goal="Build strength for a first powerlifting meet",
        injuries="Old left shoulder strain",
    )
    _seed(user, profile)
    return user


def prune_guests(max_age=timedelta(hours=24)):
    stale = User.objects.filter(profile__is_guest=True, date_joined__lt=timezone.now() - max_age)
    count = stale.count()
    stale.delete()
    return count
