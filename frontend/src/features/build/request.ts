import { DIFFICULTIES, EQUIPMENT, WORKOUT_TYPES } from "@/lib/labels";
import type { Difficulty, Profile, WorkoutRequest } from "@/lib/types";

export type RequestErrors = Partial<Record<keyof WorkoutRequest, string>>;

export const LENGTH = { min: 10, max: 120, step: 5 } as const;

const TEXT_LIMITS = { target_area: 100, include: 500, exclude: 500, notes: 500 } as const;

const BY_EXPERIENCE: Record<NonNullable<Profile["experience"]>, Difficulty> = {
  beginner: "easy",
  intermediate: "medium",
  advanced: "hard",
};

export function defaultRequest(profile: Profile | undefined): WorkoutRequest {
  return {
    length_minutes: 45,
    difficulty: profile?.experience ? BY_EXPERIENCE[profile.experience] : "medium",
    workout_type: profile?.favourite_type ?? "strength",
    target_area: "",
    equipment: "full_gym",
    include: "",
    exclude: "",
    notes: "",
  };
}

export function cleanRequest(draft: WorkoutRequest): WorkoutRequest {
  return {
    ...draft,
    target_area: draft.target_area.trim(),
    include: draft.include.trim(),
    exclude: draft.exclude.trim(),
    notes: draft.notes.trim(),
  };
}

/** Keeps only the fields of an incoming request that the form can show, with the length on a slider step. */
export function readPrefill(value: unknown): Partial<WorkoutRequest> | null {
  if (typeof value !== "object" || value === null) return null;
  const input = value as Record<string, unknown>;
  const prefill: Partial<WorkoutRequest> = {};
  const oneOf = <T extends string>(options: { value: T }[], raw: unknown) =>
    options.find((option) => option.value === raw)?.value;

  if (typeof input.length_minutes === "number" && Number.isFinite(input.length_minutes)) {
    const snapped = Math.round(input.length_minutes / LENGTH.step) * LENGTH.step;
    prefill.length_minutes = Math.min(LENGTH.max, Math.max(LENGTH.min, snapped));
  }
  const difficulty = oneOf(DIFFICULTIES, input.difficulty);
  if (difficulty) prefill.difficulty = difficulty;
  const type = oneOf(WORKOUT_TYPES, input.workout_type);
  if (type) prefill.workout_type = type;
  const equipment = oneOf(EQUIPMENT, input.equipment);
  if (equipment) prefill.equipment = equipment;
  for (const [field, limit] of Object.entries(TEXT_LIMITS) as [keyof typeof TEXT_LIMITS, number][]) {
    const text = input[field];
    if (typeof text === "string") prefill[field] = text.slice(0, limit);
  }
  return Object.keys(prefill).length > 0 ? prefill : null;
}
