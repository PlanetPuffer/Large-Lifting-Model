import type { Difficulty, Profile, WorkoutRequest } from "@/lib/types";

export type RequestErrors = Partial<Record<keyof WorkoutRequest, string>>;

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
