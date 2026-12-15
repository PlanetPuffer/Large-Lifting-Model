from typing import Literal, Protocol

from pydantic import BaseModel, Field

WorkoutType = Literal["strength", "hypertrophy", "cardio", "hiit", "circuit", "mobility", "yoga"]
Difficulty = Literal["easy", "medium", "hard"]
Equipment = Literal["full_gym", "dumbbells", "bodyweight", "home_basic"]
Section = Literal["warmup", "main", "cooldown"]


class CoachError(Exception):
    pass


class ExerciseDraft(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    section: Section
    sets: int | None = Field(ge=1, le=20)
    reps: str | None = Field(max_length=40)
    duration_seconds: int | None = Field(ge=5, le=7200)
    rest_seconds: int | None = Field(ge=0, le=600)
    cue: str = Field(max_length=300)


class VersionDraft(BaseModel):
    title: str = Field(min_length=1, max_length=80)
    summary: str = Field(min_length=1, max_length=300)
    exercises: list[ExerciseDraft] = Field(min_length=1, max_length=40)


class RequestDraft(BaseModel):
    length_minutes: int = Field(ge=10, le=120)
    difficulty: Difficulty
    workout_type: WorkoutType
    target_area: str = Field(max_length=100)
    equipment: Equipment
    include: str = Field(max_length=500)
    exclude: str = Field(max_length=500)
    notes: str = Field(max_length=500)


class RecommendationDraft(BaseModel):
    headline: str = Field(min_length=1, max_length=120)
    reason: str = Field(min_length=1, max_length=400)
    request: RequestDraft


class Coach(Protocol):
    def generate(self, profile, request: dict, recent: list[dict]) -> VersionDraft: ...

    def adjust(
        self, profile, request: dict, versions: list[dict], change_request: str
    ) -> VersionDraft: ...

    def recommend(self, profile, recent: list[dict]) -> RecommendationDraft: ...
