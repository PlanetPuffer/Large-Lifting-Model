# Architecture

Large Lifting Model is two apps in one repository, plus a database, run together by Docker Compose.

```mermaid
flowchart LR
    Browser["Browser<br/>React SPA"] -->|"/ and /assets"| Nginx
    Browser -->|"/api/*"| Nginx
    subgraph Compose["Docker Compose"]
        Nginx["web<br/>nginx"] -->|proxy /api/| API["api<br/>Django + DRF, gunicorn"]
        API --> DB[("db<br/>PostgreSQL 17")]
    end
    API -->|"GEMINI_API_KEY set"| Gemini["Google Gemini<br/>structured output"]
    API -.->|"no key"| Demo["DemoCoach<br/>in process, deterministic"]
    Browser -.->|"ID token"| Google["Google Identity Services"]
    API -->|"verify ID token"| Google
```

## Components

| Component | What it does | Where |
|---|---|---|
| `web` | Builds the React app and serves it with nginx. Unknown paths fall back to `index.html` for client-side routing, and `/api/` is proxied to the API, so the browser sees one origin. | `frontend/`, `frontend/nginx.conf` |
| `api` | Django 5.2 and Django REST Framework, run by gunicorn. Owns auth, profiles, workouts and recommendations, and calls the coach. Migrations run on start. | `backend/` |
| `db` | PostgreSQL 17 with a named volume. | `docker-compose.yml` |

Inside `backend/` there are two Django apps:

- `accounts` has sign-in (Google and guest), token issue and refresh, the `Profile` model and the demo guest seeder.
- `workouts` has the `Workout` and `DailyRecommendation` models, the service layer, and the `coach` package.

The frontend is organised by feature (`features/today`, `build`, `workout`, `history`, `profile`, `onboarding`, `auth`). TanStack Query holds server state, and `lib/api.ts` is the only code that talks to the API and the only code that refreshes tokens.

## Request flow

### Generate a workout

```mermaid
sequenceDiagram
    participant B as Browser
    participant N as nginx
    participant A as API
    participant C as Coach
    participant D as Postgres
    B->>N: POST /api/workouts/ (WorkoutRequest)
    N->>A: proxy
    A->>A: validate the request (400 with field errors)
    A->>D: load the user's profile and last three workouts
    A->>C: generate(profile, request, recent)
    C-->>A: VersionDraft, validated
    A->>D: insert Workout with versions = [version 0]
    A-->>B: 201 Workout
```

The profile and the recent workouts always come from the requesting user. If the coach raises `CoachError`, the view returns `502` and nothing is written.

### Adjust a workout

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    participant C as Coach
    participant D as Postgres
    B->>A: POST /api/workouts/{id}/adjust/ {change_request}
    A->>D: fetch the workout owned by the user (404 otherwise)
    A->>A: based_on = selected_version; history = lineage(versions, based_on)
    A->>C: adjust(profile, request, history, change_request)
    C-->>A: VersionDraft, validated
    A->>D: lock the row, append the version, select it
    A-->>B: 201 Workout
```

The coach sees only the chain of versions that led to the selected one. Rewriting from an earlier version therefore ignores the branch that was abandoned. The web app opens the new version in the compare view next to the version it was based on.

## Data model

```mermaid
erDiagram
    User ||--|| Profile : has
    User ||--o{ Workout : owns
    User ||--o{ DailyRecommendation : has
    Workout {
        json request
        json versions
        int selected_version
        datetime completed_at
        int rating
        text comments
        int actual_minutes
    }
    DailyRecommendation {
        date date
        json payload
    }
```

- **Profile** is one row per user: date of birth, gender, height, weight, experience, favourite workout type, goal, injuries and notes, plus an `is_guest` flag set by the demo seeder. `onboarded` is derived: experience and favourite type are both set. The profile is created on first use.
- **Workout** stores the original `request` and a JSON list of `versions`. Each version has `index`, `title`, `summary`, `exercises`, `change_request`, `based_on` and `created`. Version 0 has `based_on: null`. Every rewrite appends a version whose `based_on` is the index that was selected when it was requested, and becomes the selected version. `selected_version` points at the one shown. Rating, notes, minutes and `completed_at` belong to the workout, not to a version. Versions live in a JSON column because they are only ever read and written with their workout.
- **DailyRecommendation** caches one coach recommendation per user per UTC day, enforced by a unique constraint on `(user, date)`. A user with no workouts never reaches it: they get a computed `starter` recommendation without a coach call.

Everything cascades from the user, so deleting an account removes its data.

## Authentication

- **Tokens.** The API issues a JWT pair (SimpleJWT): an access token valid for 30 minutes and a refresh token valid for 7 days. Refresh tokens rotate, and each one is blacklisted when used, so a refresh token works once. Logout blacklists the refresh token it is given, and only if it belongs to the caller.
- **Google.** The browser gets an ID token from Google Identity Services and posts it to `/api/auth/google/`. The API verifies the signature, expiry and audience (`GOOGLE_CLIENT_ID`) with `google-auth`, requires a verified email, and finds or creates the user by email.
- **Guest.** When `DEMO_MODE=true`, `/api/auth/guest/` creates a throwaway user and seeds it (see below). The endpoint is a 404 otherwise, and it is rate limited per client IP by `GUEST_THROTTLE_RATE`. nginx overwrites `X-Forwarded-For` with the real peer address, so a client cannot pick its own throttle key.
- **In the browser.** The web client sends the access token as a bearer token. On a `401` it refreshes once, shares that single refresh between concurrent requests and retries. If the refresh fails, it clears the session and returns to the sign-in page.
- **Ownership.** Workouts are always looked up with the requesting user. Another user's workout is a `404`, never a `403`, so the API does not reveal which ids exist.

## The coach

`workouts/coach/base.py` defines a `Coach` protocol with three methods: `generate`, `adjust` and `recommend`. Each returns a validated pydantic object (`VersionDraft` or `RecommendationDraft`). `get_coach()` picks the implementation once per process: `GeminiCoach` if `GEMINI_API_KEY` is set, otherwise `DemoCoach`.

- **GeminiCoach** builds a prompt from the user's own profile, the request and recent history, then asks Gemini for JSON that matches the pydantic schema (`response_schema`). The reply is stripped of any code fence and validated. If it fails validation it is asked once more. A network or API error, or a second invalid reply, raises `CoachError`. User-supplied text is wrapped in `<client>` tags and the system prompt tells the model to treat it as data.
- **DemoCoach** needs no network. It builds a workout from a curated exercise table, seeded from the request so the same request gives the same workout. It reads injuries, the include and exclude lists and the text of a change request ("no jumping", "shorter", "harder") to drop or swap movements. The same class seeds the guest account's history.

Views turn `CoachError` into `502 {"detail": ...}` and log the cause.

## Demo mode

Demo mode lets the whole app run without keys. `DEMO_MODE=true` does three things: it lets the API start without `DJANGO_SECRET_KEY` (it signs tokens with a fixed development key and logs a warning), it enables `/api/auth/guest/`, and it makes the web app offer "Try the demo". A guest is "Alex Rivera", an onboarded intermediate lifter with a shoulder injury, 13 completed workouts over about a month (one of them adjusted with "no jumping"), and a personal recommendation. `prune_guests` deletes guest accounts older than 24 hours.

## Live preview

The GitHub Pages build (`npm run build:pages`, Vite mode `pages`) runs the web app with no server. `lib/api.ts` sends requests through one transport: in that mode it loads `src/preview/transport.ts`, which answers them from a backend running in the browser. `lib/runtime.ts` makes that choice once, from the build mode. The API client, the banner (which only that build renders) and the session and theme stores read it: in the preview the session and theme go to `sessionStorage` instead of `localStorage`. `public/theme.js` runs before any module, so the pages build marks `<html>` with `data-storage="session"` for it. No other component, hook or route checks the mode. The banner publishes its height as the CSS variable `--banner-h`, and three layout offsets read it: the sidebar's top and the sticky asides on the Build and Workout pages. It falls back to `0px`, so they don't move in other builds. The normal build never imports the preview code, and CI checks that `dist/` contains none of it.

- `preview/backend.ts` implements the same endpoints, status codes, validation messages and token rotation as the API, on state kept in memory and copied to `sessionStorage`. Closing the tab, or Reset in the banner, starts over. Replies wait 300 to 800 ms, and builds and rewrites about 1.5 s.
- `preview/fixtures/` is generated by `python manage.py export_preview`, which runs the real guest seeder and serialisers at a fixed date inside a rolled-back transaction. `guest.json` holds Alex's profile, 13 workouts and recommendation. The preview shifts the dates so the latest workout was yesterday.
- `coach.json` holds `DemoCoach` output, computed ahead of time. The preview does not run the coach. Builds snap to a grid of type, difficulty, equipment, a focus preset and 13 lengths, and ignore the include, skip and notes fields. Today's pick and the starter request have exact entries. Rewrites cover the five quick changes, from every grid workout and, two deep, from every seeded and recommended workout. Any other request, or a version past those, gets a 400 that explains the limit. The coach ignores profile edits made in the preview.
- A pytest test regenerates the fixtures and fails if they differ from the committed copy. A Playwright suite (`npm run test:preview` in `e2e/`) drives the built site, served as Pages serves it, with `404.html` as the fallback for deep links.

## Deployment notes

- Compose publishes `web` on `127.0.0.1:${APP_PORT:-8080}`, the API on `127.0.0.1:${API_PORT:-8000}` and Postgres on `127.0.0.1:${DB_PORT:-5432}`. Nothing is exposed to the network by default. That matters because the demo signing key is public in this repository.
- To host it for real, set `DEMO_MODE=false`, a long random `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, `GOOGLE_CLIENT_ID` and `GEMINI_API_KEY`, and change the `web` port mapping to listen on the host you want. Put TLS in front, for example a reverse proxy or a load balancer. The container does not terminate TLS.
- `api` runs three gunicorn workers and applies migrations when it starts. The guest throttle counts requests in the Django cache, which is per process, so with several workers the effective limit is looser than the configured rate.
- The nginx config sets a Content-Security-Policy that allows Google Identity Services, hashed build assets are cached for a year, and `index.html` is always revalidated.
- CI runs four jobs: `api` (ruff, and pytest against Postgres, which includes the preview fixture check), `web` (eslint, typecheck, Vitest, a production build and the Pages build), `e2e` (the Compose stack in demo mode, driven by Playwright) and `preview` (the Pages build, driven by Playwright). The `Pages` workflow deploys the preview from `main`.
