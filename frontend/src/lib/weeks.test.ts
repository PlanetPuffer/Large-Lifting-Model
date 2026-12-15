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

describe("week boundaries", () => {
  it("puts Sunday 23:59 and Monday 00:00 in different weeks", () => {
    const sunday = new Date(2026, 11, 13, 23, 59).toISOString();
    const monday = new Date(2026, 11, 14, 0, 0).toISOString();
    const weeks = weeklyTotals([summary({ completed_at: sunday }), summary({ completed_at: monday })], NOW);
    expect(weeks.map((week) => week.count).slice(-2)).toEqual([1, 1]);
  });

  it("keeps weeks a calendar week apart across a daylight saving change", () => {
    // Clocks went back on Sunday 1 November 2026 in this zone, so that week is 169 hours long.
    expect(new Date(2026, 10, 2).getTimezoneOffset()).not.toBe(new Date(2026, 9, 26).getTimezoneOffset());
    const weeks = weeklyTotals(
      [
        summary({ completed_at: new Date(2026, 10, 1, 23, 30).toISOString() }),
        summary({ completed_at: new Date(2026, 10, 2, 0, 30).toISOString() }),
      ],
      new Date(2026, 10, 4, 12),
    );
    expect(weeks.every((week) => week.start.getDay() === 1 && week.start.getHours() === 0)).toBe(true);
    expect(weeks.at(-2)!.start).toEqual(new Date(2026, 9, 26));
    expect(weeks.at(-1)!.start).toEqual(new Date(2026, 10, 2));
    expect(weeks.map((week) => week.count).slice(-2)).toEqual([1, 1]);
  });

  it("counts a streak across the spring change", () => {
    // Clocks went forward on Sunday 8 March 2026.
    const done = [new Date(2026, 2, 9, 7), new Date(2026, 2, 4, 7)].map((date) => summary({ completed_at: date.toISOString() }));
    expect(weekStreak(done, new Date(2026, 2, 10, 12))).toBe(2);
  });
});
