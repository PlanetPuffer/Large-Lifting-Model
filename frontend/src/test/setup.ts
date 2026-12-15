import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// jsdom has no layout or ResizeObserver; Recharts needs both to draw, so give every element a fixed size.
globalThis.ResizeObserver ??= class {
  constructor(private readonly callback: ResizeObserverCallback) {}
  observe(target: Element) {
    this.callback([{ target, contentRect: target.getBoundingClientRect() } as ResizeObserverEntry], this);
  }
  unobserve() {}
  disconnect() {}
};
Element.prototype.getBoundingClientRect = () => DOMRect.fromRect({ width: 600, height: 200 });

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.classList.remove("light");
  vi.unstubAllGlobals();
});
