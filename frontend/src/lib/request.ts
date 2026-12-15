import { DIFFICULTIES, EQUIPMENT, WORKOUT_TYPES, labelOf } from "./labels";
import type { WorkoutRequest } from "./types";

export function requestMeta(request: WorkoutRequest) {
  return [
    `${request.length_minutes} min`,
    labelOf(WORKOUT_TYPES, request.workout_type),
    labelOf(DIFFICULTIES, request.difficulty),
    request.target_area.trim(),
    labelOf(EQUIPMENT, request.equipment),
  ];
}
