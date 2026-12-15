import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { sessionStore } from "@/lib/session";
import { NEW_PROFILE, PROFILE, RECOMMENDATION, TOKENS } from "@/test/fixtures";
import { calls, detail, json, mockFetch } from "@/test/http";
import { renderApp, signIn } from "@/test/render";

const CONFIG = { "GET /api/config/": () => json({ demo_mode: true, google_client_id: null }) };

describe("route guards", () => {
  it("sends a signed-out visitor to sign-in", async () => {
    mockFetch(CONFIG);
    const { router } = renderApp("/history");

    expect(await screen.findByRole("button", { name: "Try the demo" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/sign-in");
  });

  it("shows onboarding to a user who hasn't finished it", async () => {
    signIn();
    mockFetch({ "GET /api/me/": () => json(NEW_PROFILE) });
    const { router } = renderApp("/");

    expect(await screen.findByRole("heading", { name: "About you" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/onboarding");
  });

  it("keeps a user who hasn't finished onboarding out of the app", async () => {
    signIn();
    mockFetch({ "GET /api/me/": () => json(NEW_PROFILE) });
    const { router } = renderApp("/profile");

    await screen.findByRole("heading", { name: "About you" });
    expect(router.state.location.pathname).toBe("/onboarding");
  });

  it("skips onboarding for an onboarded user, such as the demo guest", async () => {
    signIn({ ...TOKENS, user: { ...TOKENS.user, is_guest: true } });
    mockFetch({ "GET /api/me/": () => json(PROFILE) });
    const { router } = renderApp("/onboarding");

    expect(await screen.findByRole("heading", { name: "Ready, Alex?" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/");
  });

  it("sends a signed-in user away from sign-in", async () => {
    signIn();
    mockFetch({ "GET /api/me/": () => json(PROFILE) });
    const { router } = renderApp("/sign-in");

    await screen.findByRole("heading", { name: "Ready, Alex?" });
    expect(router.state.location.pathname).toBe("/");
  });

  it("offers a retry when the profile can't load", async () => {
    signIn();
    let attempts = 0;
    mockFetch({
      "GET /api/me/": () => (++attempts === 1 ? detail(503, "Down for a moment") : json(PROFILE)),
    });
    const { user } = renderApp("/");

    expect(await screen.findByRole("heading", { name: "Can't load your profile" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { name: "Ready, Alex?" })).toBeInTheDocument();
  });
});

describe("an expired session", () => {
  it("refreshes silently and carries on", async () => {
    signIn();
    const fetch = mockFetch({
      "GET /api/me/": (init) =>
        init.headers.get("Authorization") === "Bearer access-2" ? json(PROFILE) : detail(401, "expired"),
      "POST /api/auth/refresh/": () => json({ access: "access-2", refresh: "refresh-2" }),
      "GET /api/recommendation/": () => json(RECOMMENDATION),
      "GET /api/workouts/": () => json([]),
    });
    renderApp("/");

    expect(await screen.findByRole("heading", { name: "Ready, Alex?" })).toBeInTheDocument();
    expect(await screen.findByText(RECOMMENDATION.headline)).toBeInTheDocument();
    expect(calls(fetch)).toEqual([
      "GET /api/me/",
      "POST /api/auth/refresh/",
      "GET /api/me/",
      "GET /api/recommendation/",
      "GET /api/workouts/",
    ]);
  });

  it("signs out to the sign-in page, once, when the refresh fails", async () => {
    signIn();
    const fetch = mockFetch({
      ...CONFIG,
      "GET /api/me/": () => detail(401, "expired"),
      "POST /api/auth/refresh/": () => detail(401, "Token is blacklisted"),
    });
    const { router } = renderApp("/profile");

    expect(await screen.findByRole("button", { name: "Try the demo" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/sign-in");
    expect(await screen.findByText("Your session has ended")).toBeInTheDocument();
    expect(sessionStore.get()).toBeNull();

    // Give any stray retries a chance to show up.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(calls(fetch)).toEqual(["GET /api/me/", "POST /api/auth/refresh/", "GET /api/config/"]);
  });

  it("follows a sign-out in another tab", async () => {
    signIn();
    mockFetch({ ...CONFIG, "GET /api/me/": () => json(PROFILE) });
    const { router } = renderApp("/");
    await screen.findByRole("heading", { name: "Ready, Alex?" });

    localStorage.removeItem("llm.session");
    window.dispatchEvent(new StorageEvent("storage", { key: "llm.session" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/sign-in"));
  });
});
