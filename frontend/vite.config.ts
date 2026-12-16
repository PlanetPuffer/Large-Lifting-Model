import { copyFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

/** GitHub Pages serves 404.html for unknown paths; a copy of index.html lets deep links boot the app. */
function spaFallback(): Plugin {
  let outDir = "";
  return {
    name: "spa-fallback",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      copyFileSync(join(outDir, "index.html"), join(outDir, "404.html"));
    },
  };
}

export default defineConfig(({ mode }) => ({
  // `pages` is the GitHub Pages preview: served from the repository's path, with the API faked in the browser.
  ...(mode === "pages" && { base: "/Large-Lifting-Model/", build: { outDir: "dist-pages" } }),
  plugins: [react(), mode === "pages" && spaFallback()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": process.env.API_URL ?? "http://127.0.0.1:8000",
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    globalSetup: ["./src/test/timezone.ts"],
    setupFiles: ["./src/test/setup.ts"],
    css: false,
  },
}));
