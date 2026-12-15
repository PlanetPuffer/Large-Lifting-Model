# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- AI workout coach: `POST /api/workouts/` builds a workout and `POST /api/workouts/{id}/adjust/` appends a revised version. Workouts can be listed, rated, completed, switched between versions and deleted.
- Each workout version records `based_on`, the version it was rewritten from. Adjusting gives the coach only the selected version's lineage, so going back and rewriting again ignores the abandoned branch.
- `GET /api/recommendation/` suggests today's workout from recent history, cached per UTC day, with a starter suggestion for users who have no workouts yet.
- `GeminiCoach` using Google Gemini structured output, validated strictly with one retry. Coach failures return `502` with a readable message and store nothing.
- Keyless demo mode: a deterministic `DemoCoach` and `POST /api/auth/guest/`, which signs in a seeded guest account.
- Guest sign-in is rate limited to 10 requests per hour per IP.
- `prune_guests` management command to delete guest accounts older than 24 hours.
- API reference in `docs/api.md`.
- New web app in `frontend/`: sign-in with the demo account or Google, a short onboarding flow, an editable profile with sign-out and account deletion, and a light and dark theme. Expired sessions refresh silently.
- `web` service in Docker Compose that serves the app with nginx on `127.0.0.1:APP_PORT` (default 8080) and proxies `/api/` to the backend.
- Today screen with the day's recommended workout, a one-tap "Build this workout" that fills in the Build form, this week's progress and streak, and recent workouts.
- Build screen for choosing type, difficulty, length, equipment and focus, with optional exercises to include or skip and notes for the coach. A coach failure keeps the form and offers a retry.
- Workout page with exercises by section, rewrites from free text or quick chips, a side-by-side comparison of the new and previous versions (tabs on phones), a version picker, logging with rating, time taken and notes, and delete.
- History screen with workouts and minutes per week and the type split over the last eight weeks, plus a timeline filterable by type and status.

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
- The compiled frontend bundle, replaced by the new web app source.
