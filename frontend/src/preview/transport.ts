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

/** Waits like a network round trip, and rejects as fetch does if the request is aborted first. */
function roundTrip(ms: number, signal: AbortSignal | null | undefined) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const abort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", abort, { once: true });
  });
}

/** Stands in for fetch: answers an /api request from the in-browser backend after a short, realistic delay. */
export async function previewFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const method = init.method ?? "GET";
  const path = new URL(input, window.location.origin).pathname.replace(/^\/api/, "");
  const token = new Headers(init.headers).get("Authorization")?.replace(/^Bearer /, "") ?? null;
  // Someone is signed in, so they will build soon: fetch the coach's tables in the background.
  if (token) void loadCoach();

  // The backend acts only after the wait, so an aborted request changes nothing.
  const ms = AI_CALL.test(`${method} ${path}`) ? 1300 + Math.random() * 400 : 300 + Math.random() * 500;
  await roundTrip(ms, init.signal);
  const body = init.body ? JSON.parse(String(init.body)) : undefined;
  const reply = await backend.handle({ method, path, token, now: Date.now(), body });

  if (saving && method !== "GET") {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(backend.state));
    } catch {
      // Storage can be full or blocked; the preview then keeps its changes in memory for this page.
    }
  }
  return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), {
    status: reply.status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Forgets every change. Saving stops too, so a request still in flight can't write the old state back. */
export function resetPreview() {
  saving = false;
  sessionStorage.removeItem(STORAGE_KEY);
}
