"use client";
// The School App screen's look: frosted glass cards over soft colour, a glass dialog
// for every form, and a "sent" tick that plays when something reaches the app.
import { Box, Dialog, IconButton, Stack, Typography } from "@mui/material";
import { keyframes } from "@mui/material/styles";
import { Close as CloseIcon } from "@mui/icons-material";
import { fadeUp } from "@/components/ui/motion";

export const glass = {
  borderRadius: "22px",
  bgcolor: "rgba(255,255,255,0.62)",
  backdropFilter: "blur(16px) saturate(160%)",
  WebkitBackdropFilter: "blur(16px) saturate(160%)",
  border: "1px solid rgba(255,255,255,0.75)",
  boxShadow: "0 10px 34px rgba(13,42,92,0.08), inset 0 1px 0 rgba(255,255,255,0.8)",
} as const;

export const glassHover = {
  transition: "transform .2s ease, box-shadow .2s ease, background .2s",
  "&:hover": { transform: "translateY(-2px)", boxShadow: "0 16px 40px rgba(13,42,92,0.12), inset 0 1px 0 rgba(255,255,255,0.8)", bgcolor: "rgba(255,255,255,0.75)" },
} as const;

export const label = { fontSize: 11.5, fontWeight: 800, letterSpacing: ".9px", color: "text.secondary", textTransform: "uppercase" } as const;

/** Soft colour behind the glass (fixed, so cards blur it as the page scrolls) */
export function GlassBackdrop() {
  return (
    <Box aria-hidden sx={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", zIndex: 0 }}>
      <Box sx={{ position: "absolute", width: 520, height: 520, left: -160, top: 120, borderRadius: "50%", background: "radial-gradient(circle, rgba(94,143,240,.28), transparent 65%)" }} />
      <Box sx={{ position: "absolute", width: 480, height: 480, right: -120, top: 360, borderRadius: "50%", background: "radial-gradient(circle, rgba(168,85,247,.16), transparent 65%)" }} />
      <Box sx={{ position: "absolute", width: 420, height: 420, left: "40%", bottom: -160, borderRadius: "50%", background: "radial-gradient(circle, rgba(16,185,129,.14), transparent 65%)" }} />
    </Box>
  );
}

/** A glass dialog with a coloured header: every form on the screen opens in one */
export function GlassDialog({
  open,
  onClose,
  icon,
  title,
  subtitle,
  color = "var(--hero-mid)",
  children,
  width = 560,
  locked,
}: {
  open: boolean;
  onClose: () => void;
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  color?: string;
  children: React.ReactNode;
  width?: number;
  locked?: boolean;
}) {
  return (
    <Dialog
      open={open}
      onClose={locked ? undefined : onClose}
      fullWidth
      PaperProps={{
        sx: {
          maxWidth: width,
          borderRadius: "24px",
          overflow: "hidden",
          bgcolor: "rgba(255,255,255,0.86)",
          backdropFilter: "blur(20px) saturate(170%)",
          border: "1px solid rgba(255,255,255,0.8)",
          boxShadow: "0 30px 80px rgba(13,42,92,.28)",
        },
      }}
      slotProps={{ backdrop: { sx: { bgcolor: "rgba(13,25,55,.35)", backdropFilter: "blur(4px)" } } }}
    >
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ px: 3, py: 2.25, color: "white", background: `linear-gradient(120deg, var(--hero-from), ${color})` }}>
        <Box sx={{ width: 42, height: 42, borderRadius: "13px", bgcolor: "rgba(255,255,255,.18)", border: "1px solid rgba(255,255,255,.3)", display: "grid", placeItems: "center" }}>{icon}</Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 800, fontSize: 18 }}>{title}</Typography>
          {subtitle && <Typography sx={{ fontSize: 13, opacity: 0.85 }}>{subtitle}</Typography>}
        </Box>
        <IconButton onClick={onClose} disabled={locked} sx={{ color: "white" }}>
          <CloseIcon />
        </IconButton>
      </Stack>
      <Box sx={{ p: 3, animation: `${fadeUp} .35s ease both` }}>{children}</Box>
    </Dialog>
  );
}

const draw = keyframes`to { stroke-dashoffset: 0; }`;
const ring = keyframes`
  0% { transform: scale(.6); opacity: 0; }
  60% { transform: scale(1.06); opacity: 1; }
  100% { transform: scale(1); }
`;
const fly = keyframes`
  0% { transform: translate(0,0) rotate(0); opacity: 1; }
  100% { transform: translate(60px,-60px) rotate(-20deg); opacity: 0; }
`;

/** Plays while sending (a paper plane flies) and when sent (a tick draws itself) */
export function SendAnimation({ state, sentText, sendingText }: { state: "sending" | "sent"; sentText: string; sendingText: string }) {
  return (
    <Stack alignItems="center" spacing={2} sx={{ py: 4 }}>
      {state === "sending" ? (
        <Box sx={{ position: "relative", width: 92, height: 92, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: "rgba(26,79,176,.08)" }}>
          <Box component="svg" viewBox="0 0 24 24" sx={{ width: 40, height: 40, fill: "#1a4fb0", animation: `${fly} 1s ease-in infinite` }}>
            <path d="M2 21l21-9L2 3v7l15 2-15 2z" />
          </Box>
        </Box>
      ) : (
        <Box sx={{ width: 92, height: 92, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: "#16a34a", boxShadow: "0 12px 30px rgba(22,163,74,.35)", animation: `${ring} .45s ease both` }}>
          <Box component="svg" viewBox="0 0 24 24" sx={{ width: 46, height: 46, fill: "none", stroke: "white", strokeWidth: 2.6, strokeLinecap: "round", strokeLinejoin: "round" }}>
            <Box component="path" d="M5 12.5l4.5 4.5L19 7.5" sx={{ strokeDasharray: 24, strokeDashoffset: 24, animation: `${draw} .45s .25s ease forwards` }} />
          </Box>
        </Box>
      )}
      <Typography sx={{ fontWeight: 800, fontSize: 17 }}>{state === "sending" ? sendingText : sentText}</Typography>
    </Stack>
  );
}
