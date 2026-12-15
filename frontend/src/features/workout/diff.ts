import type { Exercise, Section, Version } from "@/lib/types";

export type Change = "added" | "removed" | "changed" | "same";
export type Row = { exercise: Exercise; change: Change; was?: Exercise };
export type SectionDiff = { section: Section; before: Row[]; after: Row[] };

const SECTION_ORDER: Section[] = ["warmup", "main", "cooldown"];
// A renamed exercise reads as one removed and one added: names are the only identity rewrites keep.
const COMPARED: (keyof Exercise)[] = ["sets", "reps", "duration_seconds", "rest_seconds", "cue"];

const keyOf = (exercise: Exercise) => exercise.name.trim().toLowerCase();
const differs = (a: Exercise, b: Exercise) => COMPARED.some((field) => a[field] !== b[field]);

/** Pairs exercises by name within each section; a repeated name pairs with its next unused twin. */
function pair(from: Exercise[], to: Exercise[]) {
  const pool = new Map<string, Exercise[]>();
  for (const exercise of to) pool.set(keyOf(exercise), [...(pool.get(keyOf(exercise)) ?? []), exercise]);
  return new Map(from.map((exercise) => [exercise, pool.get(keyOf(exercise))?.shift()]));
}

function rows(from: Exercise[], to: Exercise[], missing: "added" | "removed"): Row[] {
  const matches = pair(from, to);
  return from.map((exercise) => {
    const match = matches.get(exercise);
    if (!match) return { exercise, change: missing };
    if (!differs(exercise, match)) return { exercise, change: "same" };
    // Only the new side says what it was; the old side just flags the change.
    return missing === "added" ? { exercise, change: "changed", was: match } : { exercise, change: "changed" };
  });
}

export function diffVersions(before: Version, after: Version) {
  const sections: SectionDiff[] = SECTION_ORDER.map((section) => {
    const old = before.exercises.filter((exercise) => exercise.section === section);
    const next = after.exercises.filter((exercise) => exercise.section === section);
    return { section, before: rows(old, next, "removed"), after: rows(next, old, "added") };
  }).filter((section) => section.before.length > 0 || section.after.length > 0);

  const count = (side: "before" | "after", change: Change) =>
    sections.reduce((total, section) => total + section[side].filter((row) => row.change === change).length, 0);

  return {
    sections,
    counts: { added: count("after", "added"), removed: count("before", "removed"), changed: count("after", "changed") },
  };
}
