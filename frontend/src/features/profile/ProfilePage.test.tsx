import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { sessionStore } from "@/lib/session";
import { PROFILE } from "@/test/fixtures";
import { bodyOf, calls, detail, json, mockFetch, noContent } from "@/test/http";
import { renderApp, signIn } from "@/test/render";

const CONFIG = { "GET /api/config/": () => json({ demo_mode: true, google_client_id: null }) };

describe("profile", () => {
  it("shows the saved profile", async () => {
    signIn();
    mockFetch({ "GET /api/me/": () => json(PROFILE) });
    renderApp("/profile");

    expect(await screen.findByLabelText(/First name/)).toHaveValue("Alex");
    expect(screen.getByLabelText(/Height/)).toHaveValue(178);
    expect(screen.getByLabelText(/Weight/)).toHaveValue(76.5);
    expect(screen.getByLabelText(/Date of birth/)).toHaveValue("1994-03-12");
    expect(screen.getByRole("radio", { name: /Intermediate/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Strength" })).toBeChecked();
    expect(screen.getByLabelText(/Injuries/)).toHaveValue("Left knee: no deep lunges");
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });

  it("saves edits and clears emptied fields to null", async () => {
    signIn();
    let sent: Record<string, unknown> = {};
    mockFetch({
      "GET /api/me/": () => json(PROFILE),
      "PATCH /api/me/": (init) => {
        sent = bodyOf(init);
        return json({ ...PROFILE, ...sent });
      },
    });
    const { user } = renderApp("/profile");

    const weight = await screen.findByLabelText(/Weight/);
    await user.clear(weight);
    await user.click(screen.getByRole("radio", { name: "Mobility" }));
    await user.clear(screen.getByLabelText(/Main goal/));
    await user.type(screen.getByLabelText(/Main goal/), "  Touch my toes  ");
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Profile saved")).toBeInTheDocument();
    expect(sent).toMatchObject({ weight_kg: null, favourite_type: "mobility", goal: "Touch my toes", height_cm: 178 });
    expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument();
  });

  it("shows field errors from the server next to the field", async () => {
    signIn();
    mockFetch({
      "GET /api/me/": () => json(PROFILE),
      "PATCH /api/me/": () => json({ height_cm: ["Ensure this value is less than or equal to 300."] }, 400),
    });
    const { user } = renderApp("/profile");

    const height = await screen.findByLabelText(/Height/);
    await user.clear(height);
    await user.type(height, "400");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Ensure this value is less than or equal to 300.")).toBeInTheDocument();
    expect(height).toHaveAttribute("aria-invalid", "true");
    expect(height).toHaveFocus();
    expect(screen.getAllByRole("alert").map((alert) => alert.textContent)).toEqual([
      "Ensure this value is less than or equal to 300.",
      "Check the highlighted fields.",
    ]);

    await user.click(screen.getByRole("button", { name: "Discard" }));
    expect(height).toHaveValue(178);
    expect(height).not.toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("discards unsaved edits", async () => {
    signIn();
    mockFetch({ "GET /api/me/": () => json(PROFILE) });
    const { user } = renderApp("/profile");

    const name = await screen.findByLabelText(/First name/);
    await user.type(name, "andra");
    await user.click(screen.getByRole("button", { name: "Discard" }));

    expect(name).toHaveValue("Alex");
  });

  it("signs out, revoking the refresh token", async () => {
    signIn();
    let revoked: unknown = null;
    mockFetch({
      ...CONFIG,
      "GET /api/me/": () => json(PROFILE),
      "POST /api/auth/logout/": (init) => {
        revoked = bodyOf(init);
        return noContent();
      },
    });
    const { user, router } = renderApp("/profile");

    await user.click(await screen.findByRole("button", { name: "Sign out" }));

    await screen.findByRole("button", { name: "Try the demo" });
    expect(router.state.location.pathname).toBe("/sign-in");
    expect(revoked).toEqual({ refresh: "refresh-1" });
    expect(sessionStore.get()).toBeNull();
  });

  it("deletes the account only after confirming", async () => {
    signIn();
    const fetch = mockFetch({ ...CONFIG, "GET /api/me/": () => json(PROFILE), "DELETE /api/me/": () => noContent() });
    const { user, router } = renderApp("/profile");

    await user.click(await screen.findByRole("button", { name: "Delete account" }));
    let dialog = screen.getByRole("dialog", { name: "Delete your account?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(calls(fetch)).not.toContain("DELETE /api/me/");

    await user.click(screen.getByRole("button", { name: "Delete account" }));
    dialog = screen.getByRole("dialog", { name: "Delete your account?" });
    await user.click(within(dialog).getByRole("button", { name: "Delete account" }));

    await screen.findByRole("button", { name: "Try the demo" });
    expect(router.state.location.pathname).toBe("/sign-in");
    expect(calls(fetch)).toContain("DELETE /api/me/");
    expect(sessionStore.get()).toBeNull();
  });

  it("keeps the session when deleting fails", async () => {
    signIn();
    mockFetch({ "GET /api/me/": () => json(PROFILE), "DELETE /api/me/": () => detail(503, "Try again shortly.") });
    const { user } = renderApp("/profile");

    await user.click(await screen.findByRole("button", { name: "Delete account" }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete account" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Try again shortly.");
    expect(sessionStore.get()).not.toBeNull();
  });
});
