# Large Lifting Model

Personalised workout generation with Google Gemini, Django and React.

![Home page](documents/Homepage.png)

## What it does

Users sign in with Google, record their profile (experience, goals, injuries) and request a workout for a given length, difficulty, target area and available equipment. The backend builds a prompt from that request plus the user's last three workouts, sends it to Gemini, and returns a structured list of exercises. Workouts can be adjusted with follow-up changes, are saved to the user's history, and the app can also recommend what to do today based on past sessions.

## Tech stack

- Frontend: React (the repository contains the built static bundle in `frontend/`)
- Backend: Django 4.2, Django REST Framework, JWT auth with Google sign-in (django-allauth, dj-rest-auth)
- Database: PostgreSQL
- LLM: Google Gemini (`google-generativeai`)

## API

| Endpoint | Purpose |
|---|---|
| `POST /api/users/auth/google/` | Google login, returns JWT tokens |
| `POST /api/users/auth/token/refresh/` | Refresh a token |
| `POST /api/users/auth/logout/` | Log out |
| `/api/users/profile/` | Read, update or delete the profile |
| `POST /api/workout/` | Generate a workout |
| `GET /api/workout/list/` | Workout history |
| `/api/workout/<id>/` | Read, update, adjust or delete one workout |
| `/api/workout/recommendation/` | Daily workout recommendation |

## Running the backend

Requires Python 3.9+ and a local PostgreSQL server.

1. Create the database and user described in [backend/README.md](backend/README.md).
2. Create the real config file from the template. It is gitignored, so your keys stay out of the repository:
   ```bash
   cd backend
   cp config/config.example.ini config/config.ini
   ```
   Fill in `SECRET_KEY`, the database credentials, the Google OAuth `CLIENT_ID` / `CLIENT_SECRET`, and the Gemini `API_KEY` in `config.ini`.
3. Install dependencies and start the server from `backend/llm-backend`, since the settings read `../config/config.ini` relative to that folder:
   ```bash
   python -m venv .venv && source .venv/bin/activate
   pip install -r ../requirements.txt
   cd llm-backend
   python manage.py migrate
   python manage.py runserver
   ```

Run the tests with `python manage.py test` from the same folder.

## Frontend

`frontend/` holds the compiled site (`index.html` plus hashed assets under `assets/`) as it was deployed. The React source is not part of this repository, so there is no build step here.

## Project structure

```
backend/
  config/            config.example.ini template
  llm-backend/       Django project: backend, users, workout apps
  requirements.txt
documents/           proposal, requirements, design, test documents and diagrams
frontend/            compiled web app
```

## Context

Group project for the ENSF 607/608 software engineering courses (Group 1). The proposal, requirements and design documents are in `documents/`.
