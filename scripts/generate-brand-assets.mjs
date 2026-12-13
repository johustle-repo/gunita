/**
 * Builds Gunita's logo files from brand/gunita-logo-source.png.
 *   node scripts/generate-brand-assets.mjs
 * The source's rounded corners have soft, jagged edges, so the square is
 * cropped slightly inside them and re-masked with a clean rounded corner.
 */
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const SOURCE = "brand/gunita-logo-source.png";
const CREAM = { r: 242, g: 236, b: 232, alpha: 1 };
// Measured opaque square: x/y 13..1241 in the 1254px source; crop just inside it.
const CROP = { left: 16, top: 16, width: 1222, height: 1222 };
const RADIUS = 0.22; // corner radius as a share of the side

const roundedMask = (size) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${Math.round(size * RADIUS)}" fill="#fff"/></svg>`,
  );

/** Rounded square with transparent corners (UI and favicons). */
async function rounded(size, out) {
  await sharp(SOURCE)
    .extract(CROP)
    .flatten({ background: CREAM }) // fill any faint edge pixels with the logo cream
    .resize(size, size, { kernel: "lanczos3" })
    .composite([{ input: roundedMask(size), blend: "dest-in" }])
    .png({ compressionLevel: 9 })
    .toFile(out);
  console.log("wrote", out);
}

/** Full-bleed square on cream (Apple adds its own rounded corners). */
async function fullBleed(size, out) {
  const inner = Math.round(size * 0.9);
  const art = await sharp(SOURCE)
    .extract(CROP)
    .flatten({ background: CREAM })
    .resize(inner, inner, { kernel: "lanczos3" })
    .composite([{ input: roundedMask(inner), blend: "dest-in" }])
    .png()
    .toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: CREAM } })
    .composite([{ input: art, gravity: "center" }])
    .flatten({ background: CREAM })
    .png({ compressionLevel: 9 })
    .toFile(out);
  console.log("wrote", out);
}

mkdirSync("public/brand", { recursive: true });
await rounded(256, "public/brand/gunita-mark.png"); // header / wordmark
await rounded(192, "public/brand/icon-192.png"); // web app manifest
await rounded(512, "public/brand/icon-512.png");
await rounded(512, "src/app/icon.png"); // browser tab (Next.js icon convention)
await fullBleed(180, "src/app/apple-icon.png"); // iOS home screen
await fullBleed(512, "public/brand/maskable-512.png"); // Android adaptive icon (safe zone)
