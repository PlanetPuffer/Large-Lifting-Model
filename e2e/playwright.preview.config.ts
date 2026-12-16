import { defineConfig, devices } from "@playwright/test";

// Drives the GitHub Pages build (npm run build:pages in frontend/), served as Pages would serve it.
const BASE_URL = "http://127.0.0.1:4173/Large-Lifting-Model/";

export default defineConfig({
  testDir: "./preview",
  expect: { timeout: 10_000 },
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: BASE_URL,
    colorScheme: "dark",
    actionTimeout: 10_000,
    trace: "retain-on-failure",
  },
  webServer: { command: "node preview/serve.mjs", url: BASE_URL, reuseExistingServer: !process.env.CI },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
});
