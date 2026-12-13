import { describe, expect, it } from "vitest";
import { THEMES } from "./schema";
import { THEME_IDS, THEME_INFO } from "./themes";

/** WCAG 2 contrast ratio between two hex colors. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("color themes", () => {
  it("are the same list in the schema and the theme data", () => {
    expect([...THEMES].sort()).toEqual([...THEME_IDS].sort());
  });

  it.each(THEME_IDS)("%s keeps all text readable (WCAG AA 4.5:1)", (id) => {
    const c = THEME_INFO[id].colors;
    const pairs: [string, string, string][] = [
      ["ink on paper", c.ink, c.paper],
      ["ink on paper-warm", c.ink, c.paperWarm],
      ["soft text on paper", c.inkSoft, c.paper],
      ["soft text on paper-warm", c.inkSoft, c.paperWarm],
      ["accent text on paper", c.accent, c.paper],
      ["accent text on paper-warm", c.accent, c.paperWarm],
      ["button text on accent", c.accentInk, c.accent],
    ];
    for (const [name, fg, bg] of pairs) {
      expect(contrast(fg, bg), `${id}: ${name}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("matches the CSS variables in globals.css", async () => {
    const { readFileSync } = await import("node:fs");
    const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
    for (const id of THEME_IDS) {
      const block = css.match(new RegExp(String.raw`\[data-theme="${id}"\] \{([^}]*)\}`))?.[1] ?? "";
      expect(block, id).toContain(`--accent: ${THEME_INFO[id].colors.accent};`);
      expect(block, id).toContain(`--paper: ${THEME_INFO[id].colors.paper};`);
    }
  });
});
