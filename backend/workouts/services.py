from datetime import UTC, datetime

from django.db import IntegrityError, transaction
from django.utils import timezone

from accounts.services import get_or_create_profile

from .coach import get_coach
from .coach.base import RecommendationDraft, VersionDraft
from .models import DailyRecommendation, Workout

RECENT_COUNT = 3
DIFFICULTY_BY_EXPERIENCE = {"beginner": "easy", "intermediate": "medium", "advanced": "hard"}


def version_entry(draft: VersionDraft, index, *, based_on=None, change_request=None, created=None):
    return {
        "index": index,
        "title": draft.title,
        "summary": draft.summary,
        "exercises": [e.model_dump() for e in draft.exercises],
        "change_request": change_request,
        "based_on": based_on,
        "created": (created or timezone.now()).isoformat(),
    }


def lineage(versions, index):
    """The chain of versions that led to `index`, oldest first, skipping sibling rewrites."""
    chain = []
    while index is not None:
        chain.append(versions[index])
        index = versions[index]["based_on"]
    return chain[::-1]


def recent_workouts(user, limit=RECENT_COUNT):
    return [
        {
            "created": w.created.isoformat(),
            "request": w.request,
            "version": w.current_version,
            "completed_at": w.completed_at.isoformat() if w.completed_at else None,
            "rating": w.rating,
        }
        for w in Workout.objects.filter(user=user)[:limit]
    ]


def create_workout(user, request):
    profile = get_or_create_profile(user)
    draft = get_coach().generate(profile, request, recent_workouts(user))
    return Workout.objects.create(user=user, request=request, versions=[version_entry(draft, 0)])


def adjust_workout(workout, change_request):
    profile = get_or_create_profile(workout.user)
    based_on = workout.selected_version
    history = lineage(workout.versions, based_on)
    draft = get_coach().adjust(profile, workout.request, history, change_request)
    with transaction.atomic():
        locked = Workout.objects.select_for_update().get(pk=workout.pk)
        entry = version_entry(
            draft, len(locked.versions), based_on=based_on, change_request=change_request
        )
        locked.versions = [*locked.versions, entry]
        locked.selected_version = len(locked.versions) - 1
        locked.save(update_fields=["versions", "selected_version"])
    return locked


def apply_update(workout, data):
    changed = [f for f in ("selected_version", "rating", "comments", "actual_minutes") if f in data]
    for field in changed:
        setattr(workout, field, data[field])
    if "completed" in data:
        if not data["completed"]:
            workout.completed_at = None
            changed.append("completed_at")
        elif workout.completed_at is None:
            workout.completed_at = timezone.now()
            changed.append("completed_at")
    if changed:
        # Only the touched columns, so a concurrent adjust's new version is not overwritten.
        workout.save(update_fields=changed)
        workout.refresh_from_db()
    return workout


def starter_request(profile):
    favourite = profile.favourite_type or "strength"
    notes = f"Work around: {profile.injuries}"[:500] if profile.injuries else ""
    request = {
        "length_minutes": 30,
        "difficulty": DIFFICULTY_BY_EXPERIENCE.get(profile.experience, "easy"),
        "workout_type": favourite,
        "target_area": "",
        "equipment": "bodyweight",
        "include": "",
        "exclude": "",
        "notes": notes,
    }
    goal = f" It fits your goal: {profile.goal.rstrip('.')}." if profile.goal else ""
    return {
        "kind": "starter",
        "headline": f"Start with a 30-minute full-body {favourite} session",
        "reason": f"A short, equipment-free session is an easy first workout to log.{goal}",
        "request": request,
    }


def get_recommendation(user):
    today = datetime.now(UTC).date()
    profile = get_or_create_profile(user)
    recent = recent_workouts(user)
    if not recent:
        return {"date": today.isoformat(), **starter_request(profile)}
    cached = DailyRecommendation.objects.filter(user=user, date=today).first()
    if cached:
        return cached.payload
    draft = get_coach().recommend(profile, recent)
    payload = _recommendation_payload(draft, today)
    try:
        with transaction.atomic():
            DailyRecommendation.objects.create(user=user, date=today, payload=payload)
    except IntegrityError:
        return DailyRecommendation.objects.get(user=user, date=today).payload
    return payload


def _recommendation_payload(draft: RecommendationDraft, today):
    return {
        "date": today.isoformat(),
        "kind": "personal",
        "headline": draft.headline,
        "reason": draft.reason,
        "request": draft.request.model_dump(),
    }
