"use client";

// Top bar: choose the app's colour theme (kept on this computer).
import { useEffect, useState } from "react";
import { Box, IconButton, Menu, Tooltip, Typography } from "@mui/material";
import { Check as CheckIcon, PaletteOutlined as PaletteIcon } from "@mui/icons-material";
import { APP_THEMES, THEME_CHANGED, chooseTheme, storedTheme } from "@/lib/app-themes";

export default function ThemePicker({ buttonSx }: { buttonSx: object }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [current, setCurrent] = useState(APP_THEMES[0].id);
  useEffect(() => {
    setCurrent(storedTheme().id);
    const on = (e: Event) => setCurrent((e as CustomEvent<string>).detail);
    window.addEventListener(THEME_CHANGED, on);
    return () => window.removeEventListener(THEME_CHANGED, on);
  }, []);
  return (
    <>
      <Tooltip title="Colour theme">
        <IconButton onClick={(e) => setAnchor(e.currentTarget)} sx={buttonSx} aria-label="Colour theme">
          <PaletteIcon />
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { mt: 1, borderRadius: "16px", p: 1.5, width: 320 } } }}
      >
        <Typography sx={{ fontWeight: 800, px: 0.5, mb: 1.25 }}>Colour theme</Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
          {APP_THEMES.map((t) => {
            const on = t.id === current;
            return (
              <Box
                key={t.id}
                role="button"
                tabIndex={0}
                onClick={() => chooseTheme(t.id)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && chooseTheme(t.id)}
                sx={{
                  borderRadius: "12px",
                  overflow: "hidden",
                  cursor: "pointer",
                  border: "2px solid",
                  borderColor: on ? t.primary : "rgba(16,24,40,0.08)",
                  transition: "border-color .15s, transform .15s",
                  "&:hover": { transform: "translateY(-1px)", borderColor: on ? t.primary : "rgba(16,24,40,0.2)" },
                }}
              >
                {/* A tiny picture of the app in this theme: menu, top bar, page and a button */}
                <Box sx={{ display: "flex", height: 52 }}>
                  <Box sx={{ width: 22, background: `linear-gradient(180deg, ${t.navFrom}, ${t.navMid})`, position: "relative" }}>
                    <Box sx={{ position: "absolute", left: 5, top: 10, width: 12, height: 3, borderRadius: 2, bgcolor: t.accent }} />
                    <Box sx={{ position: "absolute", left: 5, top: 18, width: 10, height: 3, borderRadius: 2, bgcolor: "rgba(255,255,255,.4)" }} />
                    <Box sx={{ position: "absolute", left: 5, top: 26, width: 10, height: 3, borderRadius: 2, bgcolor: "rgba(255,255,255,.4)" }} />
                  </Box>
                  <Box sx={{ flex: 1, bgcolor: t.bg, display: "flex", flexDirection: "column" }}>
                    <Box sx={{ height: 12, background: `linear-gradient(90deg, ${t.barFrom}, ${t.barTo})` }} />
                    <Box sx={{ flex: 1, p: "6px", display: "flex", gap: "5px", alignItems: "flex-start" }}>
                      <Box sx={{ flex: 1, height: 22, bgcolor: "#fff", borderRadius: "4px", border: "1px solid rgba(16,24,40,.06)" }} />
                      <Box sx={{ width: 22, height: 9, bgcolor: t.primary, borderRadius: "3px" }} />
                    </Box>
                  </Box>
                </Box>
                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", px: 1, py: 0.6, bgcolor: "#fff" }}>
                  <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: t.ink }} noWrap>
                    {t.name}
                  </Typography>
                  {on && <CheckIcon sx={{ fontSize: 16, color: t.primary }} />}
                </Box>
              </Box>
            );
          })}
        </Box>
      </Menu>
    </>
  );
}
