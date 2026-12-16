import { beforeEach, describe, expect, it } from "vitest";
import type { Profile, Recommendation, TokenPair, Workout, WorkoutRequest, WorkoutSummary } from "@/lib/types";
import { NO_MORE_REWRITES, UNKNOWN_CHANGE, createBackend, emptyState, type GuestSeed } from "./backend";
import { createCoach, type CoachTables } from "./coach";
import tables from "./fixtures/coach.json";
import seed from "./fixtures/guest.json";

const guest = seed as GuestSeed;
const coach = createCoach(tables as unknown as CoachTables);
const NOW = Date.parse("2027-03-10T15:00:00Z");
const DAY = 24 * 60 * 60_000;

let backend: ReturnType<typeof createBackend>;
let tokens: TokenPair;

function call<T = unknown>(
  method: string,
  path: string,
  body?: unknown,
  { token = tokens?.access as string | null, now = NOW } = {},
) {
  return backend.handle({ method, path, body, token, now }) as Promise<{ status: number; body: T }>;
}

async function signIn(now = NOW) {
  const { body } = await call<TokenPair>("POST", "/auth/guest/", undefined, { token: null, now });
  return body;
}

const REQUEST: WorkoutRequest = {
  length_minutes: 30,
  difficulty: "medium",
  workout_type: "hiit",
  target_area: "",
  equipment: "bodyweight",
  include: "",
  exclude: "",
  notes: "",
};

beforeEach(async () => {
  backend = createBackend(guest, async () => coach, emptyState());
  tokens = await signIn();
});

describe("sign-in and tokens", () => {
  it("serves the config that hides Google sign-in", async () => {
    expect(await call("GET", "/config/", undefined, { token: null })).toEqual({
      status: 200,
      body: { demo_mode: true, google_client_id: null },
    });
    expect((await call("POST", "/auth/google/", { credential: "x" }, { token: null })).status).toBe(400);
  });

  it("signs in a fresh guest each time", async () => {
    const second = await signIn();
    expect(tokens.user).toMatchObject({ first_name: "Alex", last_name: "Rivera", is_guest: true });
    expect(second.user.id).not.toBe(tokens.user.id);
    const first = await call<WorkoutSummary[]>("GET", "/workouts/");
    const other = await call<WorkoutSummary[]>("GET", "/workouts/", undefined, { token: second.access });
    expect(new Set([...first.body, ...other.body].map((w) => w.id)).size).toBe(26);
  });

  it("rejects missing and unknown tokens with the API's 401s", async () => {
    expect(await call("GET", "/me/", undefined, { token: null })).toEqual({
      status: 401,
      body: { detail: "Authentication credentials were not provided." },
    });
    expect((await call("GET", "/me/", undefined, { token: "nope" })).status).toBe(401);
    expect((await call("GET", "/me/", undefined, { token: tokens.refresh })).status).toBe(401);
  });

  it("expires access tokens and rotates refresh tokens once", async () => {
    const later = NOW + 31 * 60_000;
    expect((await call("GET", "/me/", undefined, { now: later })).status).toBe(401);

    const rotated = await call<{ access: string; refresh: string }>("POST", "/auth/refresh/", { refresh: tokens.refresh }, { now: later });
    expect(rotated.status).toBe(200);
    expect((await call("GET", "/me/", undefined, { token: rotated.body.access, now: later })).status).toBe(200);
    expect(await call("POST", "/auth/refresh/", { refresh: tokens.refresh }, { now: later })).toEqual({
      status: 401,
      body: { detail: "Token is blacklisted", code: "token_not_valid" },
    });
    expect((await call("POST", "/auth/refresh/", {})).body).toEqual({ refresh: ["This field is required."] });
  });

  it("logs out by revoking the refresh token it is given", async () => {
    expect((await call("POST", "/auth/logout/", { refresh: tokens.refresh })).status).toBe(204);
    expect((await call("POST", "/auth/refresh/", { refresh: tokens.refresh })).status).toBe(401);
    expect(await call("POST", "/auth/logout/", { refresh: tokens.refresh })).toEqual({
      status: 400,
      body: { detail: "Invalid refresh token" },
    });
  });

  it("answers unknown paths and methods like the API", async () => {
    expect((await call("GET", "/nope/")).status).toBe(404);
    expect(await call("PUT", "/me/")).toEqual({ status: 405, body: { detail: 'Method "PUT" not allowed.' } });
  });
});

describe("profile", () => {
  it("returns the seeded profile and saves edits", async () => {
    expect((await call<Profile>("GET", "/me/")).body).toMatchObject({ first_name: "Alex", onboarded: true, injuries: "Old left shoulder strain" });
    const saved = await call<Profile>("PATCH", "/me/", { first_name: " Sam ", height_cm: 181 });
    expect(saved.body).toMatchObject({ first_name: "Sam", height_cm: 181, last_name: "Rivera" });
    expect((await call<Profile>("GET", "/me/")).body.first_name).toBe("Sam");
  });

  it("returns field errors in the API's shape", async () => {
    const { status, body } = await call("PATCH", "/me/", { height_cm: 20, date_of_birth: "2999-01-01", gender: "robot" });
    expect(status).toBe(400);
    expect(body).toEqual({
      height_cm: ["Ensure this value is greater than or equal to 50."],
      date_of_birth: ["Date of birth cannot be in the future."],
      gender: ['"robot" is not a valid choice.'],
    });
  });

  it("accepts only real dates up to today", async () => {
    const error = (date_of_birth: string, now = NOW) => call("PATCH", "/me/", { date_of_birth }, { now }).then((r) => r.body);
    expect(await error("2026-02-31")).toEqual({ date_of_birth: ["Date has wrong format. Use one of these formats instead: YYYY-MM-DD."] });
    expect(await error("2027-03-11")).toEqual({ date_of_birth: ["Date of birth cannot be in the future."] });
    tokens = await signIn(NOW + DAY);
    expect(await error("2027-03-11", NOW + DAY)).toMatchObject({ date_of_birth: "2027-03-11" });
  });

  it("deletes the account, after which its tokens stop working", async () => {
    expect((await call("DELETE", "/me/")).status).toBe(204);
    expect(await call("GET", "/me/")).toEqual({ status: 401, body: { detail: "User not found", code: "user_not_found" } });
    expect((await call("POST", "/auth/refresh/", { refresh: tokens.refresh })).status).toBe(401);
  });
});

describe("seeded history", () => {
  it("lists the 13 seeded workouts newest first, shifted so the latest was yesterday", async () => {
    const { body } = await call<WorkoutSummary[]>("GET", "/workouts/");
    expect(body).toHaveLength(13);
    const created = body.map((w) => Date.parse(w.created));
    expect(created).toEqual([...created].sort((a, b) => b - a));
    expect(NOW - created[0]).toBe(DAY + 3 * 60 * 60_000);
    expect(body.every((w) => w.completed_at !== null && w.rating !== null)).toBe(true);
  });

  it("keeps the adjusted workout's lineage", async () => {
    const { body } = await call<WorkoutSummary[]>("GET", "/workouts/");
    const workouts = await Promise.all(body.map((w) => call<Workout>("GET", `/workouts/${w.id}/`)));
    const adjusted = workouts.map((r) => r.body).filter((w) => w.versions.length > 1);
    expect(adjusted).toHaveLength(1);
    expect(adjusted[0].selected_version).toBe(1);
    expect(adjusted[0].versions.map((v) => [v.index, v.based_on, v.change_request])).toEqual([
      [0, null, null],
      [1, 0, "no jumping"],
    ]);
  });

  it("gives a personal recommendation for today, and the starter once history is empty", async () => {
    const personal = await call<Recommendation>("GET", "/recommendation/");
    expect(personal.body).toEqual({ ...guest.recommendation, date: "2027-03-10" });

    const { body } = await call<WorkoutSummary[]>("GET", "/workouts/");
    for (const w of body) await call("DELETE", `/workouts/${w.id}/`);
    expect((await call<Recommendation>("GET", "/recommendation/")).body).toMatchObject({ kind: "starter", date: "2027-03-10" });
  });
});

describe("workouts", () => {
  it("builds today's recommendation from its own precomputed answer", async () => {
    const created = await call<Workout>("POST", "/workouts/", guest.recommendation.request);
    expect(created.status).toBe(201);
    expect(created.body.versions).toEqual([
      { index: 0, ...coach.generate(guest.recommendation.request), change_request: null, based_on: null, created: new Date(NOW).toISOString() },
    ]);
    expect(created.body.versions[0].title).toBe("Lower-Body Hypertrophy");
    expect(created.body.request).toEqual(guest.recommendation.request);
  });

  it("maps any form request to the nearest precomputed one and lists it first", async () => {
    const created = await call<Workout>("POST", "/workouts/", { ...REQUEST, length_minutes: 55, target_area: " upper BODY " });
    expect(created.body.request).toMatchObject({ length_minutes: 55, target_area: "upper BODY" });
    expect(created.body.versions[0].title).toBe("Upper-Body HIIT");
    expect(created.body.versions[0]).toMatchObject(coach.generate({ ...REQUEST, length_minutes: 50, target_area: "Upper body" }));

    const list = await call<WorkoutSummary[]>("GET", "/workouts/");
    expect(list.body[0]).toMatchObject({ id: created.body.id, title: "Upper-Body HIIT", workout_type: "hiit" });
  });

  it("validates the request like the API", async () => {
    const body: Record<string, unknown> = { ...REQUEST, length_minutes: 5, equipment: "boat" };
    delete body.workout_type;
    const reply = await call("POST", "/workouts/", body);
    const { status } = reply;
    expect(status).toBe(400);
    expect(reply.body).toEqual({
      length_minutes: ["Ensure this value is greater than or equal to 10."],
      workout_type: ["This field is required."],
      equipment: ['"boat" is not a valid choice.'],
    });
  });

  it("is a 404 for unknown and other people's workouts", async () => {
    const mine = await call<Workout>("POST", "/workouts/", REQUEST);
    const other = await signIn();
    expect(await call("GET", `/workouts/${mine.body.id}/`, undefined, { token: other.access })).toEqual({
      status: 404,
      body: { detail: "No Workout matches the given query." },
    });
    expect((await call("GET", "/workouts/9999/")).status).toBe(404);
  });

  it("logs, edits and clears a workout's result", async () => {
    const { body: workout } = await call<Workout>("POST", "/workouts/", REQUEST);
    const logged = await call<Workout>("PATCH", `/workouts/${workout.id}/`, { completed: true, rating: 4, actual_minutes: 31, comments: "Good." }, { now: NOW + 60_000 });
    expect(logged.body).toMatchObject({ rating: 4, actual_minutes: 31, comments: "Good.", completed_at: new Date(NOW + 60_000).toISOString() });

    const again = await call<Workout>("PATCH", `/workouts/${workout.id}/`, { completed: true }, { now: NOW + 120_000 });
    expect(again.body.completed_at).toBe(logged.body.completed_at);
    expect((await call<Workout>("PATCH", `/workouts/${workout.id}/`, { completed: false })).body.completed_at).toBeNull();

    expect((await call("PATCH", `/workouts/${workout.id}/`, { selected_version: 3, rating: 9 })).body).toEqual({
      selected_version: ["No such version."],
      rating: ["Ensure this value is less than or equal to 5."],
    });
  });

  it("deletes a workout", async () => {
    const { body: workout } = await call<Workout>("POST", "/workouts/", REQUEST);
    expect((await call("DELETE", `/workouts/${workout.id}/`)).status).toBe(204);
    expect((await call("GET", `/workouts/${workout.id}/`)).status).toBe(404);
  });
});

describe("rewrites", () => {
  it("appends a quick change based on the selected version, and branches from an earlier one", async () => {
    const { body: workout } = await call<Workout>("POST", "/workouts/", REQUEST);
    const shorter = await call<Workout>("POST", `/workouts/${workout.id}/adjust/`, { change_request: "Shorter" });
    expect(shorter.status).toBe(201);
    expect(shorter.body.selected_version).toBe(1);
    expect(shorter.body.versions[1]).toMatchObject({ index: 1, based_on: 0, change_request: "Shorter", title: workout.versions[0].title });
    expect(shorter.body.versions[1].exercises.length).toBeLessThan(workout.versions[0].exercises.length);

    await call("PATCH", `/workouts/${workout.id}/`, { selected_version: 0 });
    const harder = await call<Workout>("POST", `/workouts/${workout.id}/adjust/`, { change_request: "harder." });
    expect(harder.body.versions.map((v) => [v.index, v.based_on])).toEqual([
      [0, null],
      [1, 0],
      [2, 0],
    ]);
    expect(harder.body.selected_version).toBe(2);
    expect(harder.body.versions[2].change_request).toBe("harder.");
  });

  it("has every quick change for each seeded workout, and a second one on top", async () => {
    const { body } = await call<WorkoutSummary[]>("GET", "/workouts/");
    for (const summary of body) {
      const { selected_version } = (await call<Workout>("GET", `/workouts/${summary.id}/`)).body;
      for (const chip of tables.chips) {
        const first = await call<Workout>("POST", `/workouts/${summary.id}/adjust/`, { change_request: chip });
        expect(first.status, `${summary.title}: ${chip}`).toBe(201);
        const second = await call<Workout>("POST", `/workouts/${summary.id}/adjust/`, { change_request: "Easier" });
        expect(second.status, `${summary.title}: ${chip}, then Easier`).toBe(201);
        await call("PATCH", `/workouts/${summary.id}/`, { selected_version });
      }
    }
  });

  it("explains, without inventing an answer, when a request isn't a quick change", async () => {
    const { body: workout } = await call<Workout>("POST", "/workouts/", REQUEST);
    expect(await call("POST", `/workouts/${workout.id}/adjust/`, { change_request: "No jumping, shorter" })).toEqual({
      status: 400,
      body: { detail: UNKNOWN_CHANGE },
    });
    expect((await call("POST", `/workouts/${workout.id}/adjust/`, { change_request: "  " })).body).toEqual({
      change_request: ["This field may not be blank."],
    });
    expect((await call<Workout>("GET", `/workouts/${workout.id}/`)).body.versions).toHaveLength(1);
  });

  it("says so when a version has no precomputed rewrites", async () => {
    const { body: workout } = await call<Workout>("POST", "/workouts/", { ...REQUEST, workout_type: "strength", equipment: "full_gym" });
    expect((await call("POST", `/workouts/${workout.id}/adjust/`, { change_request: "Harder" })).status).toBe(201);
    expect(await call("POST", `/workouts/${workout.id}/adjust/`, { change_request: "Harder" })).toEqual({
      status: 400,
      body: { detail: NO_MORE_REWRITES },
    });
  });
});
