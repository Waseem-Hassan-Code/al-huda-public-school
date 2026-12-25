"use client";

import {
  createTheme,
  ThemeProvider as MUIThemeProvider,
} from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import { EmotionRegistry } from "./EmotionRegistry";
import ThermalPrintPatch from "@/components/print/ThermalPrintPatch";

const theme = createTheme({
  palette: {
    primary: {
      main: "#1565c0", // Blue - professional school color
      light: "#5e92f3",
      dark: "#003c8f",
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
      default: "#f5f7fa",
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
    h4: { fontWeight: 600, fontSize: "1.5rem" },
    h5: { fontWeight: 600, fontSize: "1.25rem" },
    h6: { fontWeight: 600, fontSize: "1rem" },
    body1: { fontSize: "0.95rem" },
    body2: { fontSize: "0.875rem" },
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: "none",
          fontWeight: 600,
          borderRadius: 8,
          padding: "8px 16px",
        },
        contained: {
          boxShadow: "none",
          "&:hover": {
            boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          boxShadow: "0 2px 12px rgba(0,0,0,0.08)",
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
          borderRadius: 12,
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          "& .MuiOutlinedInput-root": {
            borderRadius: 8,
          },
        },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          "& .MuiTableCell-head": {
            fontWeight: 600,
            backgroundColor: "#f8fafc",
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 500,
        },
      },
    },
    // Pop-up windows: rounded, soft shadow, gentle scale-in, blurred backdrop
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 20,
          boxShadow: "0 24px 70px rgba(13,42,92,0.28)",
          border: "1px solid rgba(13,42,92,0.06)",
          animation: "dialogIn .28s cubic-bezier(.2,.8,.2,1)",
          "@keyframes dialogIn": {
            from: { opacity: 0, transform: "translateY(12px) scale(.97)" },
            to: { opacity: 1, transform: "none" },
          },
          "& .MuiOutlinedInput-root": { borderRadius: 10, backgroundColor: "#fafbfe" },
          "& .MuiOutlinedInput-root.Mui-focused": { backgroundColor: "#fff", boxShadow: "0 0 0 4px rgba(26,74,156,0.12)" },
          // Space between the title bar and the content
          "& .MuiDialogTitle-root + .MuiDialogContent-root": { paddingTop: 20 },
        },
      },
    },
    MuiBackdrop: {
      styleOverrides: {
        root: {
          "&:not(.MuiBackdrop-invisible)": {
            backgroundColor: "rgba(11,31,71,0.42)",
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
          color: "#0d2a5c",
          padding: "20px 24px 14px",
          background: "linear-gradient(180deg, rgba(26,74,156,0.06), rgba(26,74,156,0))",
          borderBottom: "1px solid rgba(13,42,92,0.08)",
          position: "relative",
          "&::before": {
            content: '""',
            position: "absolute",
            left: 0,
            top: 0,
            right: 0,
            height: 4,
            background: "linear-gradient(90deg, #0d2a5c, #1a4a9c, #4f8cff)",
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
            boxShadow: "0 6px 16px rgba(26,74,156,0.25)",
          },
          "& .MuiButton-root": { borderRadius: 10 },
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 8,
        },
      },
    },
  },
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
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
