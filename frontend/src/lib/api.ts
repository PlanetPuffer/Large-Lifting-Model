import { sessionStore } from "./session";

export class ApiError extends Error {
  readonly status: number;
  readonly detail: string;
  /** The first message for each field of a DRF validation error. */
  readonly fields: Record<string, string>;

  constructor(status: number, detail: string, fields: Record<string, string> = {}) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
    this.fields = fields;
  }
}

export type ApiInit = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  /** The JSON body, or a function that builds it for each attempt so a retry sends current values. */
  json?: unknown;
  signal?: AbortSignal;
  /** Send the bearer token and refresh it on a 401. Off for the sign-in endpoints. */
  auth?: boolean;
};

let onSessionExpired = () => {};

/** Lets the auth provider react when a session can no longer be refreshed. */
export function setSessionExpiredHandler(handler: () => void) {
  onSessionExpired = handler;
}

const SESSION_ENDED = "Your session has ended. Sign in again.";

type Transport = (input: string, init: RequestInit) => Promise<Response>;

// The GitHub Pages build answers from a backend that runs in the browser; every other build calls the API.
const transport: Transport =
  import.meta.env.MODE === "pages"
    ? async (input, init) => (await import("@/preview/transport")).previewFetch(input, init)
    : (input, init) => fetch(input, init);

function networkError() {
  return new ApiError(0, "Can't reach the server. Check your connection and try again.");
}

async function send(path: string, init: ApiInit, access: string | null) {
  const headers = new Headers({ Accept: "application/json" });
  if (access) headers.set("Authorization", `Bearer ${access}`);
  const json: unknown = typeof init.json === "function" ? (init.json as () => unknown)() : init.json;
  if (json !== undefined) headers.set("Content-Type", "application/json");
  try {
    return await transport(`/api${path}`, {
      method: init.method ?? "GET",
      headers,
      body: json !== undefined ? JSON.stringify(json) : undefined,
      signal: init.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw networkError();
  }
}

async function toApiError(response: Response) {
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  const fields: Record<string, string> = {};
  let detail: string | null = null;
  if (body && typeof body === "object" && !Array.isArray(body)) {
    for (const [key, value] of Object.entries(body)) {
      if (key === "detail" && typeof value === "string") detail = value;
      else if (Array.isArray(value) && typeof value[0] === "string") fields[key] = value[0];
      else if (typeof value === "string") fields[key] = value;
    }
  }
  if (!detail) {
    if (fields.non_field_errors) detail = fields.non_field_errors;
    else if (Object.keys(fields).length > 0) detail = "Check the highlighted fields.";
    else if (response.status >= 500) detail = "Something went wrong on our side. Try again.";
    else detail = response.statusText || "Request failed.";
  }
  return new ApiError(response.status, detail, fields);
}

function expireSession() {
  if (!sessionStore.get()) return;
  sessionStore.clear();
  onSessionExpired();
}

let refreshing: Promise<string | null> | null = null;

/**
 * Swaps the refresh token for a new pair. Concurrent callers share one request, because the
 * server blacklists a refresh token once it is used. Resolves to the new access token, or null
 * when the server rejected the refresh token and the session has been ended.
 */
function refreshAccess(): Promise<string | null> {
  refreshing ??= (async () => {
    const session = sessionStore.get();
    if (!session) return null;
    const response = await send("/auth/refresh/", { method: "POST", json: { refresh: session.refresh } }, null);
    if (response.ok) {
      const { access, refresh } = (await response.json()) as { access: string; refresh: string };
      // Skip the write if the user signed out (or in as someone else) while this was in flight.
      if (sessionStore.get()?.refresh !== session.refresh) return sessionStore.get()?.access ?? null;
      sessionStore.setTokens(access, refresh);
      return access;
    }
    // A 5xx is the server having a moment; keep the session so the user can retry.
    if (response.status >= 500) throw await toApiError(response);
    // Another tab may have spent the same refresh token first. Its new session stands.
    const stored = sessionStore.get();
    if (stored && stored.refresh !== session.refresh) return stored.access;
    expireSession();
    return null;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export async function api<T>(path: string, init: ApiInit = {}): Promise<T> {
  const auth = init.auth ?? true;
  const sent = auth ? sessionStore.get()?.access ?? null : null;
  let response = await send(path, init, sent);

  if (response.status === 401 && sent) {
    const current = sessionStore.get()?.access ?? null;
    // Another request may already have refreshed while this one was in flight.
    const access = current && current !== sent ? current : await refreshAccess();
    if (!access) throw new ApiError(401, SESSION_ENDED);
    response = await send(path, init, access);
    if (response.status === 401) {
      // A fresh token was rejected too, for example because the account was deleted. Don't loop.
      expireSession();
      throw new ApiError(401, SESSION_ENDED);
    }
  }

  if (!response.ok) throw await toApiError(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
