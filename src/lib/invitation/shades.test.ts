import { describe, expect, it } from "vitest";
import { shadesOf } from "./shades";

const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114;
};

describe("shadesOf", () => {
  it("keeps the chosen color exactly and returns six valid colors", () => {
    const shades = shadesOf("#800080");
    expect(shades).toHaveLength(6);
    expect(shades.filter((s) => s.isBase)).toEqual([{ hex: "#800080", isBase: true }]);
    for (const s of shades) expect(s.hex).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("goes from light to dark", () => {
    for (const hex of ["#800080", "#a7b8cc", "#2e7d32", "#f5e6c8", "#1a1a1a"]) {
      const l = shadesOf(hex).map((s) => luminance(s.hex));
      for (let i = 1; i < l.length; i++) expect(l[i]).toBeLessThanOrEqual(l[i - 1] + 1);
    }
  });

  it("keeps a purple purple: red and blue above green in every shade", () => {
    for (const { hex } of shadesOf("#800080")) {
      const n = parseInt(hex.slice(1), 16);
      const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      expect(r).toBeGreaterThan(g);
      expect(b).toBeGreaterThan(g);
    }
  });

  it("passes an invalid color through untouched", () => {
    expect(shadesOf("purple")).toEqual([{ hex: "purple", isBase: true }]);
  });
});
