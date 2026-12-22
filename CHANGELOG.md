# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Fixed

- New pages open at the top instead of keeping the previous page's scroll position, and Back and Forward return to where you were.

## [1.1.0] - 2026-12-15

A live preview anyone can open in the browser, and a more careful demo coach.

### Added

- A [live preview](https://planetpuffer.github.io/Large-Lifting-Model/) on GitHub Pages: the web app on Alex's sample data, with a backend that runs in the browser and resets when the tab closes. `npm run build:pages` builds it, and `python manage.py export_preview` regenerates its fixtures from the demo seed and the demo coach.

### Fixed

- The demo coach gives the same workout for the same request in every process. Before, the order of some choices depended on Python's per-process hash seed, so a restart could change the result.
- Demo coach rewrites that name equipment, such as "no barbell" or "skip the machines", now swap out every move that uses it, not only moves with the word in their name, and never pick it as a replacement.
- Demo coach recognises back discomfort in natural wording ("my lower back is tight", "stiff back", "tweaked my back", "back tightness") and swaps out the moves that load the back.
- "My knee is sore" no longer swaps in another knee-loading move. Lunges, squats, jumps, the leg press, wall sits and sled pushes now carry the knee flag, and replacements never carry a flag the request raised or cross into another part of the body. When no safe swap exists the move is removed, or kept with a note if the section would get too short.
- A rewrite the demo coach cannot match now says so instead of silently swapping two exercises.

## [1.0.0] - 2026-12-15

A full rebuild of the ENSF 607/608 course project as an app you can run with one command.

### Added

- AI workout coach. `POST /api/workouts/` builds a workout and `POST /api/workouts/{id}/adjust/` appends a revised version. Workouts can be listed, rated, completed, switched between versions and deleted.
- Each workout version records `based_on`, the version it was rewritten from. Adjusting gives the coach only the selected version's lineage, so going back and rewriting again ignores the abandoned branch.
- `GeminiCoach`, which uses Google Gemini structured output and validates the reply strictly with one retry. A coach failure returns `502` with a readable message and stores nothing.
- Keyless demo mode: a deterministic `DemoCoach` and `POST /api/auth/guest/`, which signs in a seeded guest account. Guest sign-in is rate limited per IP (`GUEST_THROTTLE_RATE`, default `10/hour`), and the `prune_guests` management command deletes guest accounts older than 24 hours.
- `GET /api/recommendation/` suggests today's workout from recent history, cached per UTC day, with a starter suggestion for users who have no workouts yet.
- New web app in `frontend/`:
  - Sign-in with the demo account or Google, a short onboarding flow, an editable profile with sign-out and account deletion, and a light and dark theme. Expired sessions refresh silently.
  - Today screen with the day's recommended workout, a one-tap "Build this workout", this week's progress and streak, and recent workouts.
  - Build screen for choosing type, difficulty, length, equipment and focus, with optional exercises to include or skip and notes for the coach. A coach failure keeps the form and offers a retry.
  - Workout page with exercises by section, rewrites from free text or quick chips, a side-by-side comparison of the new and previous versions (tabs on phones), a version picker, logging with rating, time taken and notes, and delete.
  - History screen with workouts and minutes per week and the type split over the last eight weeks, plus a timeline filterable by type and status.
- `web` service in Docker Compose that serves the app with nginx on `127.0.0.1:APP_PORT` (default 8080) and proxies `/api/` to the backend. The host ports are configurable with `APP_PORT`, `API_PORT` and `DB_PORT`.
- Playwright end-to-end tests in `e2e/`, run in CI against the Docker Compose stack: the full guest journey, and a check that one guest cannot read, change or adjust another guest's workout.
- README rewritten with screenshots, `docs/architecture.md`, and an API reference in `docs/api.md`.

### Changed

- Backend upgraded to Python 3.12 and Django 5.2 LTS, with psycopg 3, and now runs in Docker Compose with PostgreSQL 17.
- Backend configuration comes from environment variables (see `.env.example`) instead of an ini file.
- Sign-in verifies a Google ID token (`POST /api/auth/google/`) instead of the OAuth code exchange.
- API routes moved to `/api/` (`/api/me/`, `/api/auth/refresh/`, `/api/auth/logout/`, `/api/config/`, `/api/health/`).
- Profile fields renamed and consolidated into one `Profile` model with contract enums. `PATCH /api/me/` accepts blank first and last names.
- `GEMINI_MODEL` defaults to `gemini-3.8-flash`.

### Removed

- django-allauth, dj-rest-auth, django-sslserver and django-extensions.
- The ini config file and its template.
- The old `workout` app, replaced by the new workouts API.
- The compiled frontend bundle, replaced by the new web app source.

[Unreleased]: https://github.com/PlanetPuffer/Large-Lifting-Model/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/PlanetPuffer/Large-Lifting-Model/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/PlanetPuffer/Large-Lifting-Model/releases/tag/v1.0.0
