# Large Lifting Model

**[Live preview](https://planetpuffer.github.io/Large-Lifting-Model/)**: try the app on sample data. It runs in your browser, with no server.

[![CI](https://github.com/PlanetPuffer/Large-Lifting-Model/actions/workflows/ci.yml/badge.svg)](https://github.com/PlanetPuffer/Large-Lifting-Model/actions/workflows/ci.yml)

An AI coach that writes your next workout, then rewrites it when your knee says no.

![Today screen showing a recommended workout, this week's progress and recent sessions](docs/screenshots/today.png)

## Features

- **Workouts built around you.** Choose type, difficulty, length, equipment and focus, and add exercises to include or skip. The coach writes the session from warm-up to cool-down, using your profile, your injuries and your last three workouts.
- **Rewrites with a diff.** Ask for a change in your own words ("no jumping", "my shoulder hurts") or tap a quick chip. The new version opens next to the one it came from, with what was added, removed and changed. Keep it, or go back.
- **A pick for today.** The Today screen suggests what to train from your recent sessions and ratings, and fills in the Build form with one tap. New users get a simple starter session.
- **Logging and history.** Record a rating, the time it took and notes. History charts workouts and minutes per week and the split by type, with a timeline you can filter.
- **Runs without keys.** A built-in demo coach and a seeded guest account let you try everything offline. Add a Gemini key and Google sign-in when you want the real thing.
- **Light and dark themes**, and a layout that works on a phone.

## Screenshots

| | |
|---|---|
| ![Sign-in page](docs/screenshots/sign-in.png) | ![Build screen with a HIIT session filled in](docs/screenshots/build.png) |
| ![Comparing a workout with its "No jumping" rewrite](docs/screenshots/compare.png) | ![Log workout dialog](docs/screenshots/log.png) |
| ![History with weekly charts and a timeline](docs/screenshots/history.png) | ![Today screen in the light theme](docs/screenshots/today-light.png) |

<img src="docs/screenshots/today-mobile.png" alt="Today screen on a phone" width="260">

## Run it

You need Docker.

```bash
cp .env.example .env
docker compose up --build
```

Open http://localhost:8080 and click **Try the demo**. That signs you in as Alex, a sample athlete with a month of training logged, and the demo coach writes the workouts. No keys or accounts are needed.

If port 5432, 8000 or 8080 is already taken, set `DB_PORT`, `API_PORT` or `APP_PORT` in `.env`.

### Use real Gemini and Google sign-in

Set these in `.env`, then restart:

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Turns on the Gemini coach. Without it the demo coach is used. |
| `GEMINI_MODEL` | Gemini model name. Defaults to `gemini-3.8-flash`. |
| `GOOGLE_CLIENT_ID` | OAuth web client ID. Turns on Google sign-in. Add `http://localhost:8080` as an authorised JavaScript origin in Google Cloud. |
| `DEMO_MODE` | Set to `false` to switch off the demo account and the fixed development key. |
| `DJANGO_SECRET_KEY` | Required when `DEMO_MODE` is not `true`. Use a long random value. |
| `DJANGO_ALLOWED_HOSTS` | Host names the API answers to. Defaults to `localhost,127.0.0.1`. |
| `GUEST_THROTTLE_RATE` | Demo sign-ins allowed per client IP. Defaults to `10/hour`. |

`.env.example` lists every setting.

### Security note

Demo mode signs tokens with a fixed development key that is public in this repository. For that reason the web app, API and database ports are published on `127.0.0.1` only. Do not expose a demo-mode instance to a network. To host it, turn demo mode off, set `DJANGO_SECRET_KEY`, and change the `web` port mapping on purpose.

## How the coach works

The API talks to a `Coach` interface with three operations: generate a workout, adjust one, and recommend today's session.

- **Gemini, with structured output.** `GeminiCoach` asks Gemini for JSON that matches a pydantic schema (`response_schema`), using a prompt built from the requesting user's own profile, their request and their recent workouts.
- **Strict validation, one retry, then 502.** The reply is validated against the schema. If it is malformed or breaks a limit, the coach asks once more. A second bad reply, or a network or API error, becomes a `502` with a readable message. Nothing is stored for a failed request.
- **Adjusting follows the lineage.** Every version of a workout records `based_on`, the version it was rewritten from. When you adjust, the coach is shown only the chain of versions that led to the one you have selected. If you go back to an earlier version and rewrite again, the branch you abandoned is ignored.
- **A deterministic demo coach.** Without a Gemini key, `DemoCoach` builds workouts from a curated exercise table. The same request always gives the same workout. It honours injuries and include and skip lists, and understands change requests such as "no jumping", "shorter" and "harder".

## Architecture

A React app served by nginx, which also proxies `/api/` to a Django REST API, backed by PostgreSQL, all started by Docker Compose. Auth is JWT (rotating, blacklisted refresh tokens) with Google ID-token sign-in and a demo guest sign-in. Workouts store their versions in a JSON column. See [docs/architecture.md](docs/architecture.md) for the components, request flow, data model and deployment notes, and [docs/api.md](docs/api.md) for the API reference.

## Development

Start the database and the API:

```bash
docker compose up -d db
cd backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
export DEMO_MODE=true DATABASE_URL=postgres://largelifting:largelifting@localhost:5432/largelifting
python manage.py migrate
python manage.py runserver 8000
```

In another terminal, start the web app. Vite proxies `/api/` to `http://127.0.0.1:8000`.

```bash
cd frontend
npm ci
npm run dev
```

Tests and checks:

```bash
# API (needs the db container above)
cd backend
DJANGO_SECRET_KEY=test DATABASE_URL=postgres://largelifting:largelifting@localhost:5432/largelifting pytest
ruff check . && ruff format --check .

# Web
cd frontend
npm run lint && npm run typecheck && npm test -- --run

# End to end: the full stack in Docker, driven by Playwright
echo "GUEST_THROTTLE_RATE=1000/hour" >> .env
docker compose up --build -d --wait
cd e2e
npm ci && npx playwright install chromium
npm test
```

The end-to-end suite signs in several guests per run, so it needs the higher `GUEST_THROTTLE_RATE` above. It reads the app address from `E2E_BASE_URL` (default `http://localhost:8080`). To regenerate the README screenshots against a running stack, run `npm run screenshots` in `e2e/`.

## Origin

Large Lifting Model began as the ENSF 607/608 Group 1 course project at the University of Calgary. This version is a full rebuild: a modernised Django API, a new React app, the demo mode and the tests. The original proposal, requirements, design and test documents are kept as they were in [documents/](documents/).
