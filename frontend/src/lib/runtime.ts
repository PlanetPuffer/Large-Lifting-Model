/**
 * The GitHub Pages build (Vite mode `pages`) answers the API from a backend in the browser that lives
 * only as long as the tab, so everything the app stores stays in the tab too. Every other build talks
 * to the real API and keeps the session and theme across visits.
 *
 * `public/theme.js` runs before any module and can't import this, so the pages build marks <html>
 * with data-storage="session" for it (see vite.config.ts).
 */
export const preview = import.meta.env.MODE === "pages";

/** Read when used, not at load: some browsers throw on touching storage when it is blocked. */
export const storage = (): Storage => (preview ? sessionStorage : localStorage);
