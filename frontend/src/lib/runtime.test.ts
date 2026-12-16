import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("keeps everything in the tab in the Pages preview", async () => {
  vi.stubEnv("MODE", "pages");
  const runtime = await import("./runtime");
  expect(runtime.preview).toBe(true);
  expect(runtime.storage()).toBe(sessionStorage);
});

it("keeps the session and theme across visits in every other build", async () => {
  const runtime = await import("./runtime");
  expect(runtime.preview).toBe(false);
  expect(runtime.storage()).toBe(localStorage);
});
