// Runs before first paint so a light-theme user never sees a dark flash. A file, not inline, so the CSP can forbid inline scripts.
// The GitHub Pages preview marks <html> with data-storage="session" and keeps the theme for the tab only (see src/lib/runtime.ts).
try {
  var store = document.documentElement.dataset.storage === "session" ? sessionStorage : localStorage;
  if (store.getItem("llm.theme") === "light") document.documentElement.classList.add("light");
} catch {}
