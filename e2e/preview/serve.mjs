// Serves the Pages build the way GitHub Pages does: files under the repository path, and 404.html
// with a 404 status for anything else, which is how deep links reach the app.
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("../../frontend/dist-pages", import.meta.url)));
const BASE = "/Large-Lifting-Model/";
const PORT = Number(process.env.PORT ?? 4173);
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
};

function fileFor(pathname) {
  if (!pathname.startsWith(BASE)) return null;
  let file = resolve(ROOT, `.${pathname.slice(BASE.length - 1)}`);
  if (file !== ROOT && !file.startsWith(ROOT + sep)) return null;
  try {
    if (statSync(file).isDirectory()) file = join(file, "index.html");
    return statSync(file).isFile() ? file : null;
  } catch {
    return null;
  }
}

createServer((request, response) => {
  const file = fileFor(decodeURIComponent(new URL(request.url, "http://localhost").pathname));
  const target = file ?? join(ROOT, "404.html");
  response.writeHead(file ? 200 : 404, { "Content-Type": TYPES[extname(target)] ?? "application/octet-stream" });
  createReadStream(target).pipe(response);
}).listen(PORT, "127.0.0.1", () => console.log(`Serving ${ROOT} at http://127.0.0.1:${PORT}${BASE}`));
