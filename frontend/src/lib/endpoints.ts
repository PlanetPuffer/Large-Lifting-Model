import { api } from "./api";
import { sessionStore } from "./session";
import type {
  AppConfig,
  Profile,
  ProfileUpdate,
  Recommendation,
  TokenPair,
  Workout,
  WorkoutRequest,
  WorkoutSummary,
  WorkoutUpdate,
} from "./types";

export const endpoints = {
  config: () => api<AppConfig>("/config/", { auth: false }),
  guestSignIn: () => api<TokenPair>("/auth/guest/", { method: "POST", auth: false }),
  googleSignIn: (credential: string) =>
    api<TokenPair>("/auth/google/", { method: "POST", json: { credential }, auth: false }),
  // Read at send time: if this call refreshes on a 401, the retry must revoke the rotated token.
  logout: () =>
    api<void>("/auth/logout/", { method: "POST", json: () => ({ refresh: sessionStore.get()?.refresh }) }),
  me: () => api<Profile>("/me/"),
  updateMe: (update: ProfileUpdate) => api<Profile>("/me/", { method: "PATCH", json: update }),
  deleteMe: () => api<void>("/me/", { method: "DELETE" }),
  recommendation: () => api<Recommendation>("/recommendation/"),
  workouts: () => api<WorkoutSummary[]>("/workouts/"),
  workout: (id: number) => api<Workout>(`/workouts/${id}/`),
  createWorkout: (request: WorkoutRequest) => api<Workout>("/workouts/", { method: "POST", json: request }),
  updateWorkout: (id: number, update: WorkoutUpdate) =>
    api<Workout>(`/workouts/${id}/`, { method: "PATCH", json: update }),
  deleteWorkout: (id: number) => api<void>(`/workouts/${id}/`, { method: "DELETE" }),
  adjustWorkout: (id: number, changeRequest: string) =>
    api<Workout>(`/workouts/${id}/adjust/`, { method: "POST", json: { change_request: changeRequest } }),
};
