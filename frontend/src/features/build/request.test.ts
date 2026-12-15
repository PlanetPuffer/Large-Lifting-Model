import { expect, it } from "vitest";
import { readPrefill } from "./request";

it("keeps known fields and snaps the length onto the slider", () => {
  expect(
    readPrefill({
      length_minutes: 47,
      difficulty: "hard",
      workout_type: "yoga",
      equipment: "dumbbells",
      target_area: "hips",
      notes: "x".repeat(600),
      extra: "ignored",
    }),
  ).toEqual({
    length_minutes: 45,
    difficulty: "hard",
    workout_type: "yoga",
    equipment: "dumbbells",
    target_area: "hips",
    notes: "x".repeat(500),
  });
  expect(readPrefill({ length_minutes: 3 })).toEqual({ length_minutes: 10 });
  expect(readPrefill({ length_minutes: 400 })).toEqual({ length_minutes: 120 });
});

it("drops values the form can't show", () => {
  expect(readPrefill({ difficulty: "brutal", workout_type: 4, length_minutes: Number.NaN })).toBeNull();
  expect(readPrefill("lower body")).toBeNull();
  expect(readPrefill(undefined)).toBeNull();
});
