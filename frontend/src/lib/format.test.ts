import { describe, expect, it } from "vitest";
import { ageFrom, doseOf, initials, relativeDay } from "./format";

it("counts whole years up to the birthday", () => {
  const today = new Date(2026, 2, 11);
  expect(ageFrom("1994-03-12", today)).toBe(31);
  expect(ageFrom("1994-03-11", today)).toBe(32);
  expect(ageFrom(null, today)).toBeNull();
});

it("builds initials from names, falling back to the email", () => {
  expect(initials("alex", "rivera")).toBe("AR");
  expect(initials("", "", "sam@example.com")).toBe("S");
});

describe("doseOf", () => {
  const dose = (sets: number | null, reps: string | null, duration_seconds: number | null) =>
    doseOf({ sets, reps, duration_seconds });

  it("splits sets, reps and a trailing note", () => {
    expect(dose(3, "10", null)).toEqual({ sets: 3, amount: "10", note: null });
    expect(dose(3, "12 each side", null)).toEqual({ sets: 3, amount: "12", note: "each side" });
    expect(dose(2, "12 - 15", null)).toEqual({ sets: 2, amount: "12-15", note: null });
    expect(dose(3, "AMRAP", null)).toEqual({ sets: 3, amount: "AMRAP", note: null });
  });

  it("shows timed work as a duration, hiding a single set", () => {
    expect(dose(1, null, 120)).toEqual({ sets: null, amount: "2:00", note: null });
    expect(dose(5, null, 45)).toEqual({ sets: 5, amount: "45s", note: null });
    expect(dose(1, "each side", 40)).toEqual({ sets: null, amount: "40s", note: "each side" });
  });

  it("falls back to a set count", () => {
    expect(dose(4, null, null)).toEqual({ sets: null, amount: "4 sets", note: null });
    expect(dose(null, null, null)).toEqual({ sets: null, amount: null, note: null });
  });
});

describe("relativeDay", () => {
  const now = new Date(2026, 11, 15, 12);
  it("names recent days and dates older ones", () => {
    expect(relativeDay(new Date(2026, 11, 15, 8).toISOString(), now)).toBe("Today");
    expect(relativeDay(new Date(2026, 11, 14, 23).toISOString(), now)).toBe("Yesterday");
    expect(relativeDay(new Date(2026, 11, 12, 8).toISOString(), now)).toBe("3 days ago");
    expect(relativeDay(new Date(2026, 10, 2, 8).toISOString(), now)).not.toMatch(/ago|day/);
  });
});
