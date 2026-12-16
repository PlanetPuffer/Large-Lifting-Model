import { useSyncExternalStore } from "react";
import { storage } from "./runtime";

export type Theme = "dark" | "light";

const KEY = "llm.theme";
const THEME_COLOR: Record<Theme, string> = { dark: "#090A0C", light: "#F4F5F0" };
const listeners = new Set<() => void>();

function current(): Theme {
  return document.documentElement.classList.contains("light") ? "light" : "dark";
}

export function setTheme(theme: Theme) {
  document.documentElement.classList.toggle("light", theme === "light");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[theme]);
  try {
    storage().setItem(KEY, theme);
  } catch {
    // Private browsing can refuse storage; the theme still applies for this visit.
  }
  listeners.forEach((listener) => listener());
}

/** index.html applies the stored theme before first paint; this keeps React in step with it. */
export function useTheme() {
  const theme = useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, current);
  return { theme, toggle: () => setTheme(theme === "dark" ? "light" : "dark") };
}
