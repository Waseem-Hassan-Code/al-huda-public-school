// The app's colour themes (chosen per computer from the top bar). Each sets the
// whole look together: buttons and links, the menu and top bar, accents and the
// page background, so every screen matches.

export interface AppTheme {
  id: string;
  name: string;
  /** Buttons, links, selected tabs */
  primary: string;
  primaryLight: string;
  primaryDark: string;
  /** Headings and strong text */
  ink: string;
  /** Page background */
  bg: string;
  /** Side menu: top, middle and bottom of its gradient, and the soft light in its corner */
  navFrom: string;
  navMid: string;
  navTo: string;
  navGlow: string;
  /** Top bar gradient and its colour once the page scrolls */
  barFrom: string;
  barTo: string;
  barSolid: string;
  /** Selected menu item marker, avatar ring */
  accent: string;
  accent2: string;
}

export const APP_THEMES: AppTheme[] = [
  {
    id: "campusly",
    name: "Campusly Blue",
    primary: "#1a4fb0",
    primaryLight: "#5e8ff0",
    primaryDark: "#0d2f73",
    ink: "#0d2a5c",
    bg: "#f4f6fb",
    navFrom: "#0b1f47",
    navMid: "#0e2a5e",
    navTo: "#0b1f47",
    navGlow: "rgba(47,111,209,0.45)",
    barFrom: "#0e2a5e",
    barTo: "#163d82",
    barSolid: "rgba(11,31,71,0.92)",
    accent: "#ffc857",
    accent2: "#ff9f43",
  },
  {
    id: "emerald",
    name: "Emerald",
    primary: "#0f7a5a",
    primaryLight: "#3fb08b",
    primaryDark: "#08503b",
    ink: "#0b3b2e",
    bg: "#f3f7f5",
    navFrom: "#06261d",
    navMid: "#0a3a2c",
    navTo: "#06261d",
    navGlow: "rgba(46,175,130,0.38)",
    barFrom: "#0a3a2c",
    barTo: "#0f5a43",
    barSolid: "rgba(6,38,29,0.93)",
    accent: "#f3c969",
    accent2: "#e9a23b",
  },
  {
    id: "royal",
    name: "Royal Indigo",
    primary: "#4f46c8",
    primaryLight: "#8b84f0",
    primaryDark: "#2f2a8a",
    ink: "#241f5c",
    bg: "#f5f5fb",
    navFrom: "#17133f",
    navMid: "#221c5c",
    navTo: "#17133f",
    navGlow: "rgba(124,108,255,0.42)",
    barFrom: "#221c5c",
    barTo: "#342a8a",
    barSolid: "rgba(23,19,63,0.93)",
    accent: "#f7c873",
    accent2: "#f59e6b",
  },
  {
    id: "maroon",
    name: "Maroon and Gold",
    primary: "#8c1d3a",
    primaryLight: "#c4566f",
    primaryDark: "#5c0f24",
    ink: "#4a1022",
    bg: "#f8f5f4",
    navFrom: "#2b0a14",
    navMid: "#3f0f1e",
    navTo: "#2b0a14",
    navGlow: "rgba(201,74,104,0.35)",
    barFrom: "#3f0f1e",
    barTo: "#621a31",
    barSolid: "rgba(43,10,20,0.93)",
    accent: "#e8c26a",
    accent2: "#d99a3c",
  },
  {
    id: "teal",
    name: "Ocean Teal",
    primary: "#0e7490",
    primaryLight: "#45a9c4",
    primaryDark: "#0a4d61",
    ink: "#0b3a48",
    bg: "#f2f7f9",
    navFrom: "#062a34",
    navMid: "#0a3d4b",
    navTo: "#062a34",
    navGlow: "rgba(34,184,214,0.35)",
    barFrom: "#0a3d4b",
    barTo: "#0e5a6e",
    barSolid: "rgba(6,42,52,0.93)",
    accent: "#ffd27a",
    accent2: "#ff9f6e",
  },
  {
    id: "graphite",
    name: "Graphite",
    primary: "#334155",
    primaryLight: "#64748b",
    primaryDark: "#1e293b",
    ink: "#111827",
    bg: "#f4f5f7",
    navFrom: "#0f1218",
    navMid: "#181c24",
    navTo: "#0f1218",
    navGlow: "rgba(148,163,184,0.22)",
    barFrom: "#181c24",
    barTo: "#262c38",
    barSolid: "rgba(15,18,24,0.94)",
    accent: "#38bdf8",
    accent2: "#818cf8",
  },
  {
    id: "sunrise",
    name: "Sunrise",
    primary: "#c2410c",
    primaryLight: "#f07a43",
    primaryDark: "#8a2c06",
    ink: "#4a1d08",
    bg: "#faf6f2",
    navFrom: "#2a1206",
    navMid: "#3d1a0a",
    navTo: "#2a1206",
    navGlow: "rgba(249,115,22,0.32)",
    barFrom: "#3d1a0a",
    barTo: "#6a2b0e",
    barSolid: "rgba(42,18,6,0.93)",
    accent: "#fcd34d",
    accent2: "#fb923c",
  },
];

export const THEME_STORAGE_KEY = "campusly.appTheme";
export const THEME_CHANGED = "campusly-theme-changed";

export function themeById(id: string | null | undefined): AppTheme {
  return APP_THEMES.find((t) => t.id === id) ?? APP_THEMES[0];
}

export function storedTheme(): AppTheme {
  try {
    return themeById(typeof window !== "undefined" ? window.localStorage.getItem(THEME_STORAGE_KEY) : null);
  } catch {
    return APP_THEMES[0];
  }
}

export function chooseTheme(id: string) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, id);
  } catch {
    /* private mode: just for this visit */
  }
  window.dispatchEvent(new CustomEvent(THEME_CHANGED, { detail: id }));
}

/** CSS variables the menu, top bar and accents read (var(--nav-from) ...). */
export function themeVars(t: AppTheme): Record<string, string> {
  return {
    "--nav-from": t.navFrom,
    "--nav-mid": t.navMid,
    "--nav-to": t.navTo,
    "--nav-glow": t.navGlow,
    "--bar-from": t.barFrom,
    "--bar-to": t.barTo,
    "--bar-solid": t.barSolid,
    "--accent": t.accent,
    "--accent-2": t.accent2,
    "--ink": t.ink,
    "--primary": t.primary,
    "--page-bg": t.bg,
    // Page banners (the coloured header at the top of each page)
    "--hero-from": t.primaryDark,
    "--hero-mid": t.primary,
    "--hero-to": t.primaryLight,
  };
}
