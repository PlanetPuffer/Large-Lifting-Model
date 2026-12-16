import type { Profile, Recommendation, User, Version, Workout, WorkoutRequest, WorkoutSummary } from "@/lib/types";
import type { Coach } from "./coach";

/** The demo guest as `manage.py export_preview` wrote it, with dates as of `anchor`. */
export type GuestSeed = {
  anchor: string;
  user: Omit<User, "id">;
  profile: Profile;
  workouts: Workout[];
  recommendation: Omit<Recommendation, "date">;
  starter: Omit<Recommendation, "date">;
};

type Account = { user: User; profile: Profile; workouts: Workout[] };
type Token = { user: number; kind: "access" | "refresh"; expires: number; revoked: boolean };

export type State = {
  nextUser: number;
  nextWorkout: number;
  accounts: Record<number, Account>;
  tokens: Record<string, Token>;
};

export type Call = { method: string; path: string; body?: unknown; token: string | null; now: number };
export type Reply = { status: number; body?: unknown };

export const emptyState = (): State => ({ nextUser: 1, nextWorkout: 1, accounts: {}, tokens: {} });

const ACCESS_MS = 30 * 60_000;
const REFRESH_MS = 7 * 24 * 60 * 60_000;

const TYPES = ["strength", "hypertrophy", "cardio", "hiit", "circuit", "mobility", "yoga"];
const DIFFICULTIES = ["easy", "medium", "hard"];
const EQUIPMENT = ["full_gym", "dumbbells", "bodyweight", "home_basic"];

export const UNKNOWN_CHANGE =
  "The preview understands the quick changes, one at a time. Clear the box, tap one, then Rewrite. The full app takes any request in your own words.";
export const NO_MORE_REWRITES =
  "The preview has no more rewrites for this version. Pick an earlier version and try a quick change there. The full app can keep going.";

const reply = (status: number, body?: unknown): Reply => ({ status, body });
const detail = (status: number, message: string, code?: string) => reply(status, code ? { detail: message, code } : { detail: message });
const invalid = (errors: Record<string, string>) =>
  reply(400, Object.fromEntries(Object.entries(errors).map(([field, message]) => [field, [message]])));

// Field rules with the messages Django REST framework uses, so the web app sees the same errors.
type Rule = (value: unknown) => { value: unknown } | { error: string };
type Field = { rule: Rule; nullable?: boolean; default?: unknown };

function integer(min: number, max: number): Rule {
  return (value) => {
    const number = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
    if (typeof number !== "number" || !Number.isInteger(number)) return { error: "A valid integer is required." };
    if (number < min) return { error: `Ensure this value is greater than or equal to ${min}.` };
    if (number > max) return { error: `Ensure this value is less than or equal to ${max}.` };
    return { value: number };
  };
}

function decimal(min: number, max: number): Rule {
  return (value) => {
    const number = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
    if (typeof number !== "number" || !Number.isFinite(number)) return { error: "A valid number is required." };
    if (number < min) return { error: `Ensure this value is greater than or equal to ${min}.` };
    if (number > max) return { error: `Ensure this value is less than or equal to ${max}.` };
    return { value: number };
  };
}

function choice(options: string[], allowBlank = false): Rule {
  return (value) =>
    (allowBlank && value === "") || options.includes(value as string)
      ? { value }
      : { error: `"${String(value)}" is not a valid choice.` };
}

function text(max: number, allowBlank = true): Rule {
  return (value) => {
    if (typeof value !== "string") return { error: "Not a valid string." };
    const trimmed = value.trim();
    if (!trimmed && !allowBlank) return { error: "This field may not be blank." };
    if (trimmed.length > max) return { error: `Ensure this field has no more than ${max} characters.` };
    return { value: trimmed };
  };
}

const boolean: Rule = (value) => {
  if (value === true || value === "true" || value === 1) return { value: true };
  if (value === false || value === "false" || value === 0) return { value: false };
  return { error: "Must be a valid boolean." };
};

/** A real calendar date (Date.parse would roll 2026-02-31 over to March) no later than the UTC day of `now`. */
const pastDate =
  (now: number): Rule =>
  (value) => {
    const time = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(value) : NaN;
    if (Number.isNaN(time) || iso(time).slice(0, 10) !== value) {
      return { error: "Date has wrong format. Use one of these formats instead: YYYY-MM-DD." };
    }
    if (value > iso(now).slice(0, 10)) return { error: "Date of birth cannot be in the future." };
    return { value };
  };

function validate(fields: Record<string, Field>, body: unknown, partial: boolean) {
  const input = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
  const data: Record<string, unknown> = {};
  const errors: Record<string, string> = {};
  for (const [name, field] of Object.entries(fields)) {
    if (!(name in input)) {
      if ("default" in field && !partial) data[name] = field.default;
      else if (!partial && !("default" in field)) errors[name] = "This field is required.";
      continue;
    }
    const value = input[name];
    if (value === null) {
      if (field.nullable) data[name] = null;
      else errors[name] = "This field may not be null.";
      continue;
    }
    const result = field.rule(value);
    if ("error" in result) errors[name] = result.error;
    else data[name] = result.value;
  }
  return { data, errors };
}

const REQUEST_FIELDS: Record<keyof WorkoutRequest, Field> = {
  length_minutes: { rule: integer(10, 120) },
  difficulty: { rule: choice(DIFFICULTIES) },
  workout_type: { rule: choice(TYPES) },
  target_area: { rule: text(100), default: "" },
  equipment: { rule: choice(EQUIPMENT) },
  include: { rule: text(500), default: "" },
  exclude: { rule: text(500), default: "" },
  notes: { rule: text(500), default: "" },
};

const profileFields = (now: number): Record<string, Field> => ({
  first_name: { rule: text(150) },
  last_name: { rule: text(150) },
  date_of_birth: { rule: pastDate(now), nullable: true },
  gender: { rule: choice(["male", "female", "other"], true), nullable: true },
  height_cm: { rule: decimal(50, 300), nullable: true },
  weight_kg: { rule: decimal(20, 500), nullable: true },
  experience: { rule: choice(["beginner", "intermediate", "advanced"], true), nullable: true },
  favourite_type: { rule: choice(TYPES, true), nullable: true },
  goal: { rule: text(255) },
  injuries: { rule: text(Infinity) },
  notes: { rule: text(Infinity) },
});

const UPDATE_FIELDS: Record<string, Field> = {
  selected_version: { rule: integer(0, Number.MAX_SAFE_INTEGER) },
  rating: { rule: integer(1, 5), nullable: true },
  comments: { rule: text(2000) },
  actual_minutes: { rule: integer(1, 600), nullable: true },
  completed: { rule: boolean },
};

const iso = (ms: number) => new Date(ms).toISOString();

function summary(workout: Workout): WorkoutSummary {
  return {
    id: workout.id,
    created: workout.created,
    title: workout.versions[workout.selected_version].title,
    workout_type: workout.request.workout_type,
    difficulty: workout.request.difficulty,
    length_minutes: workout.request.length_minutes,
    completed_at: workout.completed_at,
    rating: workout.rating,
    actual_minutes: workout.actual_minutes,
  };
}

/** Newest first, the order the API's Workout model sorts by. */
const newestFirst = (a: Workout, b: Workout) => Date.parse(b.created) - Date.parse(a.created) || b.id - a.id;

/**
 * The API, in memory: the same endpoints, status codes and JSON as the Django app, for a seeded guest
 * and a coach that answers from precomputed tables.
 */
export function createBackend(seed: GuestSeed, loadCoach: () => Promise<Coach>, state: State) {

  function issue(user: number, now: number) {
    const access = `access.${crypto.randomUUID()}`;
    const refresh = `refresh.${crypto.randomUUID()}`;
    state.tokens[access] = { user, kind: "access", expires: now + ACCESS_MS, revoked: false };
    state.tokens[refresh] = { user, kind: "refresh", expires: now + REFRESH_MS, revoked: false };
    return { access, refresh };
  }

  /** Drops guests nobody can sign in as any more, and tokens past their expiry, so storage stays small. */
  function prune(now: number) {
    for (const [key, token] of Object.entries(state.tokens)) if (token.expires <= now) delete state.tokens[key];
    const live = new Set(Object.values(state.tokens).filter((t) => t.kind === "refresh" && !t.revoked).map((t) => t.user));
    for (const id of Object.keys(state.accounts)) if (!live.has(Number(id))) delete state.accounts[Number(id)];
  }

  function createGuest(now: number) {
    prune(now);
    const id = state.nextUser++;
    const shift = now - Date.parse(seed.anchor);
    const moved = (date: string) => iso(Date.parse(date) + shift);
    const offset = state.nextWorkout - 1;
    const workouts = seed.workouts.map((workout) => ({
      ...structuredClone(workout),
      id: workout.id + offset,
      created: moved(workout.created),
      completed_at: workout.completed_at && moved(workout.completed_at),
      versions: workout.versions.map((version) => ({ ...version, created: moved(version.created) })),
    }));
    state.nextWorkout += Math.max(...seed.workouts.map((workout) => workout.id));
    const user = { ...seed.user, id };
    state.accounts[id] = { user, profile: structuredClone(seed.profile), workouts };
    return reply(200, { ...issue(id, now), user });
  }

  function refresh(call: Call) {
    const { data, errors } = validate({ refresh: { rule: text(Infinity, false) } }, call.body, false);
    if (Object.keys(errors).length) return invalid(errors);
    const token = state.tokens[data.refresh as string];
    if (!token || token.kind !== "refresh" || token.expires <= call.now) {
      return detail(401, "Token is invalid or expired", "token_not_valid");
    }
    if (token.revoked) return detail(401, "Token is blacklisted", "token_not_valid");
    if (!state.accounts[token.user]) {
      return detail(401, "No active account found with the given credentials", "no_active_account");
    }
    token.revoked = true;
    return reply(200, issue(token.user, call.now));
  }

  function authenticate(call: Call): Account | Reply {
    if (!call.token) return detail(401, "Authentication credentials were not provided.");
    const token = state.tokens[call.token];
    if (!token || token.kind !== "access" || token.expires <= call.now) {
      return detail(401, "Given token not valid for any token type", "token_not_valid");
    }
    return state.accounts[token.user] ?? detail(401, "User not found", "user_not_found");
  }

  function logout(account: Account, call: Call) {
    const { data, errors } = validate({ refresh: { rule: text(Infinity, false) } }, call.body, false);
    if (Object.keys(errors).length) return invalid(errors);
    const token = state.tokens[data.refresh as string];
    if (!token || token.kind !== "refresh" || token.revoked || token.expires <= call.now || token.user !== account.user.id) {
      return detail(400, "Invalid refresh token");
    }
    token.revoked = true;
    return reply(204);
  }

  function updateProfile(account: Account, call: Call) {
    const { data, errors } = validate(profileFields(call.now), call.body, true);
    if (Object.keys(errors).length) return invalid(errors);
    const profile = { ...account.profile, ...data } as Profile;
    profile.onboarded = Boolean(profile.experience && profile.favourite_type);
    account.profile = profile;
    account.user = { ...account.user, first_name: profile.first_name, last_name: profile.last_name };
    return reply(200, profile);
  }

  function deleteAccount(account: Account) {
    delete state.accounts[account.user.id];
    return reply(204);
  }

  async function createWorkout(account: Account, call: Call) {
    const { data, errors } = validate(REQUEST_FIELDS, call.body, false);
    if (Object.keys(errors).length) return invalid(errors);
    const request = data as WorkoutRequest;
    const draft = (await loadCoach()).generate(request);
    const created = iso(call.now);
    const workout: Workout = {
      id: state.nextWorkout++,
      created,
      request,
      versions: [{ index: 0, ...draft, change_request: null, based_on: null, created }],
      selected_version: 0,
      completed_at: null,
      rating: null,
      comments: "",
      actual_minutes: null,
    };
    account.workouts.push(workout);
    return reply(201, workout);
  }

  function updateWorkout(workout: Workout, call: Call) {
    const { data, errors } = validate(UPDATE_FIELDS, call.body, true);
    if (typeof data.selected_version === "number" && data.selected_version >= workout.versions.length) {
      errors.selected_version = "No such version.";
    }
    if (Object.keys(errors).length) return invalid(errors);
    const { completed, ...fields } = data;
    Object.assign(workout, fields);
    if (completed === false) workout.completed_at = null;
    else if (completed === true && workout.completed_at === null) workout.completed_at = iso(call.now);
    return reply(200, workout);
  }

  async function adjustWorkout(workout: Workout, call: Call) {
    const { data, errors } = validate({ change_request: { rule: text(500, false) } }, call.body, false);
    if (Object.keys(errors).length) return invalid(errors);
    const changeRequest = data.change_request as string;
    const basedOn = workout.selected_version;
    const draft = (await loadCoach()).adjust(workout.request, workout.versions[basedOn], changeRequest);
    if (draft === "request") return detail(400, UNKNOWN_CHANGE);
    if (draft === "version") return detail(400, NO_MORE_REWRITES);
    const version: Version = {
      index: workout.versions.length,
      ...draft,
      change_request: changeRequest,
      based_on: basedOn,
      created: iso(call.now),
    };
    workout.versions.push(version);
    workout.selected_version = version.index;
    return reply(201, workout);
  }

  function recommendation(account: Account, now: number): Reply {
    const date = iso(now).slice(0, 10);
    return reply(200, { date, ...(account.workouts.length ? seed.recommendation : seed.starter) });
  }

  type Handler = (account: Account, call: Call, id: number) => Reply | Promise<Reply>;
  type Route = { pattern: RegExp; public?: Record<string, (call: Call) => Reply>; methods?: Record<string, Handler> };

  const owned = (handler: (workout: Workout, call: Call, account: Account) => Reply | Promise<Reply>): Handler =>
    (account, call, id) => {
      const workout = account.workouts.find((candidate) => candidate.id === id);
      return workout ? handler(workout, call, account) : detail(404, "No Workout matches the given query.");
    };

  const routes: Route[] = [
    { pattern: /^\/health\/$/, public: { GET: () => reply(200, { status: "ok" }) } },
    { pattern: /^\/config\/$/, public: { GET: () => reply(200, { demo_mode: true, google_client_id: null }) } },
    {
      pattern: /^\/auth\/google\/$/,
      public: {
        POST: (call) => {
          const { errors } = validate({ credential: { rule: text(Infinity, false) } }, call.body, false);
          return Object.keys(errors).length ? invalid(errors) : detail(400, "Google sign-in is not configured");
        },
      },
    },
    { pattern: /^\/auth\/guest\/$/, public: { POST: (call) => createGuest(call.now) } },
    { pattern: /^\/auth\/refresh\/$/, public: { POST: refresh } },
    { pattern: /^\/auth\/logout\/$/, methods: { POST: logout } },
    {
      pattern: /^\/me\/$/,
      methods: {
        GET: (account) => reply(200, account.profile),
        PATCH: (account, call) => updateProfile(account, call),
        DELETE: deleteAccount,
      },
    },
    {
      pattern: /^\/workouts\/$/,
      methods: {
        GET: (account) => reply(200, [...account.workouts].sort(newestFirst).map(summary)),
        POST: createWorkout,
      },
    },
    {
      pattern: /^\/workouts\/(\d+)\/$/,
      methods: {
        GET: owned((workout) => reply(200, workout)),
        PATCH: owned(updateWorkout),
        DELETE: owned((workout, _call, account) => {
          account.workouts = account.workouts.filter((candidate) => candidate !== workout);
          return reply(204);
        }),
      },
    },
    { pattern: /^\/workouts\/(\d+)\/adjust\/$/, methods: { POST: owned(adjustWorkout) } },
    { pattern: /^\/recommendation\/$/, methods: { GET: (account, call) => recommendation(account, call.now) } },
  ];

  async function handle(call: Call): Promise<Reply> {
    for (const route of routes) {
      const match = route.pattern.exec(call.path);
      if (!match) continue;
      if (route.public) {
        const handler = route.public[call.method];
        return handler ? handler(call) : detail(405, `Method "${call.method}" not allowed.`);
      }
      const account = authenticate(call);
      if ("status" in account) return account;
      const handler = route.methods?.[call.method];
      if (!handler) return detail(405, `Method "${call.method}" not allowed.`);
      return handler(account, call, Number(match[1]));
    }
    return detail(404, "Not found.");
  }

  return { handle, state };
}
