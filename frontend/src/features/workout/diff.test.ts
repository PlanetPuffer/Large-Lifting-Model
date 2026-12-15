import { expect, it } from "vitest";
import type { Exercise } from "@/lib/types";
import { V1, V2 } from "@/test/fixtures";
import { diffVersions } from "./diff";

const changes = (rows: { exercise: Exercise; change: string }[]) => rows.map((row) => `${row.exercise.name}: ${row.change}`);

it("pairs exercises by name within a section and tallies the changes", () => {
  const { sections, counts } = diffVersions(V1, V2);
  const main = sections.find((section) => section.section === "main")!;

  expect(changes(main.before)).toEqual(["Jump Squat: removed", "Step Jack: same", "Push-Up: changed"]);
  expect(changes(main.after)).toEqual(["Marching Knee Drive: added", "Step Jack: same", "Push-Up: changed"]);
  expect(main.after[2].was).toBe(V1.exercises[3]);
  expect(counts).toEqual({ added: 1, removed: 1, changed: 1 });
});

it("treats a move to another section as a removal and an addition", () => {
  const moved = { ...V1, exercises: V1.exercises.map((exercise) => (exercise.name === "Arm Circles" ? { ...exercise, section: "main" as const } : exercise)) };
  const { counts, sections } = diffVersions(V1, moved);
  expect(counts).toEqual({ added: 1, removed: 1, changed: 0 });
  expect(sections.map((section) => section.section)).toEqual(["warmup", "main", "cooldown"]);
});

it("pairs a repeated exercise with its next unused twin", () => {
  const twice = (sets: number) => ({ ...V1.exercises[3], sets });
  const before = { ...V1, exercises: [twice(3), twice(3)] };
  const after = { ...V1, exercises: [twice(3), twice(2)] };
  expect(changes(diffVersions(before, after).sections[0].after)).toEqual(["Push-Up: same", "Push-Up: changed"]);
});

it("counts a rewritten cue as a change", () => {
  const recued = { ...V1, exercises: V1.exercises.map((exercise, index) => (index === 1 ? { ...exercise, cue: "Land softly." } : exercise)) };
  const { counts, sections } = diffVersions(V1, recued);
  expect(counts).toEqual({ added: 0, removed: 0, changed: 1 });
  expect(sections[1].after[0]).toMatchObject({ change: "changed", was: V1.exercises[1] });
});
