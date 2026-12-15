import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// Pages are lazy routes; on a cold run the first import in a file can outlast the 1 s default.
configure({ asyncUtilTimeout: 3000 });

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
window.scrollTo = () => {};

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.classList.remove("light");
  vi.unstubAllGlobals();
});
