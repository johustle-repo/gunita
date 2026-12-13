/**
 * Gunita color themes. The CSS variables for each live in globals.css under
 * [data-theme="…"]; these values mirror them for swatches (editor, dashboard)
 * and for the contrast test (themes.test.ts).
 */
export type ThemeColors = {
  paper: string;
  paperWarm: string;
  ink: string;
  inkSoft: string;
  line: string;
  accent: string;
  accentInk: string;
};

export const THEME_INFO = {
  gunita: {
    name: "Gunita",
    description: "Our signature teal on cream",
    dark: false,
    colors: { paper: "#fbf8f5", paperWarm: "#f2ece8", ink: "#102a2f", inkSoft: "#465a5d", line: "#e2d9d2", accent: "#09414c", accentInk: "#ffffff" },
  },
  asul: {
    name: "Asul",
    description: "Dusty blue",
    dark: false,
    colors: { paper: "#ffffff", paperWarm: "#f7f8fa", ink: "#1d232d", inkSoft: "#4a5260", line: "#d6dbe2", accent: "#4d6788", accentInk: "#ffffff" },
  },
  sampaguita: {
    name: "Sampaguita",
    description: "Ivory and sage",
    dark: false,
    colors: { paper: "#fdfbf6", paperWarm: "#f6f1e6", ink: "#23271f", inkSoft: "#545a4c", line: "#e1dccd", accent: "#5a7051", accentInk: "#ffffff" },
  },
  rosas: {
    name: "Rosas",
    description: "Blush and rose",
    dark: false,
    colors: { paper: "#fffbfa", paperWarm: "#f8eeec", ink: "#2a1f22", inkSoft: "#5e4a4f", line: "#ead9d7", accent: "#a14559", accentInk: "#ffffff" },
  },
  ube: {
    name: "Ube",
    description: "Soft lavender",
    dark: false,
    colors: { paper: "#fcfbff", paperWarm: "#f1edf8", ink: "#241f2e", inkSoft: "#55506a", line: "#e0d9ec", accent: "#6a4d9c", accentInk: "#ffffff" },
  },
  dagat: {
    name: "Dagat",
    description: "Sea glass and teal",
    dark: false,
    colors: { paper: "#fbfdfd", paperWarm: "#eaf3f3", ink: "#142628", inkSoft: "#44605f", line: "#d2e3e2", accent: "#1d6b6e", accentInk: "#ffffff" },
  },
  mangga: {
    name: "Mangga",
    description: "Mango cream and amber",
    dark: false,
    colors: { paper: "#fffdf7", paperWarm: "#fbf3de", ink: "#2b2416", inkSoft: "#5c5140", line: "#ecdfbd", accent: "#955c00", accentInk: "#ffffff" },
  },
  tisa: {
    name: "Tisa",
    description: "Terracotta brick",
    dark: false,
    colors: { paper: "#fffaf6", paperWarm: "#f6ebe2", ink: "#2b1d17", inkSoft: "#5f493e", line: "#e8d6c9", accent: "#a2462a", accentInk: "#ffffff" },
  },
  pilak: {
    name: "Pilak",
    description: "Minimal black and white",
    dark: false,
    colors: { paper: "#ffffff", paperWarm: "#f4f4f4", ink: "#141414", inkSoft: "#4d4d4d", line: "#dedede", accent: "#333333", accentInk: "#ffffff" },
  },
  gabi: {
    name: "Gabi",
    description: "Night and gold",
    dark: true,
    colors: { paper: "#141a24", paperWarm: "#1b2230", ink: "#f2ede3", inkSoft: "#c9c2b4", line: "#313a4a", accent: "#d7b46a", accentInk: "#141a24" },
  },
  kape: {
    name: "Kape",
    description: "Coffee and caramel",
    dark: true,
    colors: { paper: "#1d1714", paperWarm: "#261e1a", ink: "#f3e9df", inkSoft: "#cbb9a8", line: "#3b302a", accent: "#d9a066", accentInk: "#1d1714" },
  },
} as const satisfies Record<string, { name: string; description: string; dark: boolean; colors: ThemeColors }>;

export type ThemeId = keyof typeof THEME_INFO;
export const THEME_IDS = Object.keys(THEME_INFO) as ThemeId[];
