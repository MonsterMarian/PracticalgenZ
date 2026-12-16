/** Vygeneruje ikony launcheru z loga appky. Spuštění: npm run android:assets */
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const RES = path.join("android", "app", "src", "main", "res");
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const YELLOW = "#FFD02B"; // stejná je v res/values/ic_launcher_background.xml

const logo = await readFile(path.join("src", "app", "icon.svg"), "utf8");
const mark = logo.match(/<path[^>]*>/)?.[0];
if (!mark) throw new Error("V src/app/icon.svg chybí <path> se značkou.");

const svg = (viewBox, body) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="864" height="864">${body}</svg>`);
/** Značka má střed v bodě 50 × 51, na ikoně patří doprostřed plochy 108 dp. */
const centered = (scale) => `<g transform="translate(54 54) scale(${scale}) translate(-50 -51)">${mark}</g>`;

// Adaptivní popředí má 108 dp, launcher z něj ukáže prostředních 72 a jistý je jen kruh o průměru 66.
const foreground = svg("0 0 108 108", centered(0.6));
const square = svg("18 18 72 72", `<rect x="20" y="20" width="68" height="68" rx="16" fill="${YELLOW}"/>${centered(0.64)}`);
const round = svg("18 18 72 72", `<circle cx="54" cy="54" r="34" fill="${YELLOW}"/>${centered(0.6)}`);

for (const [density, scale] of Object.entries(DENSITIES)) {
  const dir = path.join(RES, `mipmap-${density}`);
  await sharp(foreground).resize(108 * scale).png().toFile(path.join(dir, "ic_launcher_foreground.png"));
  await sharp(square).resize(48 * scale).png().toFile(path.join(dir, "ic_launcher.png"));
  await sharp(round).resize(48 * scale).png().toFile(path.join(dir, "ic_launcher_round.png"));
}