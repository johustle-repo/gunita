/**
 * Copies MapLibre's map worker into public/ so the browser can load it
 * (bundlers can't resolve the worker MapLibre looks for next to its own file).
 * Runs before `next dev` and `next build`; the copy is git-ignored.
 */
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";

const require = createRequire(import.meta.url);
const dist = dirname(require.resolve("maplibre-gl/package.json"));
const target = resolve(import.meta.dirname, "..", "public", "maplibre");
mkdirSync(target, { recursive: true });
copyFileSync(join(dist, "dist", "maplibre-gl-worker.mjs"), join(target, "maplibre-gl-worker.mjs"));
console.log("copied MapLibre worker to public/maplibre/");
