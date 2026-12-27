"use client";

import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  alpha,
  createTheme,
  ThemeProvider as MUIThemeProvider,
} from "@mui/material/styles";
import { APP_THEMES, THEME_CHANGED, storedTheme, themeById, themeVars, type AppTheme } from "@/lib/app-themes";
import CssBaseline from "@mui/material/CssBaseline";
import createCache from "@emotion/cache";
import { CacheProvider } from "@emotion/react";
import rtlPlugin from "stylis-plugin-rtl";
import i18n from "@/lib/i18n";
import { useAppDispatch, useAppSelector } from "@/store";
import { setLanguage } from "@/store/uiSlice";
import { EmotionRegistry } from "./EmotionRegistry";
import ThermalPrintPatch from "@/components/print/ThermalPrintPatch";

// Before the page is drawn in the browser (no flash of the wrong colours)
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

// Frosted glass for every card and panel: a see-through white over the page's soft
// colour glows (MainLayout), a bright rim and a soft, even depth
const SOFT = "0 1px 2px rgba(16,24,40,0.04), 0 10px 30px rgba(16,24,40,0.07), inset 0 1px 0 rgba(255,255,255,0.85)";
const EDGE = "1px solid rgba(255,255,255,0.72)";
const GLASS = {
  backgroundColor: "rgba(255,255,255,0.74)",
  backdropFilter: "blur(16px) saturate(160%)",
  WebkitBackdropFilter: "blur(16px) saturate(160%)",
  border: EDGE,
  boxShadow: SOFT,
} as const;

// Urdu: the whole app reads right to left. MUI mirrors its components (the menu
// moves to the right) and this style cache flips every margin, padding and
// position, so nothing hides under the menu.
const rtlCache = typeof window !== "undefined" ? createCache({ key: "muirtl", stylisPlugins: [rtlPlugin] }) : null;
const LANGUAGE_KEY = "campusly.language";

function makeTheme(t: AppTheme, direction: "ltr" | "rtl" = "ltr") {
  return createTheme({
  direction,
  palette: {
    primary: {
      main: t.primary,
      light: t.primaryLight,
      dark: t.primaryDark,
      contrastText: "#ffffff",
    },
    secondary: {
      main: "#2e7d32", // Green - Islamic/educational
      light: "#60ad5e",
      dark: "#005005",
      contrastText: "#ffffff",
    },
    error: {
      main: "#d32f2f",
    },
    warning: {
      main: "#ed6c02",
    },
    info: {
      main: "#0288d1",
    },
    success: {
      main: "#2e7d32",
    },
    background: {
      default: t.bg,
      paper: "#ffffff",
    },
    text: {
      primary: "#1a1a2e",
      secondary: "#64748b",
    },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h1: { fontWeight: 700, fontSize: "2.5rem" },
    h2: { fontWeight: 700, fontSize: "2rem" },
    h3: { fontWeight: 600, fontSize: "1.75rem" },
    // No colour here: headings take the colour of where they sit (white on banners)
    h4: { fontWeight: 800, fontSize: "1.5rem", letterSpacing: "-0.02em" },
    h5: { fontWeight: 800, fontSize: "1.25rem", letterSpacing: "-0.01em" },
    h6: { fontWeight: 700, fontSize: "1rem" },
    body1: { fontSize: "0.95rem" },
    body2: { fontSize: "0.875rem" },
  },
  shape: {
    borderRadius: 10,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: "none",
          fontWeight: 600,
          borderRadius: 12,
          padding: "8px 16px",
        },
        contained: {
          boxShadow: "none",
          transition: "transform .15s ease, box-shadow .2s ease, background .2s ease",
          "&:hover": {
            boxShadow: `0 8px 20px ${alpha(t.primary, 0.28)}`,
            transform: "translateY(-1px)",
          },
          "&:active": { transform: "none" },
        },
        outlined: {
          borderColor: alpha(t.primary, 0.35),
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: { borderRadius: 18, ...GLASS },
      },
    },
    // The sidebar and the top bar sit flush with the window edges: no rounded corners
    MuiDrawer: {
      styleOverrides: {
        paper: { borderRadius: 0 },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: { borderRadius: 0 },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: 18,
        },
        // Panels on the page are glass. Flat ones (elevation 0) too, unless the page
        // gives them their own colour; the menu, top bar and pop-ups have their own look
        elevation0: { backgroundColor: "rgba(255,255,255,0.74)", backdropFilter: "blur(16px) saturate(160%)", WebkitBackdropFilter: "blur(16px) saturate(160%)" },
        elevation1: GLASS,
        elevation2: GLASS,
        elevation3: GLASS,
        outlined: { ...GLASS, borderColor: "rgba(255,255,255,0.72)" },
      },
    },
    // Drop-down lists and menus: brighter glass, rounded items
    MuiPopover: {
      styleOverrides: {
        paper: {
          borderRadius: 14,
          backgroundColor: "rgba(255,255,255,0.9)",
          backdropFilter: "blur(20px) saturate(170%)",
          WebkitBackdropFilter: "blur(20px) saturate(170%)",
          border: "1px solid rgba(255,255,255,0.8)",
          boxShadow: `0 18px 50px ${alpha(t.navFrom, 0.18)}, 0 2px 6px rgba(16,24,40,0.06)`,
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        list: { padding: 6 },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          borderRadius: 9,
          margin: "1px 0",
          fontSize: "0.9rem",
          "&.Mui-selected": { backgroundColor: alpha(t.primary, 0.1), fontWeight: 700 },
          "&.Mui-selected:hover": { backgroundColor: alpha(t.primary, 0.14) },
        },
      },
    },
    MuiAutocomplete: {
      styleOverrides: {
        paper: {
          borderRadius: 14,
          backgroundColor: "rgba(255,255,255,0.92)",
          backdropFilter: "blur(20px)",
          boxShadow: `0 18px 50px ${alpha(t.navFrom, 0.18)}`,
        },
        option: { borderRadius: 9, margin: "1px 6px" },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: alpha(t.navFrom, 0.92),
          backdropFilter: "blur(8px)",
          borderRadius: 9,
          fontSize: "0.78rem",
          fontWeight: 500,
          padding: "6px 10px",
          boxShadow: "0 8px 20px rgba(0,0,0,0.18)",
        },
        arrow: { color: alpha(t.navFrom, 0.92) },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          "& .MuiOutlinedInput-root": {
            borderRadius: 12,
          },
        },
      },
    },
    // Inputs: soft white over the glass, a ring in the theme colour when focused
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          backgroundColor: "rgba(255,255,255,0.7)",
          transition: "box-shadow .2s ease, background-color .2s ease",
          "& .MuiOutlinedInput-notchedOutline": { borderColor: alpha(t.ink, 0.14), transition: "border-color .2s ease" },
          "&:hover:not(.Mui-disabled) .MuiOutlinedInput-notchedOutline": { borderColor: alpha(t.primary, 0.45) },
          "&.Mui-focused": { backgroundColor: "#fff", boxShadow: `0 0 0 4px ${alpha(t.primary, 0.12)}` },
          "&.Mui-disabled": { backgroundColor: "rgba(241,245,249,0.6)" },
        },
      },
    },
    // Tables: a frosted header with small capital labels, airy rows that light up on hover
    MuiTableContainer: {
      styleOverrides: {
        root: { borderRadius: 18 },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          "& .MuiTableCell-head": {
            fontWeight: 800,
            fontSize: "0.72rem",
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: alpha(t.ink, 0.72),
            backgroundColor: alpha(t.primary, 0.05),
            borderBottom: `1px solid ${alpha(t.primary, 0.12)}`,
            whiteSpace: "nowrap",
            paddingTop: 12,
            paddingBottom: 12,
          },
          // Sticky headers stay readable over the rows scrolling under them
          "& .MuiTableCell-stickyHeader": { backgroundColor: "rgba(244,247,253,0.94)", backdropFilter: "blur(10px)" },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: { borderColor: "rgba(16,24,40,0.06)" },
        body: { paddingTop: 12, paddingBottom: 12 },
        sizeSmall: { paddingTop: 8, paddingBottom: 8 },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          transition: "background-color .15s ease",
          "&.MuiTableRow-hover:hover": { backgroundColor: alpha(t.primary, 0.045) },
          "&.Mui-selected, &.Mui-selected:hover": { backgroundColor: alpha(t.primary, 0.08) },
          "&:last-of-type > .MuiTableCell-body": { borderBottom: 0 },
        },
      },
    },
    MuiTablePagination: {
      styleOverrides: {
        root: { borderTop: "1px solid rgba(16,24,40,0.06)" },
        selectLabel: { fontSize: "0.82rem" },
        displayedRows: { fontSize: "0.82rem", fontWeight: 600 },
      },
    },
    MuiSkeleton: {
      styleOverrides: {
        root: { borderRadius: 8 },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 600,
          borderRadius: 9,
        },
        outlined: { backgroundColor: "rgba(255,255,255,0.5)" },
      },
    },
    MuiTabs: {
      styleOverrides: {
        indicator: { height: 3, borderRadius: 3 },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: { textTransform: "none", fontWeight: 700, fontSize: "0.92rem" },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          textTransform: "none",
          fontWeight: 600,
          "&.Mui-selected": { backgroundColor: alpha(t.primary, 0.1), color: t.primaryDark },
        },
      },
    },
    // Pop-up windows: rounded, soft shadow, gentle scale-in, blurred backdrop
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 22,
          backgroundColor: "rgba(255,255,255,0.9)",
          backdropFilter: "blur(22px) saturate(170%)",
          WebkitBackdropFilter: "blur(22px) saturate(170%)",
          boxShadow: `0 30px 80px ${alpha(t.navFrom, 0.3)}`,
          border: "1px solid rgba(255,255,255,0.8)",
          animation: "dialogIn .28s cubic-bezier(.2,.8,.2,1)",
          "@keyframes dialogIn": {
            from: { opacity: 0, transform: "translateY(12px) scale(.97)" },
            to: { opacity: 1, transform: "none" },
          },
          "& .MuiOutlinedInput-root": { borderRadius: 10, backgroundColor: "#fafbfe" },
          "& .MuiOutlinedInput-root.Mui-focused": { backgroundColor: "#fff", boxShadow: `0 0 0 4px ${alpha(t.primary, 0.12)}` },
          // Space between the title bar and the content
          "& .MuiDialogTitle-root + .MuiDialogContent-root": { paddingTop: 20 },
        },
      },
    },
    MuiBackdrop: {
      styleOverrides: {
        root: {
          "&:not(.MuiBackdrop-invisible)": {
            backgroundColor: alpha(t.navFrom, 0.42),
            backdropFilter: "blur(3px)",
          },
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          fontWeight: 800,
          fontSize: "1.2rem",
          color: t.ink,
          padding: "20px 24px 14px",
          background: `linear-gradient(180deg, ${alpha(t.primary, 0.06)}, ${alpha(t.primary, 0)})`,
          borderBottom: "1px solid rgba(13,42,92,0.08)",
          position: "relative",
          "&::before": {
            content: '""',
            position: "absolute",
            left: 0,
            top: 0,
            right: 0,
            height: 4,
            background: `linear-gradient(90deg, ${t.primaryDark}, ${t.primary}, ${t.primaryLight})`,
          },
        },
      },
    },
    MuiDialogContent: {
      styleOverrides: {
        root: { padding: "20px 24px" },
        dividers: { borderColor: "rgba(13,42,92,0.08)" },
      },
    },
    MuiDialogActions: {
      styleOverrides: {
        root: {
          padding: "14px 24px",
          gap: 8,
          backgroundColor: "rgba(248,250,253,0.7)",
          borderTop: "1px solid rgba(13,42,92,0.08)",
          "& .MuiButton-contained": {
            borderRadius: 10,
            paddingLeft: 20,
            paddingRight: 20,
            boxShadow: `0 6px 16px ${alpha(t.primary, 0.25)}`,
          },
          "& .MuiButton-root": { borderRadius: 10 },
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 14,
          backdropFilter: "blur(10px)",
          border: "1px solid rgba(255,255,255,0.6)",
          alignItems: "center",
        },
        action: { paddingTop: 0 },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: { borderRadius: 6, height: 6, backgroundColor: alpha(t.primary, 0.1) },
        bar: { borderRadius: 6 },
      },
    },
    MuiSwitch: {
      styleOverrides: {
        track: { borderRadius: 12 },
      },
    },
  },
  });
}

/** The colour theme chosen on this computer (top bar), applied to every screen at once. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [choice, setChoice] = useState<AppTheme>(APP_THEMES[0]);
  useIsoLayoutEffect(() => {
    setChoice(storedTheme());
    const onChange = (e: Event) => setChoice(themeById((e as CustomEvent<string>).detail));
    window.addEventListener(THEME_CHANGED, onChange);
    return () => window.removeEventListener(THEME_CHANGED, onChange);
  }, []);
  // The menu and top bar read these
  useIsoLayoutEffect(() => {
    const root = document.documentElement;
    for (const [k, v] of Object.entries(themeVars(choice))) root.style.setProperty(k, v);
    root.dataset.appTheme = choice.id;
  }, [choice]);
  // The language chosen on this computer: remembered, and it sets the reading direction
  const dispatch = useAppDispatch();
  const language = useAppSelector((st) => (st.ui as { language: "en" | "ur" }).language);
  useIsoLayoutEffect(() => {
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem(LANGUAGE_KEY);
    } catch {}
    if (saved === "ur" || saved === "en") dispatch(setLanguage(saved));
  }, [dispatch]);
  useIsoLayoutEffect(() => {
    const root = document.documentElement;
    root.dir = language === "ur" ? "rtl" : "ltr";
    root.lang = language === "ur" ? "ur" : "en";
    if (i18n.language !== language) void i18n.changeLanguage(language);
    try {
      window.localStorage.setItem(LANGUAGE_KEY, language);
    } catch {}
  }, [language]);
  const rtl = language === "ur";
  const theme = useMemo(() => makeTheme(choice, rtl ? "rtl" : "ltr"), [choice, rtl]);
  const content = (
    <MUIThemeProvider theme={theme}>
      <CssBaseline />
      <ThermalPrintPatch />
      {children}
    </MUIThemeProvider>
  );
  return <EmotionRegistry>{rtl && rtlCache ? <CacheProvider value={rtlCache}>{content}</CacheProvider> : content}</EmotionRegistry>;
}
