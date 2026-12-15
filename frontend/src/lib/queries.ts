import { useQuery, type QueryClient } from "@tanstack/react-query";
import { endpoints } from "./endpoints";
import type { Workout } from "./types";

export const queryKeys = {
  config: ["config"] as const,
  me: ["me"] as const,
  recommendation: ["recommendation"] as const,
  workouts: ["workouts"] as const,
  workout: (id: number) => ["workout", id] as const,
};

export function useConfig() {
  return useQuery({ queryKey: queryKeys.config, queryFn: endpoints.config, staleTime: Infinity });
}

export function useProfile({ enabled = true } = {}) {
  return useQuery({ queryKey: queryKeys.me, queryFn: endpoints.me, enabled });
}

export function useRecommendation() {
  return useQuery({ queryKey: queryKeys.recommendation, queryFn: endpoints.recommendation });
}

export function useWorkouts() {
  return useQuery({ queryKey: queryKeys.workouts, queryFn: endpoints.workouts });
}

export function useWorkout(id: number) {
  return useQuery({ queryKey: queryKeys.workout(id), queryFn: () => endpoints.workout(id) });
}

/** Stores a workout the server just returned and marks the list stale, since its title or status may have changed. */
export function storeWorkout(queryClient: QueryClient, workout: Workout) {
  queryClient.setQueryData(queryKeys.workout(workout.id), workout);
  void queryClient.invalidateQueries({ queryKey: queryKeys.workouts });
}
