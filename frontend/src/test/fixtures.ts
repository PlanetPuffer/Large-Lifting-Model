import type { Profile, TokenPair, User } from "@/lib/types";

export const USER: User = { id: 7, email: "alex@example.com", first_name: "Alex", last_name: "Rivera", is_guest: false };

export const TOKENS: TokenPair = { access: "access-1", refresh: "refresh-1", user: USER };

export const PROFILE: Profile = {
  first_name: "Alex",
  last_name: "Rivera",
  email: "alex@example.com",
  onboarded: true,
  date_of_birth: "1994-03-12",
  gender: "other",
  height_cm: 178,
  weight_kg: 76.5,
  experience: "intermediate",
  favourite_type: "strength",
  goal: "Squat 140 kg",
  injuries: "Left knee: no deep lunges",
  notes: "",
};

export const NEW_PROFILE: Profile = {
  first_name: "Sam",
  last_name: "",
  email: "sam@example.com",
  onboarded: false,
  date_of_birth: null,
  gender: null,
  height_cm: null,
  weight_kg: null,
  experience: null,
  favourite_type: null,
  goal: "",
  injuries: "",
  notes: "",
};
