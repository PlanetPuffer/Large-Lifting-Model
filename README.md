# Large Lifting Model

Personalised workout generation with Google Gemini, Django and React.

![Home page](documents/Homepage.png)

## What it does

Users sign in with Google, record their profile (experience, goals, injuries) and request a workout for a given length, difficulty, target area and available equipment. The backend builds a prompt from that request plus the user's last three workouts, sends it to Gemini, and returns a structured list of exercises. Workouts can be adjusted with follow-up changes, are saved to the user's history, and the app can also recommend what to do today based on past sessions.

## Tech stack

- Frontend: React 18, TypeScript, Vite, Tailwind CSS and TanStack Query, served by nginx
- Backend: Python 3.12, Django 5.2, Django REST Framework, JWT auth with Google ID-token sign-in
- Database: PostgreSQL
- LLM: Google Gemini

## API

| Endpoint | Purpose |
|---|---|
| `GET /api/health/` | Liveness check |
| `GET /api/config/` | Public app configuration |
| `POST /api/auth/google/` | Sign in with a Google ID token, returns JWT tokens |
| `POST /api/auth/refresh/` | Rotate the refresh token |
| `POST /api/auth/logout/` | Blacklist a refresh token |
| `POST /api/auth/guest/` | Sign in as a seeded guest (demo mode only) |
| `GET/PATCH/DELETE /api/me/` | Read, update or delete the profile |
| `GET/POST /api/workouts/` | List workouts, or generate a new one |
| `GET/PATCH/DELETE /api/workouts/{id}/` | Read, rate, complete or delete a workout |
| `POST /api/workouts/{id}/adjust/` | Revise a workout with a change request |
| `GET /api/recommendation/` | Today's suggested workout |

Request and response shapes are in [docs/api.md](docs/api.md).

## Running the backend

Requires Docker.

```bash
cp .env.example .env
docker compose up --build db api
curl localhost:8000/api/health/
```

`.env.example` runs as-is in demo mode, so no keys are needed. Demo mode signs tokens with a fixed development key, so it is for local use only. Without a `GEMINI_API_KEY` a built-in demo coach writes the workouts, and `POST /api/auth/guest/` signs you in with a seeded account. Outside demo mode set `DJANGO_SECRET_KEY`, `GOOGLE_CLIENT_ID` and `GEMINI_API_KEY` in `.env`.

To run the tests, start the database and use a local virtualenv:

```bash
docker compose up -d db
cd backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
DJANGO_SECRET_KEY=test DATABASE_URL=postgres://largelifting:largelifting@localhost:5432/largelifting pytest
```

## Running the app

```bash
cp .env.example .env
docker compose up --build
```

Open http://localhost:8080 (set `APP_PORT` to change the port) and choose "Try the demo". nginx serves the web app and proxies `/api/` to the backend.

The app listens on localhost only, because demo mode signs tokens with a key that is public in this repository. To expose it on your network on purpose, set a real `DJANGO_SECRET_KEY`, change the `web` port in `docker-compose.yml` to `"${APP_PORT:-8080}:80"`, and add the host name or IP to `DJANGO_ALLOWED_HOSTS`.

Demo sign-in is limited to 10 per hour per client IP. Behind Docker Desktop every local visitor reaches the API from the same IP, so they share that limit.

For frontend development, keep the backend running and start Vite, which proxies `/api/` to `http://127.0.0.1:8000`:

```bash
cd frontend
npm ci
npm run dev
npm test -- --run
```

## Project structure

```
backend/
  config/            Django settings and URLs
  accounts/          sign-in, tokens, profiles and the demo guest
  workouts/          workouts, recommendations and the Gemini and demo coaches
documents/           proposal, requirements, design, test documents and diagrams
frontend/            React web app (Vite) and its nginx config
```

## Context

Group project for the ENSF 607/608 software engineering courses (Group 1). The proposal, requirements and design documents are in `documents/`.
