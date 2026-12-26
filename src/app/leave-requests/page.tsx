"use client";

// Leave requests from the Campusly app. Students' requests go to their class teacher
// in the app; the office sees them all here and can decide too. Teachers' requests
// come only to the office.

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Avatar,
  Badge,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  CheckCircleOutline as ApproveIcon,
  EventBusy as LeaveIcon,
  Groups as StudentsIcon,
  HighlightOff as RejectIcon,
  OpenInNew as OpenIcon,
  Refresh as RefreshIcon,
  School as TeachersIcon,
} from "@mui/icons-material";
import { toast } from "sonner";
import MainLayout from "@/components/layout/MainLayout";
import AppServiceError from "@/components/AppServiceError";
import { refreshLeaveRequests, useLeaveRequests } from "@/components/layout/useLeaveRequests";
import { hasPermission, Permission } from "@/lib/permissions";
import { colorFor, initials } from "@/components/academics/ui";

type Kind = "students" | "teachers";
type Status = "PENDING" | "APPROVED" | "REJECTED" | "ALL";
interface Item {
  id: string;
  studentName?: string;
  teacherName?: string;
  classLabel?: string | null;
  kind?: "CASUAL" | "SICK" | "OTHER";
  fromDate: string;
  toDate: string;
  days: number;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  requestedByName?: string;
  decidedByName: string | null;
  note: string | null;
  createdAt: string;
  coreStudentId?: string;
  coreTeacherId?: string;
}

const STATUSES: { key: Status; label: string }[] = [
  { key: "PENDING", label: "Waiting" },
  { key: "APPROVED", label: "Approved" },
  { key: "REJECTED", label: "Not approved" },
  { key: "ALL", label: "All" },
];
const STATUS_CHIP: Record<string, { label: string; color: string; bg: string }> = {
  PENDING: { label: "Waiting", color: "#b45309", bg: "#fef3c7" },
  APPROVED: { label: "Approved", color: "#15803d", bg: "#dcfce7" },
  REJECTED: { label: "Not approved", color: "#b91c1c", bg: "#fee2e2" },
  CANCELLED: { label: "Cancelled", color: "#475569", bg: "#e2e8f0" },
};
const KIND_LABEL = { CASUAL: "Casual leave", SICK: "Sick leave", OTHER: "Other" };
const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-PK", { weekday: "short", day: "numeric", month: "short" });
const ago = (d: string) => new Date(d).toLocaleDateString("en-PK", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function LeaveRequestsPage() {
  const router = useRouter();
  const params = useSearchParams();
  const { data: session } = useSession();
  const role = session?.user?.role;
  const can = (p: Permission) => !!role && hasPermission(role, p, (session?.user as { permissions?: string[] })?.permissions);
  const counts = useLeaveRequests(true);

  const [kind, setKind] = useState<Kind>(params.get("tab") === "teachers" ? "teachers" : "students");
  const [status, setStatus] = useState<Status>("PENDING");
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<Item | null>(null);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/leave-requests/${kind}?status=${status}`, { cache: "no-store" });
    const d = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setError(d.error || "Could not load the requests");
      setItems([]);
      return;
    }
    setError(null);
    setItems(Array.isArray(d) ? d : []);
  }, [kind, status]);
  useEffect(() => {
    void load();
  }, [load]);

  const canDecide = can(kind === "teachers" ? Permission.UPDATE_TEACHER : Permission.UPDATE_STUDENT);

  const decide = async (item: Item, decision: "approve" | "reject", why?: string) => {
    setBusy(item.id);
    const res = await fetch(`/api/leave-requests/${kind}/${item.id}/${decision}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note: why || undefined }),
    });
    setBusy(null);
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return toast.error(d.error || "Could not do that");
    const who = item.studentName ?? item.teacherName;
    toast.success(decision === "approve" ? `Leave approved for ${who}` : `Leave not approved for ${who}`);
    setRejecting(null);
    setNote("");
    refreshLeaveRequests();
    void load();
  };

  const tabs = useMemo(
    () => [
      { key: "students" as Kind, label: "Students", icon: <StudentsIcon />, count: counts?.students ?? 0, note: "Class teachers decide in the app; you can too" },
      { key: "teachers" as Kind, label: "Teachers", icon: <TeachersIcon />, count: counts?.teachers ?? 0, note: "Only the office decides" },
    ],
    [counts]
  );

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Paper
          elevation={0}
          sx={{
            p: { xs: 2.5, md: 3 },
            mb: 3,
            borderRadius: "22px",
            color: "white",
            background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)",
            boxShadow: "0 18px 40px rgba(13,42,92,0.2)",
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
            <Avatar sx={{ width: 52, height: 52, bgcolor: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.3)" }}>
              <LeaveIcon />
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 220 }}>
              <Typography sx={{ fontSize: "1.6rem", fontWeight: 800, letterSpacing: "-0.4px" }}>Leave Requests</Typography>
              <Typography sx={{ opacity: 0.85, fontSize: 14 }}>Asked for in the Campusly app by families and teachers.</Typography>
            </Box>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
              {tabs.map((t) => (
                <Box key={t.key} sx={{ px: 1.75, py: 1, borderRadius: "14px", bgcolor: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.2)", minWidth: 96 }}>
                  <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.8px", opacity: 0.8 }}>{t.label.toUpperCase()} WAITING</Typography>
                  <Typography sx={{ fontSize: 22, fontWeight: 800, lineHeight: 1.1 }}>{counts ? t.count : "-"}</Typography>
                </Box>
              ))}
            </Box>
          </Box>
        </Paper>

        {/* Students / Teachers */}
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 2 }}>
          {tabs.map((t) => {
            const on = kind === t.key;
            return (
              <Box
                key={t.key}
                onClick={() => {
                  setKind(t.key);
                  router.replace(`/leave-requests?tab=${t.key}`);
                }}
                sx={{
                  flex: 1,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 1.5,
                  p: 1.75,
                  borderRadius: "16px",
                  bgcolor: on ? "#1a4a9c" : "white",
                  color: on ? "white" : "text.primary",
                  border: "1px solid",
                  borderColor: on ? "#1a4a9c" : "rgba(13,42,92,0.1)",
                  boxShadow: on ? "0 10px 24px rgba(26,74,156,0.25)" : "none",
                  transition: "all .2s ease",
                }}
              >
                <Badge badgeContent={t.count} color="error" max={99} invisible={!t.count}>
                  <Box sx={{ display: "flex", "& svg": { fontSize: 26 } }}>{t.icon}</Box>
                </Badge>
                <Box>
                  <Typography fontWeight={800}>{t.label}</Typography>
                  <Typography variant="body2" sx={{ opacity: 0.8 }}>
                    {t.note}
                  </Typography>
                </Box>
              </Box>
            );
          })}
        </Stack>

        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center", mb: 2 }}>
          {STATUSES.map((s) => {
            const on = status === s.key;
            return (
              <Chip
                key={s.key}
                label={s.label}
                onClick={() => setStatus(s.key)}
                sx={{
                  fontWeight: 700,
                  bgcolor: on ? "#1a4a9c" : "white",
                  color: on ? "white" : "#334155",
                  border: "1px solid",
                  borderColor: on ? "#1a4a9c" : "rgba(13,42,92,0.12)",
                  "&:hover": { bgcolor: on ? "#1a4a9c" : "#f3f6fb" },
                }}
              />
            );
          })}
          <Box sx={{ flex: 1 }} />
          <Tooltip title="Refresh">
            <IconButton
              onClick={() => {
                refreshLeaveRequests();
                void load();
              }}
              sx={{ bgcolor: "white", border: "1px solid rgba(13,42,92,0.12)" }}
            >
              <RefreshIcon />
            </IconButton>
          </Tooltip>
        </Box>

        {error && <AppServiceError error={error} onRetry={load} />}

        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
            <CircularProgress />
          </Box>
        ) : items.length === 0 && !error ? (
          <Paper elevation={0} sx={{ textAlign: "center", py: 7, borderRadius: "18px", border: "1.5px dashed rgba(13,42,92,0.15)" }}>
            <LeaveIcon sx={{ fontSize: 48, color: "#94a3b8" }} />
            <Typography fontWeight={700} color="#334155">
              {status === "PENDING" ? "No leave requests waiting" : "Nothing here yet"}
            </Typography>
          </Paper>
        ) : (
          <Stack spacing={1.5}>
            {items.map((l) => {
              const name = l.studentName ?? l.teacherName ?? "";
              const st = STATUS_CHIP[l.status] ?? STATUS_CHIP.PENDING;
              const profile = l.coreStudentId ? `/students/${l.coreStudentId}` : l.coreTeacherId ? `/teachers/${l.coreTeacherId}` : null;
              return (
                <Paper key={l.id} elevation={0} sx={{ p: 2, borderRadius: "16px", border: "1px solid rgba(13,42,92,0.08)", boxShadow: "0 4px 14px rgba(13,42,92,0.04)" }}>
                  <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ md: "center" }}>
                    <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
                      <Avatar sx={{ bgcolor: colorFor(name), fontWeight: 800 }}>{initials(name)}</Avatar>
                      <Box sx={{ minWidth: 0 }}>
                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                          <Typography fontWeight={800}>{name}</Typography>
                          {l.classLabel && <Chip size="small" label={l.classLabel} variant="outlined" />}
                          {l.kind && <Chip size="small" label={KIND_LABEL[l.kind]} variant="outlined" />}
                          <Chip size="small" label={st.label} sx={{ fontWeight: 800, color: st.color, bgcolor: st.bg }} />
                        </Stack>
                        <Typography sx={{ fontWeight: 700, color: "#1a4a9c", mt: 0.25 }}>
                          {l.fromDate === l.toDate ? day(l.fromDate) : `${day(l.fromDate)} to ${day(l.toDate)}`} · {l.days} day{l.days === 1 ? "" : "s"}
                        </Typography>
                        <Typography variant="body2" sx={{ mt: 0.25 }}>
                          {l.reason}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {l.requestedByName ? `Asked by ${l.requestedByName} · ` : ""}
                          {ago(l.createdAt)}
                          {l.decidedByName ? ` · ${l.status === "APPROVED" ? "approved" : "decided"} by ${l.decidedByName}` : ""}
                          {l.note ? ` · "${l.note}"` : ""}
                        </Typography>
                      </Box>
                    </Stack>
                    <Stack direction="row" spacing={1} justifyContent="flex-end">
                      {profile && (
                        <Tooltip title="Open profile">
                          <IconButton onClick={() => router.push(profile)}>
                            <OpenIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                      {l.status === "PENDING" && canDecide && (
                        <>
                          <Button color="error" variant="outlined" startIcon={<RejectIcon />} disabled={busy === l.id} onClick={() => setRejecting(l)} sx={{ borderRadius: "10px", fontWeight: 700 }}>
                            Reject
                          </Button>
                          <Button color="success" variant="contained" startIcon={busy === l.id ? <CircularProgress size={16} color="inherit" /> : <ApproveIcon />} disabled={busy === l.id} onClick={() => void decide(l, "approve")} sx={{ borderRadius: "10px", fontWeight: 700 }}>
                            Approve
                          </Button>
                        </>
                      )}
                    </Stack>
                  </Stack>
                </Paper>
              );
            })}
          </Stack>
        )}

        <Dialog open={!!rejecting} onClose={() => setRejecting(null)} maxWidth="xs" fullWidth>
          <DialogTitle>Not approve {rejecting?.studentName ?? rejecting?.teacherName}&apos;s leave?</DialogTitle>
          <DialogContent>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              They get a notification in the app. Add a short reason if you like.
            </Typography>
            <TextField fullWidth size="small" label="Reason (they see it)" value={note} onChange={(e) => setNote(e.target.value)} inputProps={{ maxLength: 300 }} placeholder="e.g. Exams that week, please come" />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setRejecting(null)}>Cancel</Button>
            <Button color="error" variant="contained" disabled={!rejecting || busy === rejecting.id} onClick={() => rejecting && void decide(rejecting, "reject", note.trim())}>
              Reject
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </MainLayout>
  );
}

export default function Page() {
  return (
    <Suspense>
      <LeaveRequestsPage />
    </Suspense>
  );
}
