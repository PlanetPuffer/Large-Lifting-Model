import { describe, expect, it } from "vitest";
import { summary } from "@/test/fixtures";
import { thisWeek, typeSplit, weekStart, weekStreak, weeklyTotals } from "./weeks";

// A Tuesday. Local times keep the assertions independent of the machine's time zone.
const NOW = new Date(2026, 11, 15, 12);
const at = (month: number, day: number, hour = 18) => new Date(2026, month, day, hour).toISOString();

describe("weekStart", () => {
  it("is the Monday of the ISO week, Sunday included", () => {
    expect(weekStart(new Date(2026, 11, 15))).toEqual(new Date(2026, 11, 14));
    expect(weekStart(new Date(2026, 11, 20, 23))).toEqual(new Date(2026, 11, 14));
    expect(weekStart(new Date(2026, 11, 14, 0, 30))).toEqual(new Date(2026, 11, 14));
  });
});

describe("weeklyTotals", () => {
  it("returns eight empty weeks, oldest first, when there is no data", () => {
    const weeks = weeklyTotals([], NOW);
    expect(weeks).toHaveLength(8);
    expect(weeks[0].start).toEqual(new Date(2026, 9, 26));
    expect(weeks[7].start).toEqual(new Date(2026, 11, 14));
    expect(weeks.every((week) => week.count === 0 && week.minutes === 0)).toBe(true);
  });

  it("counts completed workouts by the week they were done in, with actual minutes when logged", () => {
    const weeks = weeklyTotals(
      [
        summary({ completed_at: at(11, 14), actual_minutes: 52 }),
        summary({ completed_at: at(11, 13), actual_minutes: null, length_minutes: 30 }),
        summary({ completed_at: at(11, 6), actual_minutes: 40 }),
        summary({ completed_at: null }),
        summary({ completed_at: at(9, 20) }),
      ],
      NOW,
    );
    expect(weeks.map((week) => week.count)).toEqual([0, 0, 0, 0, 0, 1, 1, 1]);
    expect(weeks.map((week) => week.minutes)).toEqual([0, 0, 0, 0, 0, 40, 30, 52]);
  });
});

describe("typeSplit", () => {
  it("counts completed workouts in the window by type, most frequent first", () => {
    const split = typeSplit(
      [
        summary({ workout_type: "yoga", completed_at: at(11, 1) }),
        summary({ workout_type: "strength", completed_at: at(11, 2) }),
        summary({ workout_type: "strength", completed_at: at(11, 3) }),
        summary({ workout_type: "cardio", completed_at: null }),
        summary({ workout_type: "hiit", completed_at: at(8, 1) }),
      ],
      NOW,
    );
    expect(split).toEqual([
      { type: "strength", count: 2 },
      { type: "yoga", count: 1 },
    ]);
  });
});

describe("weekStreak", () => {
  it("counts back through consecutive weeks with a workout", () => {
    const done = [at(11, 14), at(11, 9), at(11, 1), at(10, 18)].map((completed_at) => summary({ completed_at }));
    expect(weekStreak(done, NOW)).toBe(3);
  });

  it("doesn't break on a week that hasn't had a workout yet", () => {
    expect(weekStreak([summary({ completed_at: at(11, 9) })], NOW)).toBe(1);
  });

  it("is zero when the last workout was more than a week ago", () => {
    expect(weekStreak([summary({ completed_at: at(10, 30) })], NOW)).toBe(0);
    expect(weekStreak([], NOW)).toBe(0);
  });
});

describe("thisWeek", () => {
  it("marks each day of the current week", () => {
    const days = thisWeek([summary({ completed_at: at(11, 14) })], NOW);
    expect(days.map((day) => day.count)).toEqual([1, 0, 0, 0, 0, 0, 0]);
    expect(days.findIndex((day) => day.today)).toBe(1);
  });
});
