from functools import lru_cache

from django.conf import settings

from .base import Coach, CoachError, RecommendationDraft, VersionDraft
from .demo import DemoCoach
from .gemini import GeminiCoach

__all__ = ["Coach", "CoachError", "DemoCoach", "GeminiCoach", "RecommendationDraft", "VersionDraft"]


@lru_cache
def _build(api_key, model):
    return GeminiCoach(api_key, model) if api_key else DemoCoach()


def get_coach():
    return _build(settings.GEMINI_API_KEY, settings.GEMINI_MODEL)
