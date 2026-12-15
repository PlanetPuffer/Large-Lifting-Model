import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { ThemeToggle } from "./ThemeToggle";

it("switches between dark and light and remembers the choice", async () => {
  const user = userEvent.setup();
  render(<ThemeToggle />);

  await user.click(screen.getByRole("button", { name: "Switch to light theme" }));
  expect(document.documentElement).toHaveClass("light");
  expect(localStorage.getItem("llm.theme")).toBe("light");

  await user.click(screen.getByRole("button", { name: "Switch to dark theme" }));
  expect(document.documentElement).not.toHaveClass("light");
  expect(localStorage.getItem("llm.theme")).toBe("dark");
});
