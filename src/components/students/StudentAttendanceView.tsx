"use client";

// Attendance tab on the student profile: overall and monthly summary,
// a month calendar and the most recent absences.

import { useMemo, useState } from "react";
import { Box, IconButton, Paper, Tooltip, Typography } from "@mui/material";
import { ChevronLeft, ChevronRight, EventBusy, CheckCircle } from "@mui/icons-material";

interface AttendanceRecord {
  id: string;
  date: string;
  status: string;
  remarks?: string;
}

const STATUS: Record<string, { color: string; soft: string; label: string; short: string }> = {
  PRESENT: { color: "#16a34a", soft: "#dcfce7", label: "Present", short: "P" },
  ABSENT: { color: "#dc2626", soft: "#fee2e2", label: "Absent", short: "A" },
  LATE: { color: "#d97706", soft: "#fef3c7", label: "Late", short: "L" },
  LEAVE: { color: "#2563eb", soft: "#dbeafe", label: "Leave", short: "LV" },
  HALF_DAY: { color: "#7c3aed", soft: "#ede9fe", label: "Half day", short: "H" },
};
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const keyOf = (d: string | Date) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};

function count(list: AttendanceRecord[]) {
  const c = { total: list.length, PRESENT: 0, ABSENT: 0, LATE: 0, LEAVE: 0, HALF_DAY: 0 } as Record<string, number>;
  for (const r of list) c[r.status] = (c[r.status] ?? 0) + 1;
  // Late and half day still count as attended
  const attended = c.PRESENT + c.LATE + c.HALF_DAY * 0.5;
  c.pct = c.total ? Math.round((attended / c.total) * 100) : 0;
  return c;
}

function Ring({ pct, size = 92 }: { pct: number; size?: number }) {
  const r = (size - 12) / 2;
  const c = 2 * Math.PI * r;
  const color = pct >= 85 ? "#16a34a" : pct >= 70 ? "#d97706" : "#dc2626";
  return (
    <Box sx={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth={9} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={pct ? "white" : "transparent"}
          strokeWidth={9}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * pct) / 100}
          style={{ transition: "stroke-dashoffset .8s ease" }}
        />
      </svg>
      <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>
        <Box>
          <Typography sx={{ fontWeight: 800, fontSize: 22, lineHeight: 1 }}>{pct}%</Typography>
          <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: color, mx: "auto", mt: 0.5, border: "1.5px solid white" }} />
        </Box>
      </Box>
    </Box>
  );
}

export default function StudentAttendanceView({ attendance }: { attendance: AttendanceRecord[] }) {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());

  const byDay = useMemo(() => {
    const m = new Map<string, AttendanceRecord>();
    for (const r of attendance) m.set(keyOf(r.date), r);
    return m;
  }, [attendance]);

  const overall = useMemo(() => count(attendance), [attendance]);
  const monthList = useMemo(
    () => attendance.filter((r) => {
      const d = new Date(r.date);
      return d.getFullYear() === year && d.getMonth() === month;
    }),
    [attendance, year, month]
  );
  const monthly = count(monthList);
  const absences = useMemo(
    () =>
      attendance
        .filter((r) => r.status === "ABSENT" || r.status === "LEAVE")
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 6),
    [attendance]
  );

  const move = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  const first = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const todayKey = keyOf(today);

  const card = {
    borderRadius: "18px !important",
    border: "1px solid rgba(13,42,92,0.08)",
    boxShadow: "0 8px 30px rgba(13,42,92,0.06)",
  };

  return (
    <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", lg: "1fr 320px" } }}>
      {/* Summary banner */}
      <Paper
        elevation={0}
        sx={{
          gridColumn: "1 / -1",
          p: { xs: 2, md: 2.5 },
          borderRadius: "18px !important",
          color: "white",
          background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)",
          display: "flex",
          alignItems: "center",
          gap: 3,
          flexWrap: "wrap",
        }}
      >
        <Ring pct={overall.pct} />
        <Box sx={{ minWidth: 160 }}>
          <Typography sx={{ fontSize: 12, fontWeight: 700, letterSpacing: "1px", opacity: 0.8 }}>OVERALL ATTENDANCE</Typography>
          <Typography sx={{ fontWeight: 800, fontSize: "1.35rem" }}>
            {overall.total ? `${overall.PRESENT + overall.LATE} of ${overall.total} days` : "No records yet"}
          </Typography>
          <Typography sx={{ fontSize: 13, opacity: 0.8 }}>Late and half days count as attended</Typography>
        </Box>
        <Box sx={{ display: "flex", gap: 1.25, flexWrap: "wrap", ml: { md: "auto" } }}>
          {Object.entries(STATUS).map(([k, s]) => (
            <Box key={k} sx={{ px: 1.75, py: 1, borderRadius: "12px", bgcolor: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.18)", minWidth: 78 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: s.color, border: "1.5px solid white" }} />
                <Typography sx={{ fontSize: 11, fontWeight: 700, opacity: 0.85 }}>{s.label}</Typography>
              </Box>
              <Typography sx={{ fontSize: 20, fontWeight: 800 }}>{overall[k] ?? 0}</Typography>
            </Box>
          ))}
        </Box>
      </Paper>

      {/* Calendar */}
      <Paper elevation={0} sx={{ ...card, p: { xs: 2, md: 2.5 } }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
          <IconButton size="small" onClick={() => move(-1)} sx={{ border: "1px solid rgba(13,42,92,0.12)" }}>
            <ChevronLeft fontSize="small" />
          </IconButton>
          <Box sx={{ flex: 1, textAlign: "center" }}>
            <Typography sx={{ fontWeight: 800, color: "#0d2a5c", fontSize: "1.1rem" }}>
              {MONTHS[month]} {year}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {monthly.total ? `${monthly.pct}% attendance, ${monthly.ABSENT} absent` : "No attendance marked this month"}
            </Typography>
          </Box>
          <IconButton size="small" onClick={() => move(1)} sx={{ border: "1px solid rgba(13,42,92,0.12)" }}>
            <ChevronRight fontSize="small" />
          </IconButton>
        </Box>

        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: { xs: 0.5, sm: 1 } }}>
          {WEEKDAYS.map((d) => (
            <Typography key={d} sx={{ textAlign: "center", fontSize: 11.5, fontWeight: 800, letterSpacing: "0.5px", color: d === "Sun" ? "#dc2626" : "text.secondary", pb: 0.5 }}>
              {d.toUpperCase()}
            </Typography>
          ))}
          {cells.map((day, i) => {
            if (!day) return <Box key={i} />;
            const k = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const rec = byDay.get(k);
            const s = rec ? STATUS[rec.status] : undefined;
            const isToday = k === todayKey;
            const future = k > todayKey;
            const sunday = (first + day - 1) % 7 === 0;
            return (
              <Tooltip
                key={i}
                arrow
                title={rec ? `${s?.label ?? rec.status}${rec.remarks ? `: ${rec.remarks}` : ""}` : future ? "Upcoming" : sunday ? "Sunday" : "Not marked"}
              >
                <Box
                  sx={{
                    aspectRatio: "1 / 1",
                    maxHeight: 64,
                    borderRadius: "12px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 0.25,
                    cursor: "default",
                    fontWeight: 700,
                    bgcolor: s ? s.soft : sunday ? "#fafafa" : "#f6f8fc",
                    color: s ? s.color : future ? "text.disabled" : "text.secondary",
                    border: isToday ? "2px solid #1a4a9c" : "1px solid transparent",
                    transition: "transform .15s ease, box-shadow .15s ease",
                    "&:hover": { transform: "translateY(-2px)", boxShadow: "0 6px 14px rgba(13,42,92,0.12)" },
                  }}
                >
                  <Typography sx={{ fontSize: { xs: 12, sm: 14 }, fontWeight: 800, lineHeight: 1 }}>{day}</Typography>
                  {s && <Typography sx={{ fontSize: 9.5, fontWeight: 800, lineHeight: 1, display: { xs: "none", sm: "block" } }}>{s.short}</Typography>}
                </Box>
              </Tooltip>
            );
          })}
        </Box>

        <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", justifyContent: "center", mt: 2 }}>
          {Object.values(STATUS).map((s) => (
            <Box key={s.label} sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
              <Box sx={{ width: 12, height: 12, borderRadius: "4px", bgcolor: s.soft, border: `1.5px solid ${s.color}` }} />
              <Typography variant="caption" fontWeight={600}>
                {s.label}
              </Typography>
            </Box>
          ))}
        </Box>
      </Paper>

      {/* Side: this month and recent absences */}
      <Box sx={{ display: "grid", gap: 2.5, alignContent: "start" }}>
        <Paper elevation={0} sx={{ ...card, p: 2.5 }}>
          <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: "1px", color: "text.secondary", mb: 1.5 }}>
            {MONTHS[month].toUpperCase()} AT A GLANCE
          </Typography>
          {Object.entries(STATUS).map(([k, s]) => {
            const n = monthly[k] ?? 0;
            const w = monthly.total ? (n / monthly.total) * 100 : 0;
            return (
              <Box key={k} sx={{ mb: 1.25 }}>
                <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
                  <Typography variant="body2" fontWeight={600}>
                    {s.label}
                  </Typography>
                  <Typography variant="body2" fontWeight={800} sx={{ color: s.color }}>
                    {n}
                  </Typography>
                </Box>
                <Box sx={{ height: 6, borderRadius: 3, bgcolor: "#eef2f8", overflow: "hidden" }}>
                  <Box sx={{ width: `${w}%`, height: "100%", bgcolor: s.color, borderRadius: 3, transition: "width .6s ease" }} />
                </Box>
              </Box>
            );
          })}
        </Paper>

        <Paper elevation={0} sx={{ ...card, p: 2.5 }}>
          <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: "1px", color: "text.secondary", mb: 1.5 }}>
            RECENT ABSENCES AND LEAVE
          </Typography>
          {absences.length === 0 ? (
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, color: "#16a34a" }}>
              <CheckCircle fontSize="small" />
              <Typography variant="body2" fontWeight={600}>
                No absences recorded
              </Typography>
            </Box>
          ) : (
            absences.map((r) => {
              const s = STATUS[r.status];
              return (
                <Box key={r.id} sx={{ display: "flex", alignItems: "center", gap: 1.25, py: 0.9, borderBottom: "1px dashed rgba(13,42,92,0.1)", "&:last-child": { borderBottom: 0 } }}>
                  <Box sx={{ width: 32, height: 32, borderRadius: "10px", display: "grid", placeItems: "center", bgcolor: s.soft, color: s.color }}>
                    <EventBusy sx={{ fontSize: 17 }} />
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={700}>
                      {new Date(r.date).toLocaleDateString("en-PK", { weekday: "short", day: "2-digit", month: "short", year: "numeric" })}
                    </Typography>
                    {r.remarks && (
                      <Typography variant="caption" color="text.secondary" noWrap component="div">
                        {r.remarks}
                      </Typography>
                    )}
                  </Box>
                  <Typography sx={{ fontSize: 11, fontWeight: 800, color: s.color }}>{s.label.toUpperCase()}</Typography>
                </Box>
              );
            })
          )}
        </Paper>
      </Box>
    </Box>
  );
}
