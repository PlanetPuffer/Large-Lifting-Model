export type User = {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  is_guest: boolean;
};

export type TokenPair = { access: string; refresh: string; user: User };

export type Gender = "male" | "female" | "other";
export type Experience = "beginner" | "intermediate" | "advanced";
export type WorkoutType = "strength" | "hypertrophy" | "cardio" | "hiit" | "circuit" | "mobility" | "yoga";
export type Difficulty = "easy" | "medium" | "hard";
export type Equipment = "full_gym" | "dumbbells" | "bodyweight" | "home_basic";

export type Profile = {
  first_name: string;
  last_name: string;
  email: string;
  onboarded: boolean;
  date_of_birth: string | null;
  gender: Gender | null;
  height_cm: number | null;
  weight_kg: number | null;
  experience: Experience | null;
  favourite_type: WorkoutType | null;
  goal: string;
  injuries: string;
  notes: string;
};

export type ProfileUpdate = Partial<Omit<Profile, "email" | "onboarded">>;

export type Section = "warmup" | "main" | "cooldown";

export type Exercise = {
  name: string;
  section: Section;
  sets: number | null;
  reps: string | null;
  duration_seconds: number | null;
  rest_seconds: number | null;
  cue: string;
};

export type Version = {
  index: number;
  title: string;
  summary: string;
  exercises: Exercise[];
  change_request: string | null;
  /** The version this one was rewritten from; null for the original or when it wasn't recorded. */
  based_on: number | null;
  created: string;
};

export type WorkoutRequest = {
  length_minutes: number;
  difficulty: Difficulty;
  workout_type: WorkoutType;
  target_area: string;
  equipment: Equipment;
  include: string;
  exclude: string;
  notes: string;
};

export type Workout = {
  id: number;
  created: string;
  request: WorkoutRequest;
  versions: Version[];
  selected_version: number;
  completed_at: string | null;
  rating: number | null;
  comments: string;
  actual_minutes: number | null;
};

export type WorkoutSummary = {
  id: number;
  created: string;
  title: string;
  workout_type: WorkoutType;
  difficulty: Difficulty;
  length_minutes: number;
  completed_at: string | null;
  rating: number | null;
  actual_minutes: number | null;
};

export type Recommendation = {
  date: string;
  kind: "starter" | "personal";
  headline: string;
  reason: string;
  request: WorkoutRequest;
};

export type AppConfig = { demo_mode: boolean; google_client_id: string | null };

export type WorkoutUpdate = Partial<{
  selected_version: number;
  rating: number | null;
  comments: string;
  actual_minutes: number | null;
  completed: boolean;
}>;
