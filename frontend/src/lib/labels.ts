import type { Experience, Gender, WorkoutType } from "./types";

export const GENDERS: { value: Gender; label: string }[] = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "other", label: "Other" },
];

export const EXPERIENCE: { value: Experience; label: string; description: string }[] = [
  { value: "beginner", label: "Beginner", description: "New to structured training, or coming back after a long break." },
  { value: "intermediate", label: "Intermediate", description: "Training regularly for six months or more." },
  { value: "advanced", label: "Advanced", description: "Years of consistent, heavy training." },
];

export const WORKOUT_TYPES: { value: WorkoutType; label: string }[] = [
  { value: "strength", label: "Strength" },
  { value: "hypertrophy", label: "Hypertrophy" },
  { value: "cardio", label: "Cardio" },
  { value: "hiit", label: "HIIT" },
  { value: "circuit", label: "Circuit" },
  { value: "mobility", label: "Mobility" },
  { value: "yoga", label: "Yoga" },
];

export function labelOf<T extends string>(options: { value: T; label: string }[], value: T | null) {
  return options.find((option) => option.value === value)?.label ?? null;
}
