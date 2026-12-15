import { expect, test } from "@playwright/test";
import { signInAsGuest } from "./helpers";

test("guest builds, adjusts, compares, logs and finds the workout in history", async ({ page }) => {
  await signInAsGuest(page);

  await page.getByRole("link", { name: "Build", exact: true }).click();
  await expect(page).toHaveURL(/\/build$/);
  await page.getByRole("radio", { name: "HIIT" }).check({ force: true });
  await page.getByRole("radio", { name: /Bodyweight/ }).check({ force: true });
  await expect(page.getByRole("radio", { name: "HIIT" })).toBeChecked();
  await page.getByRole("button", { name: "Build workout" }).click();

  await expect(page).toHaveURL(/\/workouts\/\d+$/);
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  const firstTitle = (await title.textContent()) ?? "";
  expect(firstTitle).not.toBe("");

  await page.getByRole("group", { name: "Quick changes" }).getByRole("button", { name: "No jumping" }).click();
  await page.getByRole("button", { name: "Rewrite" }).click();

  await expect(page.getByRole("heading", { name: "“No jumping”" })).toBeVisible();
  await expect(page.getByText("Rewritten from v1")).toBeVisible();
  await page.getByRole("button", { name: "Go back to v1" }).click();
  await expect(page.getByRole("button", { name: "Go back to v1" })).toBeHidden();
  await expect(title).toHaveText(firstTitle);

  await page.getByRole("button", { name: "Log workout" }).click();
  const dialog = page.getByRole("dialog", { name: "Log workout" });
  await dialog.locator("label").filter({ hasText: "4 stars" }).click();
  await expect(dialog.getByRole("radio", { name: "4 stars" })).toBeChecked();
  await dialog.getByRole("spinbutton", { name: "Time taken" }).fill("31");
  await dialog.getByRole("textbox", { name: /Notes/ }).fill("Legs felt it.");
  await dialog.getByRole("button", { name: "Log workout" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Done", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your log" })).toBeVisible();

  await page.getByRole("link", { name: "History", exact: true }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "History" })).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(firstTitle) }).first()).toBeVisible();
  await expect(page.getByText(/14 of 14 workouts done/)).toBeVisible();
});
