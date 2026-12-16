import { createBackend, emptyState, type GuestSeed, type State } from "./backend";
import { createCoach, type Coach, type CoachTables } from "./coach";
import seed from "./fixtures/guest.json";

const STORAGE_KEY = "llm.preview";
const AI_CALL = /^POST \/workouts\/(\d+\/adjust\/)?$/;

function load(): State {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as State) : emptyState();
  } catch {
    return emptyState();
  }
}

let coach: Promise<Coach> | undefined;
const loadCoach = () =>
  (coach ??= import("./fixtures/coach.json").then((tables) => createCoach(tables.default as unknown as CoachTables)));

const backend = createBackend(seed as GuestSeed, loadCoach, load());
let saving = true;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Stands in for fetch: answers an /api request from the in-browser backend after a short, realistic delay. */
export async function previewFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const method = init.method ?? "GET";
  const path = new URL(input, window.location.origin).pathname.replace(/^\/api/, "");
  const token = new Headers(init.headers).get("Authorization")?.replace(/^Bearer /, "") ?? null;
  // Someone is signed in, so they will build soon: fetch the coach's tables in the background.
  if (token) void loadCoach();

  const [reply] = await Promise.all([
    backend.handle({ method, path, token, now: Date.now(), body: init.body ? JSON.parse(String(init.body)) : undefined }),
    wait(AI_CALL.test(`${method} ${path}`) ? 1300 + Math.random() * 400 : 300 + Math.random() * 500),
  ]);

  if (saving && method !== "GET") {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(backend.state));
    } catch {
      // Storage can be full or blocked; the preview then keeps its changes in memory for this page.
    }
  }
  const body = reply.body === undefined ? null : JSON.stringify(reply.body);
  return new Response(body, { status: reply.status, headers: { "Content-Type": "application/json" } });
}

/** Forgets every change. Saving stops too, so a request still in flight can't write the old state back. */
export function resetPreview() {
  saving = false;
  sessionStorage.removeItem(STORAGE_KEY);
}
