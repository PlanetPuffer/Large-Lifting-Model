import { expect, test, type Page } from "@playwright/test";

const BANNER = "Preview: runs in your browser on sample data. Changes reset when you close the tab.";

async function tryTheDemo(page: Page) {
  await page.goto("./");
  await expect(page.getByRole("region", { name: "About this preview" })).toHaveText(new RegExp(BANNER.replace(/\./g, "\\.")));
  await page.getByRole("button", { name: "Try the demo" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ready, Alex?" })).toBeVisible();
}

test("a visitor tries the demo, builds today's pick, rewrites, compares, logs and deletes it", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Large\s*Lifting\s*Model/);
  await expect(page.getByTestId("google-button")).toHaveCount(0);
  await tryTheDemo(page);

  await expect(page.getByRole("heading", { name: "Lower body hypertrophy, 45 minutes" })).toBeVisible();
  await page.getByRole("button", { name: "Build this workout" }).click();
  await expect(page.getByText("Filled in from today's pick.")).toBeVisible();
  await page.getByRole("button", { name: "Build workout" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Building your workout" })).toBeAttached();

  await expect(page).toHaveURL(/\/Large-Lifting-Model\/workouts\/\d+$/);
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toHaveText("Lower-Body Hypertrophy");

  const adjust = page.getByRole("region", { name: "Adjust" });
  await adjust.getByRole("textbox").fill("Make it spicier");
  await adjust.getByRole("button", { name: "Rewrite" }).click();
  await expect(adjust.getByRole("alert")).toContainText("The preview understands the quick changes");

  await adjust.getByRole("textbox").fill("");
  await adjust.getByRole("group", { name: "Quick changes" }).getByRole("button", { name: "Harder" }).click();
  await adjust.getByRole("button", { name: "Rewrite" }).click();
  await expect(page.getByRole("heading", { name: "“Harder”" })).toBeVisible();
  await expect(page.getByText("Rewritten from v1")).toBeVisible();
  await page.getByRole("button", { name: "Keep new" }).click();

  const versions = page.getByRole("combobox", { name: "Version" });
  await expect(versions).toHaveValue("1");
  await page.getByRole("button", { name: "Compare" }).click();
  await page.getByRole("button", { name: "Go back to v1" }).click();
  await expect(versions).toHaveValue("0");
  await versions.selectOption({ label: "v2 · Harder" });
  await expect(versions).toHaveValue("1");

  await page.getByRole("button", { name: "Log workout" }).click();
  const dialog = page.getByRole("dialog", { name: "Log workout" });
  await dialog.locator("label").filter({ hasText: "5 stars" }).click();
  await dialog.getByRole("spinbutton", { name: "Time taken" }).fill("48");
  await dialog.getByRole("button", { name: "Log workout" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("heading", { name: "Your log" })).toBeVisible();

  await page.getByRole("button", { name: "Delete workout" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete workout" }).click();
  await expect(page).toHaveURL(/\/history$/);
  await expect(page.getByRole("link", { name: /Lower-Body Hypertrophy/ })).toHaveCount(0);
});

test("history shows the seeded month with charts and filters", async ({ page }) => {
  await tryTheDemo(page);
  await page.getByRole("link", { name: "History", exact: true }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "History" })).toBeVisible();
  await expect(page.getByText("Workouts per week").first()).toBeVisible();
  await expect(page.getByText("Minutes per week").first()).toBeVisible();

  const rows = page.getByRole("region", { name: "All workouts" }).getByRole("listitem");
  await expect(rows).toHaveCount(13);
  await page.getByRole("combobox", { name: "Type" }).selectOption({ label: "Strength" });
  await expect(rows).toHaveCount(4);
  await page.getByRole("group", { name: "Status" }).getByRole("button", { name: "Not done" }).click();
  await expect(page.getByText("No workouts match these filters.")).toBeVisible();
});

test("a deep link survives a reload, and Reset starts over", async ({ page }) => {
  await tryTheDemo(page);
  await page.getByRole("link", { name: "Build", exact: true }).first().click();
  await page.getByRole("radio", { name: "Yoga" }).check({ force: true });
  await page.getByRole("button", { name: "Build workout" }).click();
  await expect(page).toHaveURL(/\/workouts\/\d+$/);
  const url = page.url();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Yoga Flow/);

  await page.reload();
  await expect(page).toHaveURL(url);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Yoga Flow/);

  await page.getByRole("region", { name: "About this preview" }).getByRole("button", { name: "Reset" }).click();
  await expect(page.getByRole("button", { name: "Try the demo" })).toBeVisible();
  await page.goto(url);
  await expect(page.getByRole("button", { name: "Try the demo" })).toBeVisible();

  await page.getByRole("button", { name: "Try the demo" }).click();
  // The fresh seed has no workout with the id built before the reset.
  await expect(page.getByRole("heading", { level: 1, name: "Nothing on this rack" })).toBeVisible();
  await page.getByRole("link", { name: "History", exact: true }).first().click();
  await expect(page.getByRole("region", { name: "All workouts" }).getByRole("listitem")).toHaveCount(13);
});

test("profile edits save, and the visitor can sign out or delete the account", async ({ page }) => {
  await tryTheDemo(page);
  await page.getByRole("link", { name: "Profile", exact: true }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Your profile" })).toBeVisible();
  await page.getByRole("textbox", { name: /First name/ }).fill("Sam");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Profile saved").first()).toBeVisible();
  await page.getByRole("link", { name: "Today", exact: true }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Ready, Sam?" })).toBeVisible();

  await page.getByRole("link", { name: "Profile", exact: true }).first().click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Try the demo" })).toBeVisible();

  // Signing in again returns to the profile, now a fresh guest's.
  await page.getByRole("button", { name: "Try the demo" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Your profile" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: /First name/ })).toHaveValue("Alex");
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete account" }).click();
  await expect(page.getByRole("button", { name: "Try the demo" })).toBeVisible();
});

test("the theme stays in the tab, and the preview leaves nothing in localStorage", async ({ page }) => {
  await tryTheDemo(page);
  await page.getByRole("button", { name: "Switch to light theme" }).first().click();
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/light/);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.getItem("llm.theme")])).toEqual([0, "light"]);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

  // Retries, because the page is only tall enough once its data has loaded.
  async function scrollDown(page: Page, y: number) {
    await expect.poll(() => page.evaluate((top) => (window.scrollTo(0, top), window.scrollY), y)).toBe(y);
  }

  test("new pages open at the top, and Back and Forward return to where you were", async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("button", { name: "Try the demo" })).toBeVisible();
    await scrollDown(page, 150);
    await page.getByRole("button", { name: "Try the demo" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Ready, Alex?" })).toBeVisible();
    await expect.poll(() => scrollY(page)).toBe(0);

    await scrollDown(page, 600);
    await page.getByRole("link", { name: "History" }).last().click();
    await expect(page.getByRole("region", { name: "All workouts" })).toBeVisible();
    await expect.poll(() => scrollY(page)).toBe(0);

    await scrollDown(page, 500);
    await page.goBack();
    await expect.poll(() => scrollY(page)).toBe(600);
    await page.goForward();
    await expect.poll(() => scrollY(page)).toBe(500);
  });

  test("the skip link still goes to the content", async ({ page }) => {
    await tryTheDemo(page);
    // Opened directly, so this is the history entry without a key, like the one a hash link adds.
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Ready, Alex?" })).toBeVisible();
    await scrollDown(page, 600);
    await page.getByRole("link", { name: "Skip to content" }).press("Enter");

    const main = page.getByRole("main");
    await expect(main).toBeFocused();
    // Just below the 64px header.
    await expect.poll(() => main.evaluate((element) => Math.round(element.getBoundingClientRect().top))).toBe(64);
  });
});
