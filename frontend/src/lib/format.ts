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
