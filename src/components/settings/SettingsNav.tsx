"use client";

// Settings, arranged like the School App page: an overview of groups with a tile
// per section (and what it is set to now), then one section at a time with a menu
// beside it to move between them.
import { Box, Typography } from "@mui/material";
import {
  School as SchoolIcon,
  Payment as PaymentIcon,
  HowToReg as AttendanceIcon,
  Schedule as TimetableIcon,
  Notifications as NotificationsIcon,
  CalendarMonth as SessionsIcon,
  Storage as DataIcon,
  ChevronRight as GoIcon,
  ArrowBack as BackIcon,
} from "@mui/icons-material";
import type { ReactNode } from "react";

export type SettingsSection = "school" | "fees" | "attendance" | "timetable" | "notifications" | "sessions" | "data";

type Item = { key: SettingsSection; title: string; detail: string; icon: ReactNode; color: string };
export const SETTINGS_GROUPS: { title: string; items: Item[] }[] = [
  { title: "School", items: [{ key: "school", title: "School profile", detail: "Name, logo, address, principal", icon: <SchoolIcon />, color: "#1a4fb0" }] },
  { title: "Money", items: [{ key: "fees", title: "Fees", detail: "Vouchers, due day, late fee", icon: <PaymentIcon />, color: "#059669" }] },
  {
    title: "Daily work",
    items: [
      { key: "attendance", title: "Attendance", detail: "Working days, school hours, late", icon: <AttendanceIcon />, color: "#0891b2" },
      { key: "timetable", title: "Timetable", detail: "Periods, breaks, times", icon: <TimetableIcon />, color: "#7c3aed" },
    ],
  },
  { title: "Communication", items: [{ key: "notifications", title: "Notifications", detail: "Reminders and alerts to families", icon: <NotificationsIcon />, color: "#d97706" }] },
  { title: "Academic year", items: [{ key: "sessions", title: "Sessions", detail: "Years, current session", icon: <SessionsIcon />, color: "#db2777" }] },
  { title: "Data", items: [{ key: "data", title: "Import and data", detail: "Bulk import, clean the database", icon: <DataIcon />, color: "#475569" }] },
];
export const SETTINGS_ITEMS = SETTINGS_GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title })));

/** The first screen: every group with its sections and what they are set to */
export function SettingsOverview({ summaries, onOpen }: { summaries: Partial<Record<SettingsSection, string>>; onOpen: (k: SettingsSection) => void }) {
  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      {SETTINGS_GROUPS.map((g, gi) => (
        <Box key={g.title} sx={{ animation: `snIn .45s ${gi * 60}ms both cubic-bezier(.2,.8,.2,1)`, "@keyframes snIn": { from: { opacity: 0, transform: "translateY(10px)" }, to: { opacity: 1, transform: "none" } } }}>
          <Typography sx={{ fontSize: 11.5, fontWeight: 800, letterSpacing: "0.1em", color: "text.secondary", mb: 1.25, ml: 0.5 }}>{g.title.toUpperCase()}</Typography>
          <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(3, 1fr)" } }}>
            {g.items.map((it) => (
              <Box
                key={it.key}
                onClick={() => onOpen(it.key)}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.75,
                  p: 2,
                  borderRadius: "18px",
                  cursor: "pointer",
                  bgcolor: "rgba(255,255,255,0.75)",
                  backdropFilter: "blur(12px)",
                  border: "1px solid rgba(13,42,92,0.08)",
                  boxShadow: "0 6px 24px -12px rgba(13,42,92,0.18)",
                  transition: "transform .15s, box-shadow .15s, border-color .15s",
                  "&:hover": { transform: "translateY(-2px)", borderColor: `${it.color}55`, boxShadow: `0 14px 30px -14px ${it.color}66` },
                }}
              >
                <Box sx={{ width: 46, height: 46, minWidth: 46, borderRadius: "14px", display: "grid", placeItems: "center", color: "#fff", background: `linear-gradient(135deg, ${it.color}, ${it.color}bb)`, boxShadow: `0 8px 18px -8px ${it.color}` }}>{it.icon}</Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography fontWeight={800}>{it.title}</Typography>
                  <Typography variant="body2" color="text.secondary" noWrap>
                    {it.detail}
                  </Typography>
                  {summaries[it.key] ? (
                    <Typography variant="caption" sx={{ color: it.color, fontWeight: 700, display: "block", mt: 0.25 }} noWrap>
                      {summaries[it.key]}
                    </Typography>
                  ) : null}
                </Box>
                <GoIcon sx={{ color: "text.disabled" }} />
              </Box>
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

/** The menu beside an open section */
export function SettingsMenu({ section, onOpen, onHome }: { section: SettingsSection; onOpen: (k: SettingsSection) => void; onHome: () => void }) {
  return (
    <Box
      sx={{
        position: { md: "sticky" },
        top: { md: 96 },
        p: 1,
        borderRadius: "18px",
        bgcolor: "rgba(255,255,255,0.75)",
        backdropFilter: "blur(12px)",
        border: "1px solid rgba(13,42,92,0.08)",
        display: { xs: "flex", md: "block" },
        overflowX: { xs: "auto", md: "visible" },
        gap: 0.5,
      }}
    >
      <Box onClick={onHome} sx={{ display: "flex", alignItems: "center", gap: 1, px: 1.5, py: 1, borderRadius: "12px", cursor: "pointer", color: "text.secondary", fontWeight: 700, whiteSpace: "nowrap", "&:hover": { bgcolor: "rgba(13,42,92,0.05)" } }}>
        <BackIcon fontSize="small" />
        <Typography fontWeight={700} fontSize={14}>
          All settings
        </Typography>
      </Box>
      {SETTINGS_GROUPS.map((g) => (
        <Box key={g.title} sx={{ display: { xs: "contents", md: "block" } }}>
          <Typography sx={{ display: { xs: "none", md: "block" }, fontSize: 10.5, fontWeight: 800, letterSpacing: "0.1em", color: "text.disabled", px: 1.5, pt: 1.5, pb: 0.5 }}>{g.title.toUpperCase()}</Typography>
          {g.items.map((it) => {
            const on = it.key === section;
            return (
              <Box
                key={it.key}
                onClick={() => onOpen(it.key)}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.25,
                  px: 1.5,
                  py: 1,
                  borderRadius: "12px",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  bgcolor: on ? `${it.color}14` : "transparent",
                  color: on ? it.color : "text.primary",
                  "&:hover": { bgcolor: on ? `${it.color}1c` : "rgba(13,42,92,0.05)" },
                  "& svg": { fontSize: 19 },
                }}
              >
                <Box sx={{ display: "flex", color: it.color }}>{it.icon}</Box>
                <Typography fontWeight={on ? 800 : 600} fontSize={14}>
                  {it.title}
                </Typography>
              </Box>
            );
          })}
        </Box>
      ))}
    </Box>
  );
}
