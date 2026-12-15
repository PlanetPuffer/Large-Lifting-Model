import { expect, it } from "vitest";
import { ageFrom, initials } from "./format";

it("counts whole years up to the birthday", () => {
  const today = new Date(2026, 2, 11);
  expect(ageFrom("1994-03-12", today)).toBe(31);
  expect(ageFrom("1994-03-11", today)).toBe(32);
  expect(ageFrom(null, today)).toBeNull();
});

it("builds initials from names, falling back to the email", () => {
  expect(initials("alex", "rivera")).toBe("AR");
  expect(initials("", "", "sam@example.com")).toBe("S");
});
