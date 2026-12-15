import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PROFILE, RECOMMENDATION, summary } from "@/test/fixtures";
import { json, mockFetch } from "@/test/http";
import { renderApp, signIn } from "@/test/render";

const BASE = {
  "GET /api/me/": () => json(PROFILE),
  "GET /api/workouts/": () => json([]),
  "GET /api/recommendation/": () => json(RECOMMENDATION),
};

describe("today", () => {
  it("fills Build in from today's pick", async () => {
    signIn();
    mockFetch(BASE);
    const { user, router } = renderApp("/");

    expect(await screen.findByRole("heading", { name: RECOMMENDATION.headline })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Build this workout/ }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/build"));
    expect(await screen.findByText(/Filled in from today's pick/)).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Hypertrophy" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Hard" })).toBeChecked();
    expect(screen.getByRole("textbox", { name: /^Focus/ })).toHaveValue("lower body");
    expect(screen.getByRole("radio", { name: /Full gym/ })).toBeChecked();

    // Coming back to Build through history shows the plain form, not the old pick.
    await user.click(screen.getAllByRole("link", { name: /History/ })[0]);
    await screen.findByRole("heading", { name: "History" });
    await router.navigate(-1);
    expect(await screen.findByRole("heading", { name: "Build" })).toBeInTheDocument();
    expect(screen.queryByText(/Filled in from today's pick/)).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /^Focus/ })).toHaveValue("");
  });

  it("offers a first workout to someone with no history", async () => {
    signIn();
    mockFetch({
      ...BASE,
      "GET /api/recommendation/": () => json({ ...RECOMMENDATION, kind: "starter", headline: "Start with full-body strength" }),
    });
    renderApp("/");

    expect(await screen.findByText("Start here")).toBeInTheDocument();
    expect(await screen.findByText(/Nothing logged yet/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Build your first/ })).toHaveAttribute("href", "/build");
    expect(screen.queryByText(/streak/)).not.toBeInTheDocument();
  });

  it("shows the week so far and the last workout", async () => {
    signIn();
    const today = new Date();
    mockFetch({
      ...BASE,
      "GET /api/workouts/": () =>
        json([
          summary({ id: 3, title: "Pull Day", created: today.toISOString(), completed_at: today.toISOString(), actual_minutes: 41 }),
        ]),
    });
    renderApp("/");

    const last = await screen.findByRole("link", { name: /Pull Day/ });
    expect(last).toHaveAttribute("href", "/workouts/3");
    expect(screen.getByText("1-week streak")).toBeInTheDocument();
    expect(screen.getByText("41")).toBeInTheDocument();
  });
});
