import type { WorkoutSummary, WorkoutType } from "./types";

/** Local midnight on the Monday of the ISO week containing `date`. */
export function weekStart(date: Date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function dayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export type Completed = WorkoutSummary & { completed_at: string };

export function completedOnly(workouts: WorkoutSummary[]) {
  return workouts.filter((workout): workout is Completed => workout.completed_at !== null);
}

export function minutesOf(workout: WorkoutSummary) {
  return workout.actual_minutes ?? workout.length_minutes;
}

export type WeekTotal = { start: Date; key: string; count: number; minutes: number };

/** Completed workouts and minutes for each of the last `weeks` ISO weeks, oldest first, this week last. */
export function weeklyTotals(workouts: WorkoutSummary[], now = new Date(), weeks = 8): WeekTotal[] {
  const current = weekStart(now);
  const totals = Array.from({ length: weeks }, (_, index) => {
    const start = addDays(current, (index - weeks + 1) * 7);
    return { start, key: dayKey(start), count: 0, minutes: 0 };
  });
  const first = totals[0].start.getTime();
  for (const workout of completedOnly(workouts)) {
    const done = new Date(workout.completed_at);
    if (done.getTime() < first) continue;
    const week = totals.find((total) => total.key === dayKey(weekStart(done)));
    if (!week) continue;
    week.count += 1;
    week.minutes += minutesOf(workout);
  }
  return totals;
}

/** Completed workouts per type within the same window, most frequent first. */
export function typeSplit(workouts: WorkoutSummary[], now = new Date(), weeks = 8) {
  const from = addDays(weekStart(now), -(weeks - 1) * 7).getTime();
  const counts = new Map<WorkoutType, number>();
  for (const workout of completedOnly(workouts)) {
    if (new Date(workout.completed_at).getTime() < from) continue;
    counts.set(workout.workout_type, (counts.get(workout.workout_type) ?? 0) + 1);
  }
  return [...counts.entries()].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count);
}

/** Each day of the current ISO week with the number of workouts completed on it. */
export function thisWeek(workouts: WorkoutSummary[], now = new Date()) {
  const start = weekStart(now);
  const counts = new Map<string, number>();
  for (const workout of completedOnly(workouts)) {
    const key = dayKey(new Date(workout.completed_at));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(start, index);
    return { date, count: counts.get(dayKey(date)) ?? 0, today: dayKey(date) === dayKey(now) };
  });
}

/**
 * Consecutive ISO weeks with at least one completed workout, ending this week. A week that has
 * just started without a workout yet doesn't break the streak.
 */
export function weekStreak(workouts: WorkoutSummary[], now = new Date()) {
  const active = new Set(completedOnly(workouts).map((workout) => dayKey(weekStart(new Date(workout.completed_at)))));
  let week = weekStart(now);
  if (!active.has(dayKey(week))) week = addDays(week, -7);
  let streak = 0;
  while (active.has(dayKey(week))) {
    streak += 1;
    week = addDays(week, -7);
  }
  return streak;
}
