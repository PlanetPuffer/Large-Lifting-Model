# API reference

All endpoints live under `/api`, speak JSON and need `Authorization: Bearer <access>` unless marked public. Errors are `{"detail": "<message>"}`; validation errors (400) use the Django REST framework field shape, for example `{"length_minutes": ["Ensure this value is greater than or equal to 10."]}`.

Another user's workout is always a `404`, never a `403`.

## Types

```
User           {id, email, first_name, last_name, is_guest}
TokenPair      {access, refresh, user: User}
WorkoutType    "strength" | "hypertrophy" | "cardio" | "hiit" | "circuit" | "mobility" | "yoga"
Difficulty     "easy" | "medium" | "hard"
Equipment      "full_gym" | "dumbbells" | "bodyweight" | "home_basic"
Exercise       {name, section: "warmup" | "main" | "cooldown", sets: number | null,
                reps: string | null, duration_seconds: number | null,
                rest_seconds: number | null, cue}
Version        {index, title, summary, exercises: Exercise[], change_request: string | null,
                based_on: number | null, created}
WorkoutRequest {length_minutes: 10..120, difficulty, workout_type, target_area (may be ""),
                equipment, include, exclude, notes}
Workout        {id, created, request: WorkoutRequest, versions: Version[], selected_version,
                completed_at: string | null, rating: 1..5 | null, comments,
                actual_minutes: number | null}
WorkoutSummary {id, created, title, workout_type, difficulty, length_minutes,
                completed_at, rating, actual_minutes}
Recommendation {date: "YYYY-MM-DD", kind: "starter" | "personal", headline, reason,
                request: WorkoutRequest}
```

`target_area`, `include`, `exclude` and `notes` are optional on input and default to `""`. `WorkoutSummary.title` is the title of the selected version. `Version.based_on` is the index of the version a rewrite was made from (the one selected when it was requested); it is `null` for the original and for rewrites stored before parents were recorded.

## Endpoints

| Method | Path | Auth | Body and response |
|---|---|---|---|
| GET | `/api/health/` | public | `{"status": "ok"}` |
| GET | `/api/config/` | public | `{demo_mode, google_client_id}` |
| POST | `/api/auth/google/` | public | `{credential}` (Google ID token) returns TokenPair. 400 if Google sign-in is not configured or the token is invalid |
| POST | `/api/auth/guest/` | public | Returns a TokenPair for a new seeded guest. 404 unless `DEMO_MODE=true`. Limited per IP to `GUEST_THROTTLE_RATE` (default `10/hour`; 429 after that) |
| POST | `/api/auth/refresh/` | public | `{refresh}` returns `{access, refresh}`; the old refresh token is blacklisted |
| POST | `/api/auth/logout/` | yes | `{refresh}` returns 204 and blacklists it |
| GET, PATCH, DELETE | `/api/me/` | yes | Profile. DELETE returns 204 and removes the account with its data |
| GET | `/api/workouts/` | yes | WorkoutSummary[], newest first |
| POST | `/api/workouts/` | yes | WorkoutRequest returns 201 with a Workout holding version 0 |
| GET, PATCH, DELETE | `/api/workouts/{id}/` | yes | Workout. DELETE returns 204 |
| POST | `/api/workouts/{id}/adjust/` | yes | `{change_request: 1..500 characters}` returns 201 with the Workout; the new version is appended and selected, and `based_on` the version that was selected. The coach sees only that version's lineage, not other rewrites |
| GET | `/api/recommendation/` | yes | Recommendation |

### PATCH `/api/workouts/{id}/`

Accepts any of these, all optional:

| Field | Meaning |
|---|---|
| `selected_version` | Index into `versions`. 400 if it does not exist |
| `rating` | 1 to 5, or `null` to clear |
| `comments` | Free text |
| `actual_minutes` | 1 to 600, or `null` |
| `completed` | `true` sets `completed_at` to now (kept if already set), `false` clears it |

### Adjusting a workout

The coach revises the currently selected version, so selecting an earlier version and adjusting it branches from that version. The new version is always appended at the end.

### Recommendation

`GET /api/recommendation/` returns the same recommendation all day. The day is the UTC date.

- A user with no workouts always gets `kind: "starter"`: a short, equipment-free suggestion built from their profile. No coach is called and nothing is stored.
- Otherwise the coach looks at the user's last three workouts and the result (`kind: "personal"`) is stored for the day.

### Coach failures

If the coach fails, or returns output that is still invalid after one retry, the workout endpoints return `502` with a readable message, for example `{"detail": "The coach couldn't build a workout right now. Try again."}`. Nothing is stored. The underlying error is logged.

## The coach

The server uses one of two coaches, chosen once at startup:

- `GeminiCoach` when `GEMINI_API_KEY` is set. It calls Google Gemini (`GEMINI_MODEL`) with structured JSON output and validates the reply against the schemas in `backend/workouts/coach/base.py`. One malformed reply is retried; transport errors are not.
- `DemoCoach` otherwise. It composes workouts deterministically from a curated exercise table and understands change requests such as "no jumping", "shorter", "my knee hurts", "harder" and "easier". It needs no network or key.

## Demo mode

With `DEMO_MODE=true`, `POST /api/auth/guest/` creates a throwaway user ("Alex Rivera") with an onboarded profile and about 13 completed workouts spread over the last five weeks, one of them adjusted. Guests are ordinary users flagged `is_guest`.

Guests are not removed automatically. Delete those older than 24 hours with the management command, from cron or by hand:

```bash
docker compose exec api python manage.py prune_guests            # older than 24 hours
docker compose exec api python manage.py prune_guests --hours 1
```
