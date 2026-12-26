"use client";
// Desktop app only, at the bottom of the menu: the version this computer runs and
// whether it is up to date, with "Check for updates", the download percentage, and
// "Restart to update" when a new version is ready. The desktop app pushes its update
// state into the page ("campusly:update"); the buttons answer through console.info.
// In the web app this shows nothing.
import { useEffect, useState } from "react";
import { Box, CircularProgress, Tooltip, Typography } from "@mui/material";
import { CheckCircleOutline as OkIcon, ErrorOutline as ErrIcon, Refresh as CheckIcon, SystemUpdateAlt as ReadyIcon } from "@mui/icons-material";

type UpdateState = {
  state: "idle" | "checking" | "up-to-date" | "downloading" | "ready" | "error";
  current: string;
  version?: string;
  percent?: number;
};
type W = Window & { __campuslyUpdate?: UpdateState };

export default function AppVersion({ collapsed }: { collapsed?: boolean }) {
  const [u, setU] = useState<UpdateState | null>(null);
  useEffect(() => {
    const w = window as W;
    if (w.__campuslyUpdate) setU(w.__campuslyUpdate);
    const on = (e: Event) => setU((e as CustomEvent<UpdateState>).detail);
    window.addEventListener("campusly:update", on);
    return () => window.removeEventListener("campusly:update", on);
  }, []);
  if (!u) return null;

  const action =
    u.state === "ready"
      ? { text: `Restart to update to ${u.version}`, icon: <ReadyIcon sx={{ fontSize: 16 }} />, color: "#86efac", onClick: () => console.info("campusly:update:restart") }
      : u.state === "downloading"
        ? { text: `Downloading ${u.version ?? "update"}: ${Math.floor(u.percent ?? 0)}%`, icon: <CircularProgress size={13} thickness={6} variant="determinate" value={u.percent ?? 0} sx={{ color: "#93c5fd" }} />, color: "#93c5fd" }
        : u.state === "checking"
          ? { text: "Checking for updates...", icon: <CircularProgress size={13} thickness={6} sx={{ color: "rgba(255,255,255,0.7)" }} />, color: "rgba(255,255,255,0.7)" }
          : u.state === "up-to-date"
            ? { text: "Up to date · Check again", icon: <OkIcon sx={{ fontSize: 16 }} />, color: "rgba(255,255,255,0.7)", onClick: () => console.info("campusly:update:check") }
            : u.state === "error"
              ? { text: "Could not check · Try again", icon: <ErrIcon sx={{ fontSize: 16 }} />, color: "#fca5a5", onClick: () => console.info("campusly:update:check") }
              : { text: "Check for updates", icon: <CheckIcon sx={{ fontSize: 16 }} />, color: "rgba(255,255,255,0.7)", onClick: () => console.info("campusly:update:check") };

  if (collapsed) {
    return (
      <Tooltip title={`Version ${u.current} · ${action.text}`} placement="right">
        <Box onClick={action.onClick} sx={{ mt: 1, display: "flex", justifyContent: "center", color: action.color, cursor: action.onClick ? "pointer" : "default" }}>
          {action.icon}
        </Box>
      </Tooltip>
    );
  }
  return (
    <Box sx={{ mt: 1, px: 1, display: "flex", alignItems: "center", gap: 1 }}>
      <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.5)", whiteSpace: "nowrap" }}>
        Version {u.current}
      </Typography>
      <Box
        component={action.onClick ? "button" : "div"}
        onClick={action.onClick}
        sx={{
          ml: "auto",
          display: "flex",
          alignItems: "center",
          gap: 0.6,
          minWidth: 0,
          border: "none",
          background: "none",
          p: 0,
          color: action.color,
          font: "inherit",
          fontSize: 12,
          fontWeight: u.state === "ready" ? 800 : 600,
          cursor: action.onClick ? "pointer" : "default",
          "&:hover": action.onClick ? { textDecoration: "underline" } : undefined,
        }}
      >
        {action.icon}
        <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {action.text}
        </Box>
      </Box>
    </Box>
  );
}
