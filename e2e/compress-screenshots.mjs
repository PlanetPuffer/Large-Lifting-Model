import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const dir = fileURLToPath(new URL("../docs/screenshots/", import.meta.url));

for (const name of (await readdir(dir)).filter((file) => file.endsWith(".png"))) {
  const path = join(dir, name);
  const png = await sharp(await readFile(path))
    .png({ palette: true, colours: 256, dither: 1, compressionLevel: 9, effort: 10 })
    .toBuffer();
  await writeFile(path, png);
}
