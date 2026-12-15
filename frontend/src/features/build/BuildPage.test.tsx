import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PROFILE, RECOMMENDATION, WORKOUT } from "@/test/fixtures";
import { bodyOf, detail, json, mockFetch } from "@/test/http";
import { renderApp, signIn } from "@/test/render";

const BASE = {
  "GET /api/me/": () => json(PROFILE),
  "GET /api/workouts/": () => json([]),
  "GET /api/recommendation/": () => json(RECOMMENDATION),
  "GET /api/workouts/42/": () => json(WORKOUT),
};

describe("build", () => {
  it("starts from the profile and sends the chosen workout", async () => {
    signIn();
    const sent: unknown[] = [];
    mockFetch({
      ...BASE,
      "POST /api/workouts/": (init) => {
        sent.push(bodyOf(init));
        return json(WORKOUT, 201);
      },
    });
    const { user, router } = renderApp("/build");

    expect(await screen.findByRole("radio", { name: "Strength" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Medium" })).toBeChecked();
    expect(screen.getByLabelText("Length")).toHaveValue("45");

    await user.click(screen.getByRole("radio", { name: "HIIT" }));
    await user.click(screen.getByRole("radio", { name: "Hard" }));
    await user.click(screen.getByRole("button", { name: "30 min" }));
    await user.click(screen.getByRole("radio", { name: /Bodyweight/ }));
    await user.click(screen.getByRole("button", { name: "Full body" }));
    await user.click(screen.getByRole("button", { name: /More options/ }));
    await user.type(screen.getByLabelText(/Skip/), "  burpees ");
    await user.click(screen.getByRole("button", { name: "Build workout" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/workouts/42"));
    expect(sent).toEqual([
      {
        length_minutes: 30,
        difficulty: "hard",
        workout_type: "hiit",
        target_area: "Full body",
        equipment: "bodyweight",
        include: "",
        exclude: "burpees",
        notes: "",
      },
    ]);
  });

  it("shows the server's field errors and focuses the first", async () => {
    signIn();
    mockFetch({
      ...BASE,
      "POST /api/workouts/": () => json({ notes: ["Ensure this field has no more than 500 characters."] }, 400),
    });
    const { user } = renderApp("/build");

    await user.click(await screen.findByRole("button", { name: "Build workout" }));

    const notes = await screen.findByLabelText(/Notes for the coach/);
    await waitFor(() => expect(notes).toHaveFocus());
    expect(notes).toHaveAccessibleDescription("Ensure this field has no more than 500 characters.");
    expect(screen.getByText("Check the form")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  });

  it("keeps the form when the coach fails, and tries again", async () => {
    signIn();
    let attempts = 0;
    const sent: unknown[] = [];
    mockFetch({
      ...BASE,
      "POST /api/workouts/": (init) => {
        sent.push(bodyOf(init));
        attempts += 1;
        return attempts === 1 ? detail(502, "The coach couldn't build a workout right now. Try again.") : json(WORKOUT, 201);
      },
    });
    const { user, router } = renderApp("/build");

    await user.click(await screen.findByRole("radio", { name: "Yoga" }));
    await user.type(screen.getByRole("textbox", { name: /^Focus/ }), "hips");
    await user.click(screen.getByRole("button", { name: "Build workout" }));

    expect(await screen.findByText("Couldn't build that one")).toBeInTheDocument();
    expect(screen.getByText("The coach couldn't build a workout right now. Try again.")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Yoga" })).toBeChecked();
    expect(screen.getByRole("textbox", { name: /^Focus/ })).toHaveValue("hips");

    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/workouts/42"));
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual(sent[0]);
  });

  it("shows the coach at work while it builds", async () => {
    signIn();
    mockFetch({ ...BASE, "POST /api/workouts/": () => new Promise<Response>(() => {}) });
    const { user } = renderApp("/build");

    await user.click(await screen.findByRole("button", { name: "Build workout" }));

    expect(screen.getByRole("heading", { name: "Building your workout" })).toBeInTheDocument();
    // One steady announcement; the rotating lines are for sighted users only.
    expect(screen.getByRole("status")).toHaveTextContent(/^Building your workout$/);
    expect(screen.getByText("Reading your profile…").closest("[aria-hidden='true']")).not.toBeNull();
  });

  it("stays where the user went if the workout lands after they left", async () => {
    signIn();
    let finish: (response: Response) => void = () => {};
    mockFetch({
      ...BASE,
      "POST /api/workouts/": () => new Promise<Response>((resolve) => (finish = resolve)),
    });
    const { user, router } = renderApp("/build");

    await user.click(await screen.findByRole("button", { name: "Build workout" }));
    await user.click(screen.getAllByRole("link", { name: /History/ })[0]);
    await screen.findByRole("heading", { name: "History" });

    finish(json(WORKOUT, 201));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(router.state.location.pathname).toBe("/history");
  });
});
