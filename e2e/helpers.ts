import { expect, type Page } from "@playwright/test";

export async function signInAsGuest(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Try the demo" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Ready, Alex/ })).toBeVisible();
}
