"use client";

// App Notices: post notices and calendar events to the Campusly mobile app.
// Notices reach everyone (or only parents, students or teachers) or one class,
// with a push notification. Calendar events show on the app's school calendar.

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Campaign as NoticeIcon,
  Delete as DeleteIcon,
  Event as EventIcon,
  PushPin as PinIcon,
  Send as SendIcon,
} from "@mui/icons-material";
import { toast } from "sonner";
import MainLayout from "@/components/layout/MainLayout";
import AppServiceError from "@/components/AppServiceError";

interface Notice {
  id: string;
  title: string;
  body: string;
  audienceLabel: string;
  pinned: boolean;
  createdByName: string;
  createdAt: string;
}
interface CalEvent {
  id: string;
  type: string;
  title: string;
  details: string | null;
  startDate: string;
  endDate: string;
}

const ROLES = [
  { key: "PARENT", label: "Parents" },
  { key: "STUDENT", label: "Students" },
  { key: "TEACHER", label: "Teachers" },
];
const EVENT_TYPES = [
  { key: "HOLIDAY", label: "Holiday", color: "#15803d", bg: "#dcfce7" },
  { key: "EVENT", label: "Event", color: "#1a4a9c", bg: "#e0eaff" },
  { key: "EXAM", label: "Exam", color: "#b91c1c", bg: "#fee2e2" },
  { key: "MEETING", label: "Meeting", color: "#6d28d9", bg: "#ede9fe" },
];

const card = { p: 2.5, borderRadius: "18px", border: "1px solid rgba(13,42,92,0.08)", boxShadow: "0 8px 30px rgba(13,42,92,0.05)" };
const fmt = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-PK", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const today = () => new Date(Date.now() + 5 * 3_600_000).toISOString().slice(0, 10);

export default function AppNoticesPage() {
  const [data, setData] = useState<{ notices: Notice[]; events: CalEvent[]; stats: Record<string, number>; classes: { id: string; name: string }[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Notice form
  const [audience, setAudience] = useState<"SCHOOL" | "CLASS">("SCHOOL");
  const [roles, setRoles] = useState<string[]>(["PARENT", "STUDENT", "TEACHER"]);
  const [classId, setClassId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(false);

  // Event form
  const [evType, setEvType] = useState("HOLIDAY");
  const [evTitle, setEvTitle] = useState("");
  const [evDetails, setEvDetails] = useState("");
  const [evStart, setEvStart] = useState(today());
  const [evEnd, setEvEnd] = useState(today());

  const load = useCallback(async () => {
    setError(null);
    const res = await fetch("/api/app-notices");
    const d = await res.json();
    if (!res.ok) return setError(d.error || "Could not load");
    setData(d);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const post = async (payload: object, ok: string) => {
    setBusy(true);
    try {
      const res = await fetch("/api/app-notices", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not save");
      toast.success(ok);
      load();
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const sendNotice = async () => {
    const done = await post({ kind: "notice", audience, roles, classId, title, body, pinned }, "Notice sent to the app");
    if (done) {
      setTitle("");
      setBody("");
      setPinned(false);
    }
  };
  const addEvent = async () => {
    const done = await post(
      { kind: "event", type: evType, title: evTitle, details: evDetails, startDate: evStart, endDate: evEnd < evStart ? evStart : evEnd },
      "Added to the calendar"
    );
    if (done) {
      setEvTitle("");
      setEvDetails("");
    }
  };
  const remove = async (kind: "notices" | "events", id: string) => {
    if (!confirm(kind === "notices" ? "Delete this notice from the app?" : "Remove this from the calendar?")) return;
    const res = await fetch(`/api/app-notices/${kind}/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Deleted");
      load();
    } else toast.error("Could not delete");
  };

  const reach = data?.stats ?? {};
  const noticeReady = title.trim().length >= 3 && body.trim().length >= 3 && (audience === "CLASS" ? !!classId : roles.length > 0);

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Paper
          elevation={0}
          sx={{ p: { xs: 2.5, md: 3 }, mb: 3, borderRadius: "22px", color: "white", background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)" }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
            <Avatar sx={{ width: 52, height: 52, bgcolor: "rgba(255,255,255,0.15)" }}>
              <NoticeIcon />
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 220 }}>
              <Typography sx={{ fontSize: "1.6rem", fontWeight: 800 }}>App Notices</Typography>
              <Typography sx={{ opacity: 0.85, fontSize: 14 }}>Send notices with a push notification and keep the app's school calendar up to date.</Typography>
            </Box>
            {[
              ["PARENT", "Parents"],
              ["STUDENT", "Students"],
              ["TEACHER", "Teachers"],
            ].map(([k, l]) => (
              <Box key={k} sx={{ px: 1.75, py: 1, borderRadius: "14px", bgcolor: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.2)", minWidth: 86 }}>
                <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.8px", opacity: 0.8 }}>{l.toUpperCase()} ON APP</Typography>
                <Typography sx={{ fontSize: 22, fontWeight: 800 }}>{reach[k] ?? 0}</Typography>
              </Box>
            ))}
          </Box>
        </Paper>

        {error && <AppServiceError error={error} onRetry={load} />}
        {!data && !error && (
          <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
            <CircularProgress />
          </Box>
        )}

        {data && (
          <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" } }}>
            {/* Notices */}
            <Box>
              <Paper elevation={0} sx={{ ...card, mb: 2 }}>
                <Typography sx={{ fontWeight: 800, color: "#0d2a5c", mb: 2 }}>New notice</Typography>
                <Box sx={{ display: "flex", gap: 1, mb: 2 }}>
                  {(["SCHOOL", "CLASS"] as const).map((a) => (
                    <Chip key={a} label={a === "SCHOOL" ? "Whole school" : "One class"} onClick={() => setAudience(a)} color={audience === a ? "primary" : "default"} sx={{ fontWeight: 700 }} />
                  ))}
                </Box>
                {audience === "SCHOOL" ? (
                  <Box sx={{ mb: 1 }}>
                    {ROLES.map((r) => (
                      <FormControlLabel
                        key={r.key}
                        control={<Checkbox checked={roles.includes(r.key)} onChange={(e) => setRoles((v) => (e.target.checked ? [...v, r.key] : v.filter((x) => x !== r.key)))} />}
                        label={r.label}
                      />
                    ))}
                  </Box>
                ) : (
                  <TextField select fullWidth size="small" label="Class" value={classId} onChange={(e) => setClassId(e.target.value)} sx={{ mb: 2 }}>
                    {data.classes.map((c) => (
                      <MenuItem key={c.id} value={c.id}>
                        {c.name} (parents and students)
                      </MenuItem>
                    ))}
                  </TextField>
                )}
                <TextField fullWidth size="small" label="Title" value={title} onChange={(e) => setTitle(e.target.value)} sx={{ mb: 2 }} />
                <TextField fullWidth multiline minRows={3} label="Notice" value={body} onChange={(e) => setBody(e.target.value)} sx={{ mb: 1 }} />
                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <FormControlLabel control={<Checkbox checked={pinned} onChange={(e) => setPinned(e.target.checked)} />} label="Pin to top" />
                  <Button variant="contained" startIcon={<SendIcon />} disabled={!noticeReady || busy} onClick={sendNotice} sx={{ borderRadius: "10px", fontWeight: 700 }}>
                    Send to app
                  </Button>
                </Box>
              </Paper>
              {data.notices.length === 0 ? (
                <Typography color="text.secondary">No notices sent yet.</Typography>
              ) : (
                data.notices.map((n) => (
                  <Paper key={n.id} elevation={0} sx={{ ...card, mb: 1.5, display: "flex", gap: 1.5 }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap", mb: 0.5 }}>
                        <Chip size="small" label={n.audienceLabel} sx={{ fontWeight: 700 }} />
                        {n.pinned && <PinIcon sx={{ fontSize: 16, color: "#1a4a9c" }} />}
                        <Typography variant="caption" color="text.secondary">
                          {fmt(n.createdAt)} · {n.createdByName}
                        </Typography>
                      </Box>
                      <Typography fontWeight={800}>{n.title}</Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: "pre-wrap" }}>
                        {n.body}
                      </Typography>
                    </Box>
                    <Tooltip title="Delete">
                      <IconButton onClick={() => remove("notices", n.id)} sx={{ alignSelf: "flex-start", color: "#dc2626" }}>
                        <DeleteIcon />
                      </IconButton>
                    </Tooltip>
                  </Paper>
                ))
              )}
            </Box>

            {/* Calendar */}
            <Box>
              <Paper elevation={0} sx={{ ...card, mb: 2 }}>
                <Typography sx={{ fontWeight: 800, color: "#0d2a5c", mb: 2 }}>Add to the school calendar</Typography>
                <Box sx={{ display: "flex", gap: 1, mb: 2, flexWrap: "wrap" }}>
                  {EVENT_TYPES.map((t) => (
                    <Chip
                      key={t.key}
                      label={t.label}
                      onClick={() => setEvType(t.key)}
                      sx={{ fontWeight: 700, bgcolor: evType === t.key ? t.color : t.bg, color: evType === t.key ? "white" : t.color, "&:hover": { bgcolor: evType === t.key ? t.color : t.bg } }}
                    />
                  ))}
                </Box>
                <TextField fullWidth size="small" label="Title" value={evTitle} onChange={(e) => setEvTitle(e.target.value)} placeholder="e.g. Quaid-e-Azam Day" sx={{ mb: 2 }} />
                <Box sx={{ display: "flex", gap: 2, mb: 2 }}>
                  <TextField fullWidth size="small" type="date" label="From" value={evStart} onChange={(e) => setEvStart(e.target.value)} InputLabelProps={{ shrink: true }} />
                  <TextField fullWidth size="small" type="date" label="To" value={evEnd} onChange={(e) => setEvEnd(e.target.value)} InputLabelProps={{ shrink: true }} />
                </Box>
                <TextField fullWidth size="small" label="Details (optional)" value={evDetails} onChange={(e) => setEvDetails(e.target.value)} sx={{ mb: 2 }} />
                <Box sx={{ textAlign: "right" }}>
                  <Button variant="contained" startIcon={<EventIcon />} disabled={evTitle.trim().length < 2 || !evStart || busy} onClick={addEvent} sx={{ borderRadius: "10px", fontWeight: 700 }}>
                    Add to calendar
                  </Button>
                </Box>
                <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1 }}>
                  Exam date sheets from Examinations appear in the app's calendar automatically.
                </Typography>
              </Paper>
              {data.events.length === 0 ? (
                <Typography color="text.secondary">Nothing on the calendar yet.</Typography>
              ) : (
                data.events.map((e) => {
                  const t = EVENT_TYPES.find((x) => x.key === e.type) ?? EVENT_TYPES[1];
                  return (
                    <Paper key={e.id} elevation={0} sx={{ ...card, mb: 1.5, display: "flex", gap: 2, alignItems: "center" }}>
                      <Box sx={{ width: 56, textAlign: "center", py: 0.75, borderRadius: "12px", bgcolor: t.bg, color: t.color }}>
                        <Typography sx={{ fontWeight: 800, fontSize: 20, lineHeight: 1.1 }}>{Number(e.startDate.slice(8, 10))}</Typography>
                        <Typography sx={{ fontSize: 11, fontWeight: 700 }}>{fmt(e.startDate).split(" ")[1]}</Typography>
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography fontWeight={800}>{e.title}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {t.label}
                          {e.endDate !== e.startDate ? ` · until ${fmt(e.endDate)}` : ""}
                          {e.details ? ` · ${e.details}` : ""}
                        </Typography>
                      </Box>
                      <IconButton onClick={() => remove("events", e.id)} sx={{ color: "#dc2626" }}>
                        <DeleteIcon />
                      </IconButton>
                    </Paper>
                  );
                })
              )}
            </Box>
          </Box>
        )}
      </Box>
    </MainLayout>
  );
}
