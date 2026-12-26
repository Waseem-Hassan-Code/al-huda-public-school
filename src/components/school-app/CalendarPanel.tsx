"use client";
// The app's school calendar as a month: holidays, events, exams and meetings as
// coloured bars. Click a day to add something on it; the list beside shows what is
// coming up, with delete.
import { useMemo, useState } from "react";
import { Box, Button, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import { Add as AddIcon, ChevronLeft, ChevronRight, DeleteOutline as DeleteIcon, EventAvailable as EmptyIcon } from "@mui/icons-material";
import { toast } from "sonner";
import { enter } from "@/components/ui/motion";
import { glass, label } from "./glass";
import ConfirmDelete from "./ConfirmDelete";
import { EVENT_TYPES, fmtDay, pkToday, typeOf, type CalEvent, type NoticesData } from "./types";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export function EventRow({ e, i, onDelete }: { e: CalEvent; i: number; onDelete?: () => void }) {
  const t = typeOf(e.type);
  const d = new Date(`${e.startDate.slice(0, 10)}T00:00:00Z`);
  return (
    <Box sx={{ ...enter(i, 35), display: "flex", gap: 1.5, alignItems: "center", p: 1.25, borderRadius: "16px", bgcolor: "rgba(255,255,255,.6)", border: "1px solid rgba(255,255,255,.8)" }}>
      <Box sx={{ width: 50, flexShrink: 0, textAlign: "center", py: 0.6, borderRadius: "12px", bgcolor: t.bg, color: t.color }}>
        <Typography sx={{ fontWeight: 800, fontSize: 19, lineHeight: 1.1 }}>{d.getUTCDate()}</Typography>
        <Typography sx={{ fontSize: 10.5, fontWeight: 800, textTransform: "uppercase" }}>{d.toLocaleDateString("en-PK", { month: "short", timeZone: "UTC" })}</Typography>
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontWeight: 800, fontSize: 14.5 }}>
          {e.title}
        </Typography>
        <Typography noWrap variant="caption" color="text.secondary" component="div">
          <Box component="span" sx={{ color: t.color, fontWeight: 800 }}>{t.label}</Box>
          {e.endDate.slice(0, 10) !== e.startDate.slice(0, 10) ? ` · until ${fmtDay(e.endDate)}` : ""}
          {e.details ? ` · ${e.details}` : ""}
        </Typography>
      </Box>
      {onDelete && (
        <Tooltip title="Remove">
          <IconButton size="small" onClick={onDelete} sx={{ color: "#94a3b8", "&:hover": { color: "#dc2626", bgcolor: "#fee2e2" } }}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
    </Box>
  );
}

export default function CalendarPanel({ data, onChanged, onAdd }: { data: NoticesData; onChanged: () => void; onAdd: (date: string) => void }) {
  const today = pkToday();
  const [month, setMonth] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }));
  const [deleting, setDeleting] = useState<string | null>(null);

  const cells = useMemo(() => {
    const first = new Date(Date.UTC(month.y, month.m, 1));
    const lead = (first.getUTCDay() + 6) % 7; // Monday first
    const days = new Date(Date.UTC(month.y, month.m + 1, 0)).getUTCDate();
    const out: (string | null)[] = Array.from({ length: lead }, () => null);
    for (let d = 1; d <= days; d++) out.push(iso(month.y, month.m, d));
    while (out.length % 7) out.push(null);
    return out;
  }, [month]);
  const on = (day: string) => data.events.filter((e) => e.startDate.slice(0, 10) <= day && e.endDate.slice(0, 10) >= day);
  const upcoming = useMemo(() => [...data.events].filter((e) => e.endDate.slice(0, 10) >= today).sort((a, b) => a.startDate.localeCompare(b.startDate)), [data.events, today]);
  const past = useMemo(() => [...data.events].filter((e) => e.endDate.slice(0, 10) < today).sort((a, b) => b.startDate.localeCompare(a.startDate)).slice(0, 5), [data.events, today]);
  const title = new Date(Date.UTC(month.y, month.m, 1)).toLocaleDateString("en-PK", { month: "long", year: "numeric", timeZone: "UTC" });
  const shift = (k: number) => setMonth(({ y, m }) => ({ y: m + k < 0 ? y - 1 : m + k > 11 ? y + 1 : y, m: (m + k + 12) % 12 }));

  const remove = async (id: string) => {
    setDeleting(null);
    const res = await fetch(`/api/app-notices/events/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Removed from the calendar");
      onChanged();
    } else toast.error("Could not remove");
  };

  return (
    <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", lg: "minmax(0,1fr) 340px" }, alignItems: "start" }}>
      {/* Month */}
      <Box sx={{ ...glass, ...enter(0), p: { xs: 1.5, md: 2.5 } }}>
        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
          <IconButton onClick={() => shift(-1)} sx={{ bgcolor: "rgba(255,255,255,.7)" }}>
            <ChevronLeft />
          </IconButton>
          <Typography key={title} sx={{ fontWeight: 800, fontSize: 19, minWidth: 170, textAlign: "center", ...enter(0) }}>
            {title}
          </Typography>
          <IconButton onClick={() => shift(1)} sx={{ bgcolor: "rgba(255,255,255,.7)" }}>
            <ChevronRight />
          </IconButton>
          <Button size="small" onClick={() => setMonth({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 })} sx={{ borderRadius: "10px" }}>
            Today
          </Button>
          <Box sx={{ flex: 1 }} />
          <Stack direction="row" spacing={1.25} sx={{ display: { xs: "none", md: "flex" } }}>
            {EVENT_TYPES.map((t) => (
              <Stack key={t.key} direction="row" spacing={0.5} alignItems="center">
                <Box sx={{ width: 9, height: 9, borderRadius: "3px", bgcolor: t.color }} />
                <Typography variant="caption" color="text.secondary">
                  {t.label}
                </Typography>
              </Stack>
            ))}
          </Stack>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => onAdd(today)} sx={{ borderRadius: "12px", fontWeight: 800 }}>
            Add
          </Button>
        </Stack>
        <Box key={title} sx={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0,1fr))", gap: 0.75, ...enter(1) }}>
          {DAYS.map((d) => (
            <Typography key={d} sx={{ ...label, fontSize: 11, textAlign: "center", pb: 0.5 }}>
              {d}
            </Typography>
          ))}
          {cells.map((day, i) => {
            if (!day) return <Box key={`x${i}`} />;
            const evs = on(day);
            const isToday = day === today;
            const weekend = i % 7 === 6;
            return (
              <Box
                key={day}
                onClick={() => onAdd(day)}
                sx={{
                  minHeight: { xs: 58, md: 92 },
                  p: 0.75,
                  borderRadius: "12px",
                  cursor: "pointer",
                  bgcolor: isToday ? "rgba(26,79,176,.10)" : "rgba(255,255,255,.55)",
                  border: "1px solid",
                  borderColor: isToday ? "rgba(26,79,176,.45)" : "rgba(255,255,255,.8)",
                  transition: "all .15s",
                  position: "relative",
                  "&:hover": { bgcolor: "rgba(255,255,255,.9)", boxShadow: "0 6px 16px rgba(13,42,92,.08)", "& .add": { opacity: 1 } },
                }}
              >
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography sx={{ fontSize: 13, fontWeight: isToday ? 800 : 600, color: isToday ? "primary.main" : weekend ? "#b91c1c" : "#334155" }}>{Number(day.slice(8))}</Typography>
                  <AddIcon className="add" sx={{ fontSize: 15, color: "primary.main", opacity: 0, transition: "opacity .15s" }} />
                </Stack>
                <Stack spacing={0.4} sx={{ mt: 0.5 }}>
                  {evs.slice(0, 2).map((e) => {
                    const t = typeOf(e.type);
                    return (
                      <Tooltip key={e.id} title={`${t.label}: ${e.title}`}>
                        <Box onClick={(ev) => ev.stopPropagation()} sx={{ px: 0.6, py: 0.2, borderRadius: "6px", bgcolor: t.bg, color: t.color, fontSize: 11, fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", display: { xs: "none", md: "block" } }}>
                          {e.title}
                        </Box>
                      </Tooltip>
                    );
                  })}
                  {evs.length > 0 && (
                    <Stack direction="row" spacing={0.4} sx={{ display: { xs: "flex", md: evs.length > 2 ? "flex" : "none" } }}>
                      {evs.slice(0, 4).map((e) => (
                        <Box key={e.id} sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: typeOf(e.type).color }} />
                      ))}
                    </Stack>
                  )}
                </Stack>
              </Box>
            );
          })}
        </Box>
      </Box>

      {/* Coming up */}
      <Box sx={{ ...glass, ...enter(2), p: 2.25 }}>
        <Typography sx={{ ...label, mb: 1.5 }}>Coming up · {upcoming.length}</Typography>
        {upcoming.length === 0 ? (
          <Box sx={{ py: 3, textAlign: "center" }}>
            <EmptyIcon sx={{ fontSize: 40, color: "#94a3b8" }} />
            <Typography variant="body2" color="text.secondary">
              Nothing planned yet. Click a day to add a holiday or event.
            </Typography>
          </Box>
        ) : (
          <Stack spacing={1}>
            {upcoming.map((e, i) => (
              <EventRow key={e.id} e={e} i={i} onDelete={() => setDeleting(e.id)} />
            ))}
          </Stack>
        )}
        {past.length > 0 && (
          <>
            <Typography sx={{ ...label, mt: 2.5, mb: 1.5 }}>Earlier</Typography>
            <Stack spacing={1} sx={{ opacity: 0.7 }}>
              {past.map((e, i) => (
                <EventRow key={e.id} e={e} i={i} onDelete={() => setDeleting(e.id)} />
              ))}
            </Stack>
          </>
        )}
      </Box>
      <ConfirmDelete open={!!deleting} text="It disappears from the app's calendar." onCancel={() => setDeleting(null)} onConfirm={() => deleting && void remove(deleting)} />
    </Box>
  );
}
