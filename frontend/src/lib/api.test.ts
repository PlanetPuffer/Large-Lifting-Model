import { beforeEach, describe, expect, it, vi } from "vitest";
import { TOKENS } from "@/test/fixtures";
import { bodyOf, calls, detail, json, mockFetch, noContent } from "@/test/http";
import { api, ApiError, setSessionExpiredHandler } from "./api";
import { endpoints } from "./endpoints";
import { sessionStore } from "./session";

const bearer = (init: { headers: Headers }) => init.headers.get("Authorization");

let expired: ReturnType<typeof vi.fn<() => void>>;

beforeEach(() => {
  expired = vi.fn<() => void>();
  setSessionExpiredHandler(expired);
});

describe("api", () => {
  it("prefixes /api, sends the bearer token and encodes JSON", async () => {
    sessionStore.set(TOKENS);
    const fetch = mockFetch({ "PATCH /api/me/": () => json({ goal: "Run 5k" }) });

    await expect(api("/me/", { method: "PATCH", json: { goal: "Run 5k" } })).resolves.toEqual({ goal: "Run 5k" });

    const init = fetch.mock.calls[0][1]!;
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer access-1");
    expect(new Headers(init.headers).get("Content-Type")).toBe("application/json");
    expect(bodyOf(init)).toEqual({ goal: "Run 5k" });
  });

  it("leaves the token off public calls", async () => {
    sessionStore.set(TOKENS);
    const fetch = mockFetch({ "GET /api/config/": () => json({ demo_mode: true, google_client_id: null }) });

    await api("/config/", { auth: false });

    expect(new Headers(fetch.mock.calls[0][1]!.headers).get("Authorization")).toBeNull();
  });

  it("reads detail and DRF field errors", async () => {
    mockFetch({
      "PATCH /api/me/": () => json({ height_cm: ["Ensure this value is less than or equal to 300."] }, 400),
      "POST /api/workouts/": () => detail(502, "The coach couldn't build a workout right now. Try again."),
    });

    const invalid = await api("/me/", { method: "PATCH", json: {}, auth: false }).catch((e) => e);
    expect(invalid).toBeInstanceOf(ApiError);
    expect(invalid).toMatchObject({
      status: 400,
      message: "Check the highlighted fields.",
      fields: { height_cm: "Ensure this value is less than or equal to 300." },
    });

    await expect(api("/workouts/", { method: "POST", auth: false })).rejects.toMatchObject({
      status: 502,
      message: "The coach couldn't build a workout right now. Try again.",
    });
  });

  it("returns undefined for a 204", async () => {
    sessionStore.set(TOKENS);
    mockFetch({ "DELETE /api/me/": () => noContent() });

    await expect(api("/me/", { method: "DELETE" })).resolves.toBeUndefined();
  });

  it("reports an unreachable server as a network error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    await expect(api("/config/", { auth: false })).rejects.toMatchObject({ status: 0 });
  });
});

describe("token refresh", () => {
  it("refreshes an expired access token once and retries the request", async () => {
    sessionStore.set(TOKENS);
    const fetch = mockFetch({
      "GET /api/me/": (init) =>
        bearer(init) === "Bearer access-2" ? json({ first_name: "Alex" }) : detail(401, "Token is invalid or expired"),
      "POST /api/auth/refresh/": (init) => {
        expect(bodyOf(init)).toEqual({ refresh: "refresh-1" });
        return json({ access: "access-2", refresh: "refresh-2" });
      },
    });

    await expect(api("/me/")).resolves.toEqual({ first_name: "Alex" });

    expect(calls(fetch)).toEqual(["GET /api/me/", "POST /api/auth/refresh/", "GET /api/me/"]);
    // The rotated refresh token replaces the blacklisted one; the user is kept.
    expect(sessionStore.get()).toEqual({ ...TOKENS, access: "access-2", refresh: "refresh-2" });
    expect(expired).not.toHaveBeenCalled();
  });

  it("shares one refresh between concurrent requests", async () => {
    sessionStore.set(TOKENS);
    let release: () => void = () => {};
    const refreshed = new Promise<void>((resolve) => (release = resolve));
    const fetch = mockFetch({
      "GET /api/me/": (init) => (bearer(init) === "Bearer access-2" ? json("me") : detail(401, "expired")),
      "GET /api/workouts/": (init) => (bearer(init) === "Bearer access-2" ? json("workouts") : detail(401, "expired")),
      "GET /api/recommendation/": (init) =>
        bearer(init) === "Bearer access-2" ? json("recommendation") : detail(401, "expired"),
      "POST /api/auth/refresh/": async () => {
        await refreshed;
        return json({ access: "access-2", refresh: "refresh-2" });
      },
    });

    const results = Promise.all([api("/me/"), api("/workouts/"), api("/recommendation/")]);
    await vi.waitFor(() => expect(calls(fetch).filter((c) => c === "POST /api/auth/refresh/")).toHaveLength(1));
    release();

    await expect(results).resolves.toEqual(["me", "workouts", "recommendation"]);
    // A second refresh would send the already-blacklisted token and end the session.
    expect(calls(fetch).filter((c) => c === "POST /api/auth/refresh/")).toHaveLength(1);
    expect(sessionStore.get()?.refresh).toBe("refresh-2");
  });

  it("retries with the new token when another request already refreshed", async () => {
    sessionStore.set(TOKENS);
    const fetch = mockFetch({
      "GET /api/me/": (init) => {
        if (bearer(init) === "Bearer access-2") return json("me");
        // The token is rotated while this request is in flight.
        sessionStore.setTokens("access-2", "refresh-2");
        return detail(401, "expired");
      },
    });

    await expect(api("/me/")).resolves.toBe("me");
    expect(calls(fetch)).toEqual(["GET /api/me/", "GET /api/me/"]);
  });

  it("ends the session when the refresh token is rejected, without retrying", async () => {
    sessionStore.set(TOKENS);
    const fetch = mockFetch({
      "GET /api/me/": () => detail(401, "Token is invalid or expired"),
      "POST /api/auth/refresh/": () => detail(401, "Token is blacklisted"),
    });

    await expect(api("/me/")).rejects.toMatchObject({ status: 401, message: "Your session has ended. Sign in again." });

    expect(calls(fetch)).toEqual(["GET /api/me/", "POST /api/auth/refresh/"]);
    expect(sessionStore.get()).toBeNull();
    expect(expired).toHaveBeenCalledOnce();
  });

  it("keeps a session another tab rotated in while this tab's refresh was rejected", async () => {
    sessionStore.set(TOKENS);
    const fetch = mockFetch({
      "GET /api/me/": (init) =>
        bearer(init) === "Bearer access-2" ? json({ first_name: "Alex" }) : detail(401, "Token is invalid or expired"),
      "POST /api/auth/refresh/": () => {
        // The other tab spent refresh-1 first and stored its new pair.
        localStorage.setItem("llm.session", JSON.stringify({ ...TOKENS, access: "access-2", refresh: "refresh-2" }));
        return detail(401, "Token is blacklisted");
      },
    });

    await expect(api("/me/")).resolves.toEqual({ first_name: "Alex" });

    expect(calls(fetch)).toEqual(["GET /api/me/", "POST /api/auth/refresh/", "GET /api/me/"]);
    expect(sessionStore.get()).toEqual({ ...TOKENS, access: "access-2", refresh: "refresh-2" });
    expect(expired).not.toHaveBeenCalled();
  });

  it("builds the body per attempt, so a logout after a refresh revokes the rotated token", async () => {
    sessionStore.set(TOKENS);
    const revoked: unknown[] = [];
    mockFetch({
      "POST /api/auth/logout/": (init) => {
        revoked.push(bodyOf(init));
        return bearer(init) === "Bearer access-2" ? noContent() : detail(401, "Token is invalid or expired");
      },
      "POST /api/auth/refresh/": () => json({ access: "access-2", refresh: "refresh-2" }),
    });

    await endpoints.logout();

    expect(revoked).toEqual([{ refresh: "refresh-1" }, { refresh: "refresh-2" }]);
  });

  it("ends the session once when concurrent requests all fail to refresh", async () => {
    sessionStore.set(TOKENS);
    const fetch = mockFetch({
      "GET /api/me/": () => detail(401, "expired"),
      "GET /api/workouts/": () => detail(401, "expired"),
      "POST /api/auth/refresh/": () => detail(401, "Token is blacklisted"),
    });

    const results = await Promise.allSettled([api("/me/"), api("/workouts/")]);

    expect(results.map((r) => r.status)).toEqual(["rejected", "rejected"]);
    expect(calls(fetch).filter((c) => c === "POST /api/auth/refresh/")).toHaveLength(1);
    expect(expired).toHaveBeenCalledOnce();
  });

  it("ends the session when the refreshed token is rejected too, instead of looping", async () => {
    sessionStore.set(TOKENS);
    const fetch = mockFetch({
      "GET /api/me/": () => detail(401, "User not found"),
      "POST /api/auth/refresh/": () => json({ access: "access-2", refresh: "refresh-2" }),
    });

    await expect(api("/me/")).rejects.toMatchObject({ status: 401 });

    expect(calls(fetch)).toEqual(["GET /api/me/", "POST /api/auth/refresh/", "GET /api/me/"]);
    expect(sessionStore.get()).toBeNull();
    expect(expired).toHaveBeenCalledOnce();
  });

  it("keeps the session when the refresh can't reach the server", async () => {
    sessionStore.set(TOKENS);
    mockFetch({
      "GET /api/me/": () => detail(401, "expired"),
      "POST /api/auth/refresh/": () => {
        throw new TypeError("Failed to fetch");
      },
    });

    await expect(api("/me/")).rejects.toMatchObject({ status: 0 });

    expect(sessionStore.get()).toEqual(TOKENS);
    expect(expired).not.toHaveBeenCalled();
  });

  it("does not try to refresh a 401 from a call made without a session", async () => {
    const fetch = mockFetch({ "POST /api/auth/google/": () => detail(401, "Nope") });

    await expect(api("/auth/google/", { method: "POST", json: {}, auth: false })).rejects.toMatchObject({ status: 401 });

    expect(calls(fetch)).toEqual(["POST /api/auth/google/"]);
    expect(expired).not.toHaveBeenCalled();
  });

  it("does not write rotated tokens back after the user signed out", async () => {
    sessionStore.set(TOKENS);
    mockFetch({
      "GET /api/me/": () => detail(401, "expired"),
      "POST /api/auth/refresh/": () => {
        sessionStore.clear();
        return json({ access: "access-2", refresh: "refresh-2" });
      },
    });

    await expect(api("/me/")).rejects.toMatchObject({ status: 401 });
    expect(sessionStore.get()).toBeNull();
  });
});
