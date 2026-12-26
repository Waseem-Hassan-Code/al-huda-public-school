"use client";
// The banner at the top of every page: the page's icon, title and a line under it,
// its main actions on the right, and (optional) a row of glass number tiles. One
// look for the whole app, in the colours of the chosen theme.
import type { ReactNode } from "react";
import { Box, Skeleton, Stack, Typography } from "@mui/material";
import CountUp from "@/components/ui/CountUp";
import { enter } from "@/components/ui/motion";

export type HeaderStat = {
  label: string;
  value: number | string | null | undefined;
  icon?: ReactNode;
  /** Colour of the icon (light colours read best on the banner) */
  color?: string;
  /** Small line under the number */
  hint?: string;
  onClick?: () => void;
  active?: boolean;
};

const numeric = (v: HeaderStat["value"]) => typeof v === "number" && Number.isFinite(v);

export default function PageHeader({
  icon,
  title,
  subtitle,
  actions,
  stats,
  loading,
  children,
}: {
  icon?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Buttons: contained ones turn white, others become glass on the banner */
  actions?: ReactNode;
  stats?: HeaderStat[];
  /** Stats still loading: shimmering tiles */
  loading?: boolean;
  /** Anything else under the title row (tabs, a search box...) */
  children?: ReactNode;
}) {
  return (
    <Box
      sx={{
        ...enter(0),
        position: "relative",
        overflow: "hidden",
        p: { xs: 2.25, md: 3 },
        mb: 3,
        borderRadius: "24px",
        color: "#fff",
        background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)",
        boxShadow: "0 18px 40px color-mix(in srgb, var(--hero-from) 28%, transparent)",
        "&::before": {
          content: '""',
          position: "absolute",
          right: -90,
          top: -130,
          width: 360,
          height: 360,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(255,255,255,.17), transparent 70%)",
          pointerEvents: "none",
        },
        "&::after": {
          content: '""',
          position: "absolute",
          left: "35%",
          bottom: -180,
          width: 300,
          height: 300,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(255,255,255,.08), transparent 70%)",
          pointerEvents: "none",
        },
        // Buttons on the banner
        "& .ph-actions .MuiButton-contained": {
          bgcolor: "#fff",
          backgroundImage: "none",
          color: "var(--hero-from)",
          fontWeight: 800,
          boxShadow: "0 6px 16px rgba(0,0,0,.12)",
          "&:hover": { bgcolor: "#eef3ff" },
          "&.Mui-disabled": { bgcolor: "rgba(255,255,255,.35)", color: "rgba(255,255,255,.7)" },
        },
        "& .ph-actions .MuiButton-outlined, & .ph-actions .MuiButton-text": {
          color: "#fff",
          bgcolor: "rgba(255,255,255,.1)",
          border: "1px solid rgba(255,255,255,.32)",
          fontWeight: 700,
          backdropFilter: "blur(6px)",
          "&:hover": { bgcolor: "rgba(255,255,255,.18)", borderColor: "rgba(255,255,255,.5)" },
          "&.Mui-disabled": { color: "rgba(255,255,255,.5)", borderColor: "rgba(255,255,255,.2)" },
        },
        "& .ph-actions .MuiIconButton-root": { color: "#fff", bgcolor: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.25)", "&:hover": { bgcolor: "rgba(255,255,255,.2)" } },
        "& .ph-actions .MuiButton-root": { height: 40, borderRadius: "12px", whiteSpace: "nowrap" },
      }}
    >
      <Box sx={{ position: "relative", zIndex: 1 }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ xs: "flex-start", md: "center" }}>
          <Stack direction="row" spacing={2} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
            {icon && (
              <Box
                sx={{
                  width: 54,
                  height: 54,
                  flexShrink: 0,
                  borderRadius: "16px",
                  display: "grid",
                  placeItems: "center",
                  bgcolor: "rgba(255,255,255,0.15)",
                  border: "1px solid rgba(255,255,255,0.3)",
                  backdropFilter: "blur(6px)",
                  "& svg": { fontSize: 26 },
                }}
              >
                {icon}
              </Box>
            )}
            <Box sx={{ minWidth: 0 }}>
              <Typography component="h1" sx={{ fontSize: { xs: "1.4rem", md: "1.7rem" }, fontWeight: 800, letterSpacing: "-0.4px", lineHeight: 1.2, color: "#fff" }}>
                {title}
              </Typography>
              {subtitle && (
                <Typography component="div" sx={{ fontSize: 14, opacity: 0.88, mt: 0.4 }}>
                  {subtitle}
                </Typography>
              )}
            </Box>
          </Stack>
          {actions && (
            <Stack className="ph-actions" direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
              {actions}
            </Stack>
          )}
        </Stack>
        {stats && stats.length > 0 && (
          <Box sx={{ mt: 2.5, display: "grid", gap: 1.25, gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", sm: `repeat(${Math.min(stats.length, 3)}, minmax(0,1fr))`, lg: `repeat(${stats.length}, minmax(0,1fr))` } }}>
            {stats.map((s, i) => (
              <Box
                key={s.label}
                onClick={s.onClick}
                sx={{
                  ...enter(i + 1, 60),
                  px: 1.75,
                  py: 1.4,
                  minHeight: 80,
                  borderRadius: "16px",
                  bgcolor: s.active ? "rgba(255,255,255,0.24)" : "rgba(255,255,255,0.11)",
                  border: "1px solid",
                  borderColor: s.active ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.2)",
                  backdropFilter: "blur(8px)",
                  cursor: s.onClick ? "pointer" : "default",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  transition: "background .2s, transform .2s, border-color .2s",
                  "&:hover": s.onClick ? { bgcolor: "rgba(255,255,255,0.2)", transform: "translateY(-2px)" } : undefined,
                }}
              >
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ opacity: 0.92, minWidth: 0 }}>
                  {s.icon && <Box sx={{ color: s.color ?? "#fff", display: "flex", "& svg": { fontSize: 17 } }}>{s.icon}</Box>}
                  <Typography noWrap sx={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.8px", textTransform: "uppercase" }}>
                    {s.label}
                  </Typography>
                </Stack>
                {loading ? (
                  <Skeleton variant="rounded" width="55%" height={26} sx={{ bgcolor: "rgba(255,255,255,.18)", mt: 0.75 }} />
                ) : (
                  <Typography sx={{ fontSize: 24, fontWeight: 800, lineHeight: 1.1, mt: 0.5, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {numeric(s.value) ? <CountUp value={s.value as number} /> : (s.value ?? "-")}
                  </Typography>
                )}
                {s.hint && (
                  <Typography noWrap sx={{ fontSize: 11.5, opacity: 0.75, mt: 0.25 }}>
                    {s.hint}
                  </Typography>
                )}
              </Box>
            ))}
          </Box>
        )}
        {children && <Box sx={{ mt: 2.5 }}>{children}</Box>}
      </Box>
    </Box>
  );
}
