export function initials(first: string, last: string, fallback = "") {
  const letters = `${first.trim().charAt(0)}${last.trim().charAt(0)}`;
  return (letters || fallback.trim().charAt(0) || "?").toUpperCase();
}

export function fullName(first: string, last: string) {
  return [first.trim(), last.trim()].filter(Boolean).join(" ");
}

/** Whole years between a YYYY-MM-DD birth date and today, in local time. */
export function ageFrom(dateOfBirth: string | null, today = new Date()) {
  if (!dateOfBirth) return null;
  const [year, month, day] = dateOfBirth.split("-").map(Number);
  let age = today.getFullYear() - year;
  if (today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day)) age -= 1;
  return age;
}

/** 45 → "45s", 120 → "2:00". */
export function formatSeconds(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  const rest = seconds % 60;
  return `${Math.floor(seconds / 60)}:${String(rest).padStart(2, "0")}`;
}

export type Dose = { sets: number | null; amount: string | null; note: string | null };

/**
 * Splits an exercise's prescription into the parts the cards show: sets, the headline amount
 * (reps or a duration) and a trailing note such as "each side".
 */
export function doseOf(exercise: {
  sets: number | null;
  reps: string | null;
  duration_seconds: number | null;
}): Dose {
  const reps = exercise.reps?.trim() || null;
  const sets = exercise.sets && exercise.sets > 1 ? exercise.sets : null;
  if (exercise.duration_seconds) {
    return { sets, amount: formatSeconds(exercise.duration_seconds), note: reps && !/^\d/.test(reps) ? reps : null };
  }
  if (reps) {
    const match = /^(\d+(?:\s*[-–]\s*\d+)?)\s*(.*)$/.exec(reps);
    if (match) return { sets: exercise.sets, amount: match[1].replace(/\s/g, ""), note: match[2] || null };
    return { sets: exercise.sets, amount: reps, note: null };
  }
  return { sets: null, amount: exercise.sets ? `${exercise.sets} sets` : null, note: null };
}

/** "Today", "Yesterday", "3 days ago", then a short date. */
export function relativeDay(iso: string, now = new Date()) {
  const date = new Date(iso);
  const midnight = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(date)) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days > 1 && days < 7) return `${days} days ago`;
  return shortDate(date, now);
}

export function shortDate(date: Date, now = new Date()) {
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}
