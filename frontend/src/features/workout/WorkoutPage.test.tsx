import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Workout } from "@/lib/types";
import { PROFILE, V1, V2, WORKOUT } from "@/test/fixtures";
import { bodyOf, calls, json, mockFetch, noContent } from "@/test/http";
import { renderApp, signIn } from "@/test/render";

/** A tiny in-memory API for one workout, so each request sees the previous one's effect. */
function serve(initial: Workout) {
  let workout = initial;
  const sent: unknown[] = [];
  const fetch = mockFetch({
    "GET /api/me/": () => json(PROFILE),
    "GET /api/workouts/": () => json([]),
    "GET /api/recommendation/": () => json({}),
    [`GET /api/workouts/${initial.id}/`]: () => json(workout),
    [`PATCH /api/workouts/${initial.id}/`]: (init) => {
      const change = bodyOf(init);
      sent.push(change);
      const { completed, ...rest } = change;
      workout = { ...workout, ...rest };
      if (completed !== undefined) workout.completed_at = completed ? "2026-12-06T11:00:00Z" : null;
      return json(workout);
    },
    [`POST /api/workouts/${initial.id}/adjust/`]: (init) => {
      const { change_request } = bodyOf(init);
      sent.push({ change_request });
      const index = workout.versions.length;
      const rewrite = { ...V2, index, change_request, based_on: workout.selected_version };
      workout = { ...workout, versions: [...workout.versions, rewrite], selected_version: index };
      return json(workout);
    },
    [`DELETE /api/workouts/${initial.id}/`]: () => noContent(),
  });
  return { fetch, sent };
}

describe("workout page", () => {
  it("shows the selected version's exercises by section", async () => {
    signIn();
    serve(WORKOUT);
    renderApp("/workouts/42");

    expect(await screen.findByRole("heading", { level: 1, name: "Full-Body HIIT" })).toBeInTheDocument();
    const main = screen.getByRole("region", { name: "Main" });
    expect(within(main).getAllByRole("listitem")).toHaveLength(3);
    expect(within(main).getByText("Push-Up")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Cool-down" })).getByText("each side")).toBeInTheDocument();
    expect(screen.queryByLabelText("Version")).not.toBeInTheDocument();
  });

  it("rewrites the workout, compares the versions and goes back", async () => {
    signIn();
    const { sent } = serve(WORKOUT);
    const { user } = renderApp("/workouts/42");

    await user.click(await screen.findByRole("button", { name: "No jumping" }));
    expect(screen.getByLabelText("What should change?")).toHaveValue("No jumping");
    await user.click(screen.getByRole("button", { name: "Rewrite" }));

    const compare = await screen.findByRole("region", { name: "“No jumping”" });
    expect(sent).toEqual([{ change_request: "No jumping" }]);
    expect(within(compare).getByText("v2")).toBeInTheDocument();
    expect(within(compare).getByText(/Rewritten from v1/)).toBeInTheDocument();

    // Something was removed, so phones open on the Before tab.
    expect(screen.getByRole("tab", { name: "Before · v1" })).toHaveAttribute("aria-selected", "true");
    const before = screen.getByRole("tabpanel", { name: "Before · v1" });
    const after = screen.getByRole("tabpanel", { name: "After · v2" });
    expect(rowOf(before, "Jump Squat")).toHaveTextContent("Removed");
    expect(rowOf(after, "Marching Knee Drive")).toHaveTextContent("New");
    expect(rowOf(after, "Push-Up")).toHaveTextContent("Changed");
    expect(rowOf(after, "Push-Up")).toHaveTextContent("Was 3×10, rest 1:00");
    expect(rowOf(after, "Step Jack")).not.toHaveTextContent(/New|Removed|Changed/);

    await user.click(within(compare).getByRole("button", { name: "Go back to v1" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Full-Body HIIT" })).toBeInTheDocument();
    expect(sent.at(-1)).toEqual({ selected_version: 0 });
    expect(screen.queryByRole("region", { name: "“No jumping”" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Version")).toHaveValue("0");
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
  });

  it("compares a rewrite with the version it was made from, not the one before it", async () => {
    signIn();
    const { sent } = serve({ ...WORKOUT, versions: [V1, V2], selected_version: 1 });
    const { user } = renderApp("/workouts/42");

    await user.selectOptions(await screen.findByLabelText("Version"), "0");
    await waitFor(() => expect(sent).toEqual([{ selected_version: 0 }]));
    await user.type(screen.getByLabelText("What should change?"), "Harder");
    await user.click(screen.getByRole("button", { name: "Rewrite" }));

    const compare = await screen.findByRole("region", { name: "“Harder”" });
    expect(within(compare).getByText(/Rewritten from v1/)).toBeInTheDocument();
    await user.click(within(compare).getByRole("button", { name: "Keep new" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();

    // The same holds when the comparison is opened later from the version picker.
    await user.selectOptions(screen.getByLabelText("Version"), "1");
    await waitFor(() => expect(screen.getByLabelText("Version")).toHaveValue("1"));
    await user.selectOptions(screen.getByLabelText("Version"), "2");
    await user.click(await screen.findByRole("button", { name: "Compare" }));
    expect(screen.getByText(/Rewritten from v1/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go back to v1" })).toBeInTheDocument();
  });

  it("offers no comparison when a rewrite's parent wasn't recorded", async () => {
    signIn();
    serve({ ...WORKOUT, versions: [V1, { ...V2, based_on: null }], selected_version: 1 });
    renderApp("/workouts/42");

    expect(await screen.findByLabelText("Version")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Compare" })).not.toBeInTheDocument();
  });

  it("opens on the After tab and notes cue changes when nothing was removed", async () => {
    signIn();
    const cued = { ...V1, index: 1, based_on: 0, change_request: "Go easy on my shoulder" };
    cued.exercises = V1.exercises.map((exercise) =>
      exercise.name === "Push-Up" ? { ...exercise, cue: "Hands a little wider, elbows tucked." } : exercise,
    );
    serve({ ...WORKOUT, versions: [V1, cued], selected_version: 1 });
    const { user } = renderApp("/workouts/42");

    await user.click(await screen.findByRole("button", { name: "Compare" }));

    expect(screen.getByRole("tab", { name: "After · v2" })).toHaveAttribute("aria-selected", "true");
    const after = screen.getByRole("tabpanel", { name: "After · v2" });
    expect(rowOf(after, "Push-Up")).toHaveTextContent("Changed");
    expect(rowOf(after, "Push-Up")).toHaveTextContent("New cue");
    expect(rowOf(after, "Push-Up")).not.toHaveTextContent("Was");
  });

  it("stays where the user went if a rewrite lands after they left", async () => {
    signIn();
    let finish: (response: Response) => void = () => {};
    mockFetch({
      "GET /api/me/": () => json(PROFILE),
      "GET /api/workouts/": () => json([]),
      "GET /api/workouts/42/": () => json(WORKOUT),
      "POST /api/workouts/42/adjust/": () => new Promise<Response>((resolve) => (finish = resolve)),
    });
    const { user, router } = renderApp("/workouts/42");

    await user.click(await screen.findByRole("button", { name: "Shorter" }));
    await user.click(screen.getByRole("button", { name: "Rewrite" }));
    await user.click(screen.getAllByRole("link", { name: "History" })[0]);
    await screen.findByRole("heading", { name: "History" });

    finish(json({ ...WORKOUT, versions: [V1, V2], selected_version: 1 }));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(router.state.location.pathname).toBe("/history");
    expect(router.state.location.search).toBe("");
  });

  it("logs the workout and can undo it", async () => {
    signIn();
    const { sent } = serve(WORKOUT);
    const { user } = renderApp("/workouts/42");

    await user.click(await screen.findByRole("button", { name: "Log workout" }));
    const dialog = screen.getByRole("dialog", { name: "Log workout" });
    const minutes = within(dialog).getByLabelText("Time taken");
    expect(minutes).toHaveValue(30);

    await user.click(within(dialog).getByRole("radio", { name: "4 stars" }));
    await user.clear(minutes);
    await user.type(minutes, "0");
    await user.click(within(dialog).getByRole("button", { name: "Log workout" }));
    expect(within(dialog).getByText("Enter whole minutes, from 1 to 600.")).toBeInTheDocument();
    expect(sent).toEqual([]);

    await user.clear(minutes);
    await user.type(minutes, "34");
    await user.type(within(dialog).getByLabelText(/Notes/), "  Lungs on fire  ");
    await user.click(within(dialog).getByRole("button", { name: "Log workout" }));

    expect(await screen.findByText("Workout logged")).toBeInTheDocument();
    expect(sent).toEqual([{ completed: true, rating: 4, actual_minutes: 34, comments: "Lungs on fire" }]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
    const log = screen.getByRole("region", { name: "Your log" });
    expect(within(log).getByText("34")).toBeInTheDocument();
    expect(within(log).getByRole("img", { name: "Rated 4 out of 5" })).toBeInTheDocument();
    expect(within(log).getByText("Lungs on fire")).toBeInTheDocument();

    await user.click(within(log).getByRole("button", { name: "Mark not done" }));
    expect(await screen.findByText("Marked as not done")).toBeInTheDocument();
    expect(sent.at(-1)).toEqual({ completed: false });
    expect(screen.getByRole("button", { name: "Log workout" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
  });

  it("clears a rating from the keyboard", async () => {
    signIn();
    const { sent } = serve({ ...WORKOUT, completed_at: "2026-12-06T11:00:00Z", rating: 3, actual_minutes: 30 });
    const { user } = renderApp("/workouts/42");

    await user.click(await screen.findByRole("button", { name: "Edit log" }));
    const dialog = screen.getByRole("dialog", { name: "Edit your log" });
    expect(within(dialog).getByRole("radio", { name: "3 stars" })).toBeChecked();

    within(dialog).getByRole("button", { name: "Clear rating" }).focus();
    await user.keyboard("{Enter}");
    expect(within(dialog).getByRole("radio", { name: "1 star" })).toHaveFocus();
    expect(within(dialog).queryByRole("radio", { checked: true })).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(sent).toEqual([{ completed: true, rating: null, actual_minutes: 30, comments: "" }]));
  });

  it("deletes after confirming", async () => {
    signIn();
    const { fetch } = serve(WORKOUT);
    const { user, router } = renderApp("/workouts/42");

    await user.click(await screen.findByRole("button", { name: "Delete workout" }));
    const dialog = screen.getByRole("dialog", { name: "Delete this workout?" });
    await user.click(within(dialog).getByRole("button", { name: "Delete workout" }));

    expect(await screen.findByText("Workout deleted")).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe("/history"));
    expect(calls(fetch).filter((call) => call.includes("/42/"))).toEqual(["GET /api/workouts/42/", "DELETE /api/workouts/42/"]);
  });

  it("shows not found for a missing workout", async () => {
    signIn();
    mockFetch({
      "GET /api/me/": () => json(PROFILE),
      "GET /api/workouts/9/": () => json({ detail: "Not found." }, 404),
    });
    renderApp("/workouts/9");

    expect(await screen.findByRole("heading", { name: "Nothing on this rack" })).toBeInTheDocument();
  });
});

function rowOf(panel: HTMLElement, name: string) {
  return within(panel).getByText(name).closest("li")!;
}
