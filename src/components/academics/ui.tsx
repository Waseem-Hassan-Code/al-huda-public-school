"use client";
// Shared pieces for the Classes and Subjects screens: dialog frame, colours, small bits.
import React, { useState } from "react";
import { Avatar, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, IconButton, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { Close } from "@mui/icons-material";

export const BRAND = { navy: "#0d2a5c", blue: "#1a4a9c", sky: "#2f6fd1", gold: "#f5b301" };
export const HERO_BG = "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 60%, var(--hero-to) 100%)";

const PALETTE = ["#1a73e8", "#0f9d58", "#e8710a", "#9334e6", "#d93025", "#00897b", "#c2185b", "#5c6bc0", "#f4511e", "#7cb342", "#3949ab", "#8d6e63"];
/** A steady colour for a name (same subject, same colour everywhere) */
export function colorFor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

/** Rounded dialog with an icon header, used by every Classes and Subjects popup */
/**
 * After the last popup closes, make sure the page can scroll again (a popup that
 * was removed while open could leave the page locked).
 */
export function unlockPage() {
  if (typeof document === "undefined") return;
  if (document.querySelector(".MuiModal-root:not(.MuiModal-hidden)")) return;
  document.body.style.removeProperty("overflow");
  document.body.style.removeProperty("padding-right");
  document.documentElement.style.removeProperty("overflow");
}

export function PremiumDialog(props: {
  open: boolean;
  onClose: () => void;
  icon: React.ReactNode;
  color?: string;
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: "xs" | "sm" | "md" | "lg";
  primary?: { label: string; onClick: () => void; disabled?: boolean; busy?: boolean; color?: "primary" | "error" };
  secondaryLabel?: string;
  footerStart?: React.ReactNode;
}) {
  const color = props.color ?? BRAND.blue;
  // Closing plays the closing animation first; onClose (which removes the popup) runs after it
  const [visible, setVisible] = useState(true);
  const close = () => setVisible(false);
  return (
    <Dialog
      open={props.open && visible}
      onClose={props.primary?.busy ? undefined : close}
      slotProps={{
        paper: { sx: { borderRadius: "16px", overflow: "hidden" } },
        transition: {
          onExited: () => {
            props.onClose();
            setTimeout(unlockPage, 0);
          },
        },
      }}
      maxWidth={props.maxWidth ?? "sm"}
      fullWidth
    >
      <Box
        sx={{
          px: 3,
          py: 2.25,
          display: "flex",
          alignItems: "center",
          gap: 1.75,
          background: `linear-gradient(135deg, ${alpha(color, 0.1)} 0%, ${alpha(color, 0.02)} 100%)`,
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        <Avatar sx={{ bgcolor: alpha(color, 0.14), color, width: 46, height: 46, borderRadius: "12px" }}>{props.icon}</Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h6" fontWeight={800} lineHeight={1.25} noWrap>
            {props.title}
          </Typography>
          {props.subtitle && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
              {props.subtitle}
            </Typography>
          )}
        </Box>
        <IconButton onClick={close} disabled={props.primary?.busy} size="small">
          <Close fontSize="small" />
        </IconButton>
      </Box>
      <DialogContent sx={{ px: 3, py: 2.5 }}>{props.children}</DialogContent>
      <DialogActions sx={{ px: 3, py: 2, borderTop: 1, borderColor: "divider", bgcolor: (t) => alpha(t.palette.text.primary, 0.015) }}>
        <Box sx={{ flex: 1 }}>{props.footerStart}</Box>
        <Button onClick={close} disabled={props.primary?.busy} sx={{ borderRadius: "10px", px: 2 }}>
          {props.secondaryLabel ?? "Cancel"}
        </Button>
        {props.primary && (
          <Button
            variant="contained"
            color={props.primary.color ?? "primary"}
            onClick={props.primary.onClick}
            disabled={props.primary.disabled || props.primary.busy}
            startIcon={props.primary.busy ? <CircularProgress size={16} color="inherit" /> : undefined}
            sx={{ borderRadius: "10px", px: 2.5, fontWeight: 700, boxShadow: "none" }}
          >
            {props.primary.label}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

/** Small label + value used in cards */
export function Stat({ label, value, color }: { label: string; value: React.ReactNode; color?: string }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ display: "block", lineHeight: 1.2 }}>
        {label}
      </Typography>
      <Typography fontWeight={800} sx={{ color, lineHeight: 1.4 }}>
        {value}
      </Typography>
    </Box>
  );
}
