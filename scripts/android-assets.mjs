/** Vygeneruje ikony launcheru z jediné značky. Spuštění: npm run android:assets */
import path from "node:path";
import sharp from "sharp";

const RES = path.join("android", "app", "src", "main", "res");
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

const MARK = `<path d="M33 56 L48 71 L76 39" fill="none" stroke="#FF7A45" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>`;
const svg = (viewBox, body) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="864" height="864">${body}</svg>`);

// Adaptivní popředí má 108 dp, launcher z něj ukáže prostředních 72.
const foreground = svg("0 0 108 108", MARK);
const square = svg("18 18 72 72", `<rect x="20" y="20" width="68" height="68" rx="16" fill="#09090B"/>${MARK}`);
const round = svg("18 18 72 72", `<circle cx="54" cy="54" r="34" fill="#09090B"/>${MARK}`);

for (const [density, scale] of Object.entries(DENSITIES)) {
  const dir = path.join(RES, `mipmap-${density}`);
  await sharp(foreground).resize(108 * scale).png().toFile(path.join(dir, "ic_launcher_foreground.png"));
  await sharp(square).resize(48 * scale).png().toFile(path.join(dir, "ic_launcher.png"));
  await sharp(round).resize(48 * scale).png().toFile(path.join(dir, "ic_launcher_round.png"));
}
