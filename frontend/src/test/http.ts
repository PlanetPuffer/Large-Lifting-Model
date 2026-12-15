import { vi } from "vitest";

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

export function detail(status: number, message: string) {
  return json({ detail: message }, status);
}

export function noContent() {
  return new Response(null, { status: 204 });
}

type Handler = (init: RequestInit & { headers: Headers }) => Response | Promise<Response>;

/** Routes fetch calls by "METHOD /path"; an unmatched call fails the test. */
export function mockFetch(routes: Record<string, Handler>) {
  const fn = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), "http://localhost");
    const key = `${init.method ?? "GET"} ${url.pathname}`;
    const handler = routes[key];
    if (!handler) throw new Error(`Unexpected request: ${key}`);
    return handler({ ...init, headers: new Headers(init.headers) });
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

export function bodyOf(init: RequestInit) {
  return JSON.parse(String(init.body));
}

/** The requests a mocked fetch received, as "METHOD /path" strings. */
export function calls(fetch: ReturnType<typeof mockFetch>) {
  return fetch.mock.calls.map(([input, init]) => `${init?.method ?? "GET"} ${new URL(String(input), "http://localhost").pathname}`);
}
