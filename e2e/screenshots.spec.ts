import { expect, test, type Page } from "@playwright/test";
import { signInAsGuest } from "./helpers";

const OUT = "../docs/screenshots";

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole("status")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Notifications" }).getByRole("listitem")).toHaveCount(0);
  await page.waitForTimeout(400);
}

test.describe("@screenshots", () => {
  test("capture the README screenshots", async ({ page }) => {
    test.setTimeout(120_000);

    await page.goto("/");
    await expect(page.getByRole("button", { name: "Try the demo" })).toBeVisible();
    await settle(page);
    await page.screenshot({ path: `${OUT}/sign-in.png` });

    await page.getByRole("button", { name: "Try the demo" }).click();
    await expect(page.getByRole("heading", { level: 1, name: /Ready, Alex/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Before that" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Build this workout" })).toBeVisible();
    await settle(page);
    await page.screenshot({ path: `${OUT}/today.png` });

    await page.getByRole("link", { name: "Build", exact: true }).click();
    await page.getByRole("radio", { name: "HIIT" }).check({ force: true });
    await page.getByRole("radio", { name: "Hard" }).check({ force: true });
    await page.getByRole("button", { name: "30 min" }).click();
    await page.getByRole("radio", { name: /^Bodyweight/ }).check({ force: true });
    await page.getByRole("button", { name: "Full body" }).click();
    await page.getByRole("button", { name: /More options/ }).click();
    await page.getByRole("textbox", { name: /^Include/ }).fill("jump squat, high knees");
    await settle(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `${OUT}/build.png` });

    await page.getByRole("button", { name: "Build workout" }).click();
    await expect(page).toHaveURL(/\/workouts\/\d+$/);
    await page.getByRole("group", { name: "Quick changes" }).getByRole("button", { name: "No jumping" }).click();
    await page.getByRole("button", { name: "Rewrite" }).click();
    await expect(page.getByRole("heading", { name: "“No jumping”" })).toBeVisible();
    await settle(page);
    const firstRemoved = page.getByText("Removed", { exact: true }).first();
    await firstRemoved.evaluate((el) => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      window.scrollTo(0, top - 420);
    });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/compare.png` });

    await page.getByRole("button", { name: "Keep new" }).click();
    await page.getByRole("button", { name: "Log workout" }).click();
    const dialog = page.getByRole("dialog", { name: "Log workout" });
    await dialog.locator("label").filter({ hasText: "4 stars" }).click();
    await dialog.getByRole("spinbutton", { name: "Time taken" }).fill("47");
    await dialog.getByRole("textbox", { name: /Notes/ }).fill("Felt strong, go heavier on rows next time");
    await settle(page);
    await page.screenshot({ path: `${OUT}/log.png` });
    await dialog.getByRole("button", { name: "Log workout" }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole("link", { name: "History", exact: true }).first().click();
    await expect(page.getByRole("heading", { level: 1, name: "History" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "All workouts" })).toBeVisible();
    await settle(page);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${OUT}/history.png` });

    await page.getByRole("link", { name: "Today", exact: true }).first().click();
    await expect(page.getByRole("button", { name: "Build this workout" })).toBeVisible();
    await page.getByRole("button", { name: "Switch to light theme" }).click();
    await settle(page);
    await page.screenshot({ path: `${OUT}/today-light.png` });
  });

  test("capture the mobile screenshot", async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
      colorScheme: "dark",
    });
    const page = await context.newPage();
    await signInAsGuest(page);
    await expect(page.getByRole("button", { name: "Build this workout" })).toBeVisible();
    await settle(page);
    await page.screenshot({ path: `${OUT}/today-mobile.png` });
    await context.close();
  });
});
