export interface Theme {
  id: string;
  name: string;
  mode: "dark" | "light";
  bg: string;
  bgElev: string;
  ink: string;
  muted: string;
  accent: string;
  accentInk: string;
  red: string;
  line: string;
  grid: string;
  glowA: string;
  glowB: string;
  bubbleBg: string;
  bubbleBorder: string;
  bubbleText: string;
  series: string[];
}

/** Default theme: the deep navy room, warm string lights, and a stocking red. */
export const hearth: Theme = {
  id: "hearth",
  name: "Hearth",
  mode: "dark",
  bg: "#14182e",
  bgElev: "#1c2342",
  ink: "#f4efe4",
  muted: "#b7b3c9",
  accent: "#f0b14a",
  accentInk: "#2a2112",
  red: "#9d2438",
  line: "rgba(240, 177, 74, 0.28)",
  grid: "rgba(244, 239, 228, 0.08)",
  glowA: "rgba(240, 177, 74, 0.2)",
  glowB: "rgba(157, 36, 56, 0.18)",
  bubbleBg: "#171c36",
  bubbleBorder: "#e3b15a",
  bubbleText: "#f4efe4",
  series: ["#f0b14a", "#f2d7a2", "#d4536a", "#8eb7d9", "#c9a4d4", "#8fbf8a"],
};

export const daylight: Theme = {
  id: "daylight",
  name: "Daylight",
  mode: "light",
  bg: "#f6f1e6",
  bgElev: "#fffaf3",
  ink: "#1c2033",
  muted: "#5e5a6e",
  accent: "#a56b12",
  accentInk: "#fffaf3",
  red: "#8d2438",
  line: "rgba(36, 28, 18, 0.14)",
  grid: "rgba(28, 32, 51, 0.08)",
  glowA: "rgba(240, 177, 74, 0.45)",
  glowB: "rgba(157, 36, 56, 0.08)",
  bubbleBg: "#fffdf8",
  bubbleBorder: "#c4923a",
  bubbleText: "#1c2033",
  series: ["#a56b12", "#8d2438", "#2c6e8a", "#3e7a4a", "#7a4e8a", "#b86a2a"],
};

export const themes: Theme[] = [hearth, daylight];

export function themeById(id: string | undefined): Theme {
  return themes.find((theme) => theme.id === id) ?? hearth;
}

export function themeStyle(theme: Theme): Record<string, string> {
  return {
    "--bg": theme.bg,
    "--elev": theme.bgElev,
    "--ink": theme.ink,
    "--muted": theme.muted,
    "--accent": theme.accent,
    "--accent-ink": theme.accentInk,
    "--red": theme.red,
    "--line": theme.line,
    "--grid": theme.grid,
    "--glow-a": theme.glowA,
    "--glow-b": theme.glowB,
    "--bubble-bg": theme.bubbleBg,
    "--bubble-border": theme.bubbleBorder,
    "--bubble-text": theme.bubbleText,
  };
}
