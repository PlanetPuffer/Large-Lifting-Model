import type { Experience, Gender, Profile, ProfileUpdate, WorkoutType } from "@/lib/types";

/** The profile as form state: every input holds a string, and "" means not set. */
export type ProfileDraft = {
  first_name: string;
  last_name: string;
  date_of_birth: string;
  gender: Gender | "";
  height_cm: string;
  weight_kg: string;
  experience: Experience | "";
  favourite_type: WorkoutType | "";
  goal: string;
  injuries: string;
  notes: string;
};

export type DraftErrors = Partial<Record<keyof ProfileDraft, string>>;

export function toDraft(profile: Profile): ProfileDraft {
  return {
    first_name: profile.first_name,
    last_name: profile.last_name,
    date_of_birth: profile.date_of_birth ?? "",
    gender: profile.gender ?? "",
    height_cm: profile.height_cm?.toString() ?? "",
    weight_kg: profile.weight_kg?.toString() ?? "",
    experience: profile.experience ?? "",
    favourite_type: profile.favourite_type ?? "",
    goal: profile.goal,
    injuries: profile.injuries,
    notes: profile.notes,
  };
}

const orNull = <T extends string>(value: T | "") => (value === "" ? null : value);
const numberOrNull = (value: string) => (value.trim() === "" ? null : Number(value));

export function toUpdate(draft: ProfileDraft): ProfileUpdate {
  return {
    first_name: draft.first_name.trim(),
    last_name: draft.last_name.trim(),
    date_of_birth: orNull(draft.date_of_birth),
    gender: orNull(draft.gender),
    height_cm: numberOrNull(draft.height_cm),
    weight_kg: numberOrNull(draft.weight_kg),
    experience: orNull(draft.experience),
    favourite_type: orNull(draft.favourite_type),
    goal: draft.goal.trim(),
    injuries: draft.injuries.trim(),
    notes: draft.notes.trim(),
  };
}

/** Experience and a favourite type are what the API counts as onboarded, so both are required. */
export function requiredErrors(draft: ProfileDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.experience) errors.experience = "Pick your experience level.";
  if (!draft.favourite_type) errors.favourite_type = "Pick the kind of training you enjoy most.";
  return errors;
}
