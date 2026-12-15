// Runs before first paint so a light-theme user never sees a dark flash. A file, not inline, so the CSP can forbid inline scripts.
try {
  if (localStorage.getItem("llm.theme") === "light") document.documentElement.classList.add("light");
} catch {}
