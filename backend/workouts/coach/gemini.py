import logging
import re

from google import genai
from google.genai import types
from pydantic import ValidationError

from . import prompts
from .base import CoachError, RecommendationDraft, VersionDraft

logger = logging.getLogger(__name__)

ATTEMPTS = 2
TIMEOUT_MS = 30_000
FENCE = re.compile(r"^\s*```(?:json)?\s*(.*?)\s*```\s*$", re.DOTALL | re.IGNORECASE)


class GeminiCoach:
    def __init__(self, api_key, model, client=None):
        self.model = model
        self.client = client or genai.Client(
            api_key=api_key, http_options=types.HttpOptions(timeout=TIMEOUT_MS)
        )

    def generate(self, profile, request, recent):
        prompt = prompts.generate_prompt(profile, request, recent)
        return self._ask(prompt, VersionDraft)

    def adjust(self, profile, request, versions, change_request):
        prompt = prompts.adjust_prompt(profile, request, versions, change_request)
        return self._ask(prompt, VersionDraft)

    def recommend(self, profile, recent):
        return self._ask(prompts.recommend_prompt(profile, recent), RecommendationDraft)

    def _ask(self, prompt, schema):
        config = types.GenerateContentConfig(
            system_instruction=prompts.SYSTEM,
            response_mime_type="application/json",
            response_schema=schema,
        )
        for attempt in range(1, ATTEMPTS + 1):
            try:
                response = self.client.models.generate_content(
                    model=self.model, contents=prompt, config=config
                )
                text = response.text
            except Exception as exc:
                raise CoachError("Gemini request failed") from exc
            try:
                return schema.model_validate_json(_unfence(text or ""))
            except ValidationError as exc:
                logger.warning(
                    "Gemini returned invalid %s (attempt %d/%d): %s",
                    schema.__name__,
                    attempt,
                    ATTEMPTS,
                    exc,
                )
        raise CoachError("Gemini returned invalid output twice")


def _unfence(text):
    match = FENCE.match(text)
    return match.group(1) if match else text
