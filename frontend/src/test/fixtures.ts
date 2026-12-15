import type { Exercise, Profile, Recommendation, TokenPair, User, Version, Workout, WorkoutRequest, WorkoutSummary } from "@/lib/types";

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

export const REQUEST: WorkoutRequest = {
  length_minutes: 30,
  difficulty: "hard",
  workout_type: "hiit",
  target_area: "full body",
  equipment: "bodyweight",
  include: "",
  exclude: "",
  notes: "",
};

const exercise = (name: string, section: Exercise["section"], dose: Partial<Exercise> = {}): Exercise => ({
  name,
  section,
  sets: 5,
  reps: null,
  duration_seconds: 45,
  rest_seconds: 15,
  cue: `${name} cue`,
  ...dose,
});

export const V1: Version = {
  index: 0,
  title: "Full-Body HIIT",
  summary: "All-out intervals with short recoveries.",
  change_request: null,
  based_on: null,
  created: "2026-12-06T10:00:00Z",
  exercises: [
    exercise("Arm Circles", "warmup", { sets: 1, rest_seconds: null, duration_seconds: 30 }),
    exercise("Jump Squat", "main"),
    exercise("Step Jack", "main"),
    exercise("Push-Up", "main", { sets: 3, reps: "10", duration_seconds: null, rest_seconds: 60 }),
    exercise("Figure-Four Stretch", "cooldown", { sets: 1, reps: "each side", duration_seconds: 40, rest_seconds: null }),
  ],
};

export const V2: Version = {
  index: 1,
  title: "Low-Impact HIIT",
  summary: "Swapped the jumps for low-impact moves.",
  change_request: "No jumping",
  based_on: 0,
  created: "2026-12-06T10:02:00Z",
  exercises: [
    V1.exercises[0],
    exercise("Marching Knee Drive", "main"),
    V1.exercises[2],
    { ...V1.exercises[3], sets: 2 },
    V1.exercises[4],
  ],
};

export const WORKOUT: Workout = {
  id: 42,
  created: "2026-12-06T10:00:00Z",
  request: REQUEST,
  versions: [V1],
  selected_version: 0,
  completed_at: null,
  rating: null,
  comments: "",
  actual_minutes: null,
};

export function summary(overrides: Partial<WorkoutSummary> = {}): WorkoutSummary {
  return {
    id: 1,
    created: "2026-12-14T09:00:00Z",
    title: "Upper-Body Hypertrophy",
    workout_type: "hypertrophy",
    difficulty: "medium",
    length_minutes: 50,
    completed_at: "2026-12-14T10:00:00Z",
    rating: 4,
    actual_minutes: 52,
    ...overrides,
  };
}

export const RECOMMENDATION: Recommendation = {
  date: "2026-12-15",
  kind: "personal",
  headline: "Lower body hypertrophy, 45 minutes",
  reason: "You trained upper body yesterday, so today is legs.",
  request: {
    length_minutes: 45,
    difficulty: "hard",
    workout_type: "hypertrophy",
    target_area: "lower body",
    equipment: "full_gym",
    include: "",
    exclude: "",
    notes: "",
  },
};
