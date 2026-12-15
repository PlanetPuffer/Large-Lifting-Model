import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { sessionStore } from "@/lib/session";
import { PROFILE, TOKENS } from "@/test/fixtures";
import { detail, json, mockFetch } from "@/test/http";
import { renderApp } from "@/test/render";
import { GIS_SRC } from "./googleIdentity";

const gisScript = () => document.querySelector(`script[src="${GIS_SRC}"]`);

describe("sign-in", () => {
  it("signs in as the demo guest and lands on Today", async () => {
    mockFetch({
      "GET /api/config/": () => json({ demo_mode: true, google_client_id: null }),
      "POST /api/auth/guest/": () => json({ ...TOKENS, user: { ...TOKENS.user, is_guest: true } }),
      "GET /api/me/": () => json(PROFILE),
    });
    const { user, router } = renderApp("/sign-in");

    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Large Lifting Model");
    await user.click(await screen.findByRole("button", { name: "Try the demo" }));

    expect(await screen.findByRole("heading", { name: "Ready, Alex?" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/");
    expect(sessionStore.get()?.user.is_guest).toBe(true);
  });

  it("returns to the page the user first asked for", async () => {
    mockFetch({
      "GET /api/config/": () => json({ demo_mode: true, google_client_id: null }),
      "POST /api/auth/guest/": () => json(TOKENS),
      "GET /api/me/": () => json(PROFILE),
    });
    const { user, router } = renderApp("/profile");

    await user.click(await screen.findByRole("button", { name: "Try the demo" }));

    await screen.findByRole("heading", { name: "Your profile" });
    expect(router.state.location.pathname).toBe("/profile");
  });

  it("explains a rate-limited demo sign-in", async () => {
    mockFetch({
      "GET /api/config/": () => json({ demo_mode: true, google_client_id: null }),
      "POST /api/auth/guest/": () => detail(429, "Request was throttled. Expected available in 3599 seconds."),
    });
    const { user } = renderApp("/sign-in");

    await user.click(await screen.findByRole("button", { name: "Try the demo" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Too many demo sign-ins");
    expect(sessionStore.get()).toBeNull();
  });

  it("hides Google sign-in and never loads its script without a client ID", async () => {
    mockFetch({ "GET /api/config/": () => json({ demo_mode: true, google_client_id: null }) });
    renderApp("/sign-in");

    await screen.findByRole("button", { name: "Try the demo" });
    expect(screen.queryByTestId("google-button")).not.toBeInTheDocument();
    expect(gisScript()).toBeNull();
  });

  it("loads Google sign-in only when it is configured, and hides the demo outside demo mode", async () => {
    mockFetch({ "GET /api/config/": () => json({ demo_mode: false, google_client_id: "client.apps.googleusercontent.com" }) });
    renderApp("/sign-in");

    expect(await screen.findByTestId("google-button")).toBeInTheDocument();
    expect(gisScript()).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Try the demo" })).not.toBeInTheDocument();
  });

  it("says so when no sign-in method is configured", async () => {
    mockFetch({ "GET /api/config/": () => json({ demo_mode: false, google_client_id: null }) });
    renderApp("/sign-in");

    expect(await screen.findByText(/Sign-in isn't set up on this server/)).toBeInTheDocument();
  });
});
