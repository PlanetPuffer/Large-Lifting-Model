import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { previewFetch } from "./transport";

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
});
afterEach(() => vi.useRealTimers());

async function signIn() {
  const response = previewFetch("/api/auth/guest/", { method: "POST" });
  await vi.runAllTimersAsync();
  return (await response).json() as Promise<{ access: string }>;
}

it("keeps the preview's state in sessionStorage, never localStorage", async () => {
  const { access } = await signIn();
  expect(access).toMatch(/^access\./);
  expect(JSON.parse(sessionStorage.getItem("llm.preview")!).tokens).toHaveProperty([access]);
  expect(localStorage.length).toBe(0);
});

it("rejects an aborted request as fetch does, and changes nothing", async () => {
  const controller = new AbortController();
  const response = previewFetch("/api/auth/guest/", { method: "POST", signal: controller.signal });
  const rejected = expect(response).rejects.toMatchObject({ name: "AbortError" });
  controller.abort();
  await rejected;
  await vi.runAllTimersAsync();
  expect(sessionStorage.getItem("llm.preview")).toBeNull();
});
