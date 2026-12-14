/**
 * Turns one chosen color into a small palette of its own shades, light to
 * dark, so guests see the range they can wear ("any shade of purple").
 * Works in OKLCH so every step keeps the same hue and looks evenly spaced.
 */

export type Shade = { hex: string; isBase: boolean };

/** Lightness of each step relative to the chosen color, light to dark. */
const OFFSETS = [0.3, 0.2, 0.1, 0, -0.1, -0.2];
const LIGHTEST = 0.96;
const DARKEST = 0.28;

type Lch = { l: number; c: number; h: number };

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const fromLinear = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

function hexToOklch(hex: string): Lch {
  const n = parseInt(hex.slice(1), 16);
  const r = toLinear(((n >> 16) & 255) / 255);
  const g = toLinear(((n >> 8) & 255) / 255);
  const b = toLinear((n & 255) / 255);
  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;
  return { l: L, c: Math.hypot(A, B), h: Math.atan2(B, A) };
}

/** Linear sRGB of an OKLCH color; values outside 0–1 mean it is out of gamut. */
function oklchToLinear({ l, c, h }: Lch): [number, number, number] {
  const A = c * Math.cos(h);
  const B = c * Math.sin(h);
  const l_ = (l + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m_ = (l - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s_ = (l - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
}

const inGamut = (rgb: number[]) => rgb.every((v) => v >= -0.0005 && v <= 1.0005);

function toHex(rgb: number[]): string {
  return (
    "#" +
    rgb
      .map((v) => Math.round(Math.min(1, Math.max(0, fromLinear(Math.min(1, Math.max(0, v))))) * 255).toString(16).padStart(2, "0"))
      .join("")
  );
}

/** Lowers chroma until the color fits on a screen, keeping hue and lightness. */
function fit(color: Lch): string {
  if (inGamut(oklchToLinear(color))) return toHex(oklchToLinear(color));
  let lo = 0;
  let hi = color.c;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut(oklchToLinear({ ...color, c: mid }))) lo = mid;
    else hi = mid;
  }
  return toHex(oklchToLinear({ ...color, c: lo }));
}

/** Six shades of `hex`, light to dark; the chosen color itself is one of them, exactly. */
export function shadesOf(hex: string): Shade[] {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return [{ hex, isBase: true }];
  const base = hexToOklch(hex);
  // Centered on the chosen color, slid back inside the usable range for very light or dark picks.
  const shift = Math.min(0, LIGHTEST - (base.l + OFFSETS[0])) + Math.max(0, DARKEST - (base.l + OFFSETS[OFFSETS.length - 1]));
  const steps = OFFSETS.map((o) => base.l + o + shift);
  let nearest = 0;
  steps.forEach((l, i) => {
    if (Math.abs(l - base.l) < Math.abs(steps[nearest] - base.l)) nearest = i;
  });
  return steps.map((l, i) => {
    if (i === nearest) return { hex: hex.toLowerCase(), isBase: true };
    // Lighter steps fade toward white. Deeper steps of a pale pick (cream, blush)
    // gain color so they read as richer versions of it rather than grey.
    const c =
      l > base.l
        ? base.c * Math.max(0.3, 1 - (l - base.l) * 2)
        : base.c * (1 + Math.min(1.6, (base.l - l) * 3) * Math.min(1, Math.max(0, (base.l - 0.6) / 0.25)));
    return { hex: fit({ l, c, h: base.h }), isBase: false };
  });
}
