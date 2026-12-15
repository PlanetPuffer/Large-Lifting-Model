# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- AI workout coach: `POST /api/workouts/` builds a workout and `POST /api/workouts/{id}/adjust/` appends a revised version. Workouts can be listed, rated, completed, switched between versions and deleted.
- `GET /api/recommendation/` suggests today's workout from recent history, cached per UTC day, with a starter suggestion for users who have no workouts yet.
- `GeminiCoach` using Google Gemini structured output, validated strictly with one retry. Coach failures return `502` with a readable message and store nothing.
- Keyless demo mode: a deterministic `DemoCoach` and `POST /api/auth/guest/`, which signs in a seeded guest account.
- Guest sign-in is rate limited to 10 requests per hour per IP.
- `prune_guests` management command to delete guest accounts older than 24 hours.
- API reference in `docs/api.md`.

### Changed

- Backend upgraded to Python 3.12 and Django 5.2 LTS, with psycopg 3.
- Backend configuration comes from environment variables (see `.env.example`) instead of an ini file.
- Sign-in verifies a Google ID token (`POST /api/auth/google/`) instead of the OAuth code exchange.
- API routes moved to `/api/` (`/api/me/`, `/api/auth/refresh/`, `/api/auth/logout/`, `/api/config/`, `/api/health/`).
- Profile fields renamed and consolidated into one `Profile` model with contract enums.
- `PATCH /api/me/` accepts blank first and last names.
- Backend now runs in Docker Compose with PostgreSQL 17.
- `GEMINI_MODEL` defaults to `gemini-3.8-flash`.

### Removed

- django-allauth, dj-rest-auth, django-sslserver and django-extensions.
- The ini config file and its template.
- The old `workout` app, replaced by the new workouts API.
