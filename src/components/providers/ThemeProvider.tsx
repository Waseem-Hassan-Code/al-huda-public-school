"use client";

import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  alpha,
  createTheme,
  ThemeProvider as MUIThemeProvider,
} from "@mui/material/styles";
import { APP_THEMES, THEME_CHANGED, storedTheme, themeById, themeVars, type AppTheme } from "@/lib/app-themes";
import CssBaseline from "@mui/material/CssBaseline";
import { EmotionRegistry } from "./EmotionRegistry";
import ThermalPrintPatch from "@/components/print/ThermalPrintPatch";

// Before the page is drawn in the browser (no flash of the wrong colours)
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

// Soft, even depth for every card and panel
const SOFT = "0 1px 2px rgba(16,24,40,0.04), 0 6px 20px rgba(16,24,40,0.06)";
const EDGE = "1px solid rgba(16,24,40,0.07)";

function makeTheme(t: AppTheme) {
  return createTheme({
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
          borderRadius: 10,
          padding: "8px 16px",
        },
        contained: {
          boxShadow: "none",
          "&:hover": {
            boxShadow: `0 6px 16px ${alpha(t.primary, 0.28)}`,
          },
        },
        outlined: {
          borderColor: alpha(t.primary, 0.35),
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 14,
          boxShadow: SOFT,
          border: EDGE,
        },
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
          borderRadius: 14,
        },
        // Raised panels all look the same: soft shadow and a hairline edge
        elevation1: { boxShadow: SOFT, border: EDGE },
        elevation2: { boxShadow: SOFT, border: EDGE },
        elevation3: { boxShadow: SOFT, border: EDGE },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          "& .MuiOutlinedInput-root": {
            borderRadius: 10,
          },
        },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          "& .MuiTableCell-head": {
            fontWeight: 700,
            fontSize: "0.8rem",
            color: t.ink,
            backgroundColor: alpha(t.primary, 0.045),
            borderBottom: `1px solid ${alpha(t.primary, 0.12)}`,
          },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: { borderColor: "rgba(16,24,40,0.06)" },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: { "&.MuiTableRow-hover:hover": { backgroundColor: alpha(t.primary, 0.035) } },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 600,
          borderRadius: 8,
        },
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
    MuiLinearProgress: {
      styleOverrides: {
        root: { borderRadius: 6 },
      },
    },
    // Pop-up windows: rounded, soft shadow, gentle scale-in, blurred backdrop
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 20,
          boxShadow: `0 24px 70px ${alpha(t.navFrom, 0.3)}`,
          border: "1px solid rgba(13,42,92,0.06)",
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
          backgroundColor: "#f8fafd",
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
          borderRadius: 12,
        },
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
  const theme = useMemo(() => makeTheme(choice), [choice]);
  return (
    <EmotionRegistry>
      <MUIThemeProvider theme={theme}>
        <CssBaseline />
        <ThermalPrintPatch />
        {children}
      </MUIThemeProvider>
    </EmotionRegistry>
  );
}
