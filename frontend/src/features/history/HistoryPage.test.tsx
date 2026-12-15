import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PROFILE, summary } from "@/test/fixtures";
import { json, mockFetch } from "@/test/http";
import { renderApp, signIn } from "@/test/render";

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

function serve(workouts: ReturnType<typeof summary>[]) {
  mockFetch({ "GET /api/me/": () => json(PROFILE), "GET /api/workouts/": () => json(workouts) });
}

describe("history", () => {
  it("files workouts under the month they were done, newest first", async () => {
    signIn();
    const local = (month: number, day: number) => new Date(2026, month, day, 18).toISOString();
    serve([
      // Newest created first, as the API lists them; the last one was built in November but done in December.
      summary({ id: 3, title: "Rest Day Walk", created: local(11, 3), completed_at: null }),
      summary({ id: 1, title: "Early Run", created: local(10, 30), completed_at: local(10, 30) }),
      summary({ id: 2, title: "Late Logged Lift", created: local(10, 28), completed_at: local(11, 5) }),
    ]);
    renderApp("/history");

    const timeline = await screen.findByRole("region", { name: "All workouts" });
    const months = within(timeline).getAllByRole("heading", { level: 3 });
    expect(months.map((month) => month.textContent)).toEqual(["December 2026", "November 2026"]);
    expect(within(timeline).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/workouts/2",
      "/workouts/3",
      "/workouts/1",
    ]);
  });

  it("invites a first workout when there's nothing yet", async () => {
    signIn();
    serve([]);
    renderApp("/history");

    expect(await screen.findByRole("heading", { name: "No workouts yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Build a workout/ })).toHaveAttribute("href", "/build");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("draws empty charts when nothing recent was completed", async () => {
    signIn();
    serve([summary({ id: 1, title: "Old Strength", created: daysAgo(120), completed_at: daysAgo(120) })]);
    renderApp("/history");

    const workouts = await screen.findByRole("table", { name: "Workouts per week, last 8 weeks" });
    const counts = within(workouts).getAllByRole("cell").map((cell) => cell.textContent);
    expect(counts).toEqual(["0", "0", "0", "0", "0", "0", "0", "0"]);
    expect(screen.getByText("Nothing completed in the last 8 weeks")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Old Strength/ })).toBeInTheDocument();
  });

  it("charts completed workouts and filters the timeline", async () => {
    signIn();
    serve([
      summary({ id: 1, title: "Pull Day", workout_type: "strength", created: daysAgo(1), completed_at: null }),
      summary({ id: 2, title: "Hill Sprints", workout_type: "hiit", created: daysAgo(15), completed_at: daysAgo(15), actual_minutes: 25 }),
      summary({ id: 3, title: "Push Day", workout_type: "strength", created: daysAgo(16), completed_at: daysAgo(16), actual_minutes: null, length_minutes: 50 }),
    ]);
    const { user } = renderApp("/history");

    expect(await screen.findByText("2 of 3 workouts done, 75 minutes trained in all.")).toBeInTheDocument();
    const minutes = screen.getByRole("table", { name: "Minutes per week, last 8 weeks" });
    const total = within(minutes)
      .getAllByRole("cell")
      .reduce((sum, cell) => sum + Number(cell.textContent), 0);
    expect(total).toBe(75);
    const types = screen.getByRole("table", { name: "Completed workouts by type, last 8 weeks" });
    expect(within(types).getAllByRole("row").slice(1).map((row) => row.textContent).sort()).toEqual(["HIIT1", "Strength1"]);

    const timeline = screen.getByRole("region", { name: "All workouts" });
    expect(within(timeline).getAllByRole("link")).toHaveLength(3);

    await user.click(within(timeline).getByRole("button", { name: "Not done" }));
    expect(within(timeline).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/workouts/1"]);

    await user.selectOptions(within(timeline).getByLabelText("Type"), "hiit");
    expect(within(timeline).getByText("No workouts match these filters.")).toBeInTheDocument();

    await user.click(within(timeline).getByRole("button", { name: "Clear filters" }));
    expect(within(timeline).getAllByRole("link")).toHaveLength(3);
  });
});
