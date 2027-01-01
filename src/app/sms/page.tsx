"use client";
// SMS Center: the school's SMS phone and every SMS it sends. SMS wait safely on the
// Campusly server while the phone is offline and go out when it is back; a failure
// for a temporary reason (no signal...) is retried by itself, and anything that
// still failed can be sent again here. "Send SMS" writes to any typed number.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  AddLink as LinkIcon,
  Block as CancelIcon,
  CheckCircle as SentIcon,
  CloudOff as OfflineIcon,
  ErrorOutline as FailedIcon,
  Groups as ParentsIcon,
  HourglassTop as WaitingIcon,
  Refresh as RetryIcon,
  Search as SearchIcon,
  Send as ComposeIcon,
  Sms as SmsIcon,
  WifiTethering as LiveIcon,
  SettingsBackupRestore as RestoreIcon,
} from "@mui/icons-material";
import { toast } from "sonner";
import MainLayout from "@/components/layout/MainLayout";
import AppServiceError from "@/components/AppServiceError";
import PhoneCard from "@/components/sms/PhoneCard";
import SmsSetupDialog from "@/components/sms/SmsSetupDialog";
import QuickSmsDialog from "@/components/sms/QuickSmsDialog";
import CountUp from "@/components/ui/CountUp";
import { enter, lift, pulse, skeleton } from "@/components/ui/motion";
import { ago, pkNumber, smsApi, smsState, when, type SmsItem, type SmsList, type SmsStatus } from "@/components/sms/sms-data";

type Filter = "ALL" | "WAITING" | "SENT" | "FAILED" | "CANCELLED";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "WAITING", label: "Waiting" },
  { key: "SENT", label: "Sent" },
  { key: "FAILED", label: "Failed" },
  { key: "CANCELLED", label: "Cancelled" },
];
const IN_FILTER: Record<Filter, SmsItem["status"][] | null> = {
  ALL: null,
  WAITING: ["QUEUED", "SENDING"],
  SENT: ["SENT", "DELIVERED"],
  FAILED: ["FAILED"],
  CANCELLED: ["CANCELLED"],
};

function Stat({ label, value, icon, color, onClick, active, delay }: { label: string; value: number; icon: React.ReactNode; color: string; onClick?: () => void; active?: boolean; delay: number }) {
  return (
    <Box
      onClick={onClick}
      sx={{
        ...enter(delay, 70),
        px: 2,
        py: 1.5,
        height: 84,
        borderRadius: "16px",
        bgcolor: active ? "rgba(255,255,255,0.24)" : "rgba(255,255,255,0.11)",
        border: "1px solid",
        borderColor: active ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.18)",
        backdropFilter: "blur(6px)",
        cursor: onClick ? "pointer" : "default",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        transition: "background .2s, border-color .2s, transform .2s",
        "&:hover": onClick ? { bgcolor: "rgba(255,255,255,0.2)", transform: "translateY(-2px)" } : undefined,
      }}
    >
      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ opacity: 0.92 }}>
        <Box sx={{ color, display: "flex", "& svg": { fontSize: 17 } }}>{icon}</Box>
        <Typography noWrap sx={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.8px" }}>
          {label.toUpperCase()}
        </Typography>
      </Stack>
      <Typography sx={{ fontSize: 28, fontWeight: 800, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>
        <CountUp value={value} />
      </Typography>
    </Box>
  );
}

/**
 * The list as the page uses it. An older Campusly server answers with a bare array
 * and ignores the filter and search: they are applied here instead.
 */
function asList(d: unknown, filter: Filter = "ALL", search = ""): SmsList & { legacy?: boolean } {
  const o = (d ?? {}) as Partial<SmsList>;
  let items = Array.isArray(d) ? (d as SmsItem[]) : Array.isArray(o.items) ? o.items : [];
  const legacy = Array.isArray(d);
  if (legacy) {
    const want = IN_FILTER[filter];
    const q = search.toLowerCase();
    items = items.filter(
      (m) => (!want || want.includes(m.status)) && (!q || `${m.name ?? ""} ${m.to} ${m.body}`.toLowerCase().includes(q))
    );
  }
  return { ...(o as SmsList), items, more: Boolean(o.more), legacy, week: { waiting: 0, sent: 0, delivered: 0, failed: 0, cancelled: 0, ...(o.week ?? {}) } };
}

const RowSkeleton = () => (
  <Box sx={{ px: 2.5, py: 2, display: "flex", gap: 1.5, borderBottom: "1px solid", borderColor: "divider" }}>
    <Box sx={{ ...skeleton, width: 18, height: 18, borderRadius: "5px" }} />
    <Box sx={{ flex: 1 }}>
      <Box sx={{ ...skeleton, width: "38%", height: 14, mb: 1 }} />
      <Box sx={{ ...skeleton, width: "82%", height: 12, mb: 0.75 }} />
      <Box sx={{ ...skeleton, width: "26%", height: 10 }} />
    </Box>
  </Box>
);

export default function SmsCenter() {
  const router = useRouter();
  const [status, setStatus] = useState<SmsStatus | null>(null);
  const [list, setList] = useState<(SmsList & { legacy?: boolean }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [setup, setSetup] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [quick, setQuick] = useState(false);
  const [restoring, setRestoring] = useState<{ id: string; name: string } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      setStatus(await smsApi<SmsStatus>());
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  const loadList = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ list: "1", status: filter, limit: "50", ...(search ? { q: search } : {}) });
      setList(asList(await smsApi<unknown>(undefined, `?${qs}`), filter, search));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [filter, search]);

  useEffect(() => {
    setSelected(new Set());
    void loadList();
  }, [loadList]);
  // Live: faster while SMS are going out or a phone is being set up
  const active = setup || (status ? status.waiting + status.sending > 0 : false);
  useEffect(() => {
    void loadStatus();
    const t = setInterval(() => {
      void loadStatus();
      void loadList();
    }, active ? 4000 : 15000);
    return () => clearInterval(t);
  }, [loadStatus, loadList, active]);
  useEffect(() => {
    const t = setTimeout(() => setSearch(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q]);

  const act = async (body: object, done: string) => {
    setBusy(true);
    try {
      const d = await smsApi<{ queued?: number; cancelled?: number; ok?: boolean }>(body);
      toast.success(done.replace("{n}", String(d.queued ?? d.cancelled ?? "")));
      setSelected(new Set());
      await Promise.all([loadStatus(), loadList()]);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const more = async () => {
    if (!list?.items.length) return;
    setLoadingMore(true);
    try {
      const qs = new URLSearchParams({ list: "1", status: filter, limit: "50", before: list.items[list.items.length - 1].createdAt, ...(search ? { q: search } : {}) });
      const next = asList(await smsApi<unknown>(undefined, `?${qs}`), filter, search);
      setList({ ...next, items: [...list.items, ...next.items] });
    } finally {
      setLoadingMore(false);
    }
  };

  const phones = status?.phones ?? [];
  const anyOnline = phones.some((p) => p.online);
  const lastSeen = phones.map((p) => p.lastSeenAt).filter(Boolean).sort().pop() ?? null;
  const waiting = (status?.waiting ?? 0) + (status?.sending ?? 0);
  const items = list?.items ?? [];
  // Counts from the phone's status (right with any server version): waiting now, and today
  const today = status?.today ?? {};
  const counts = {
    waiting: waiting,
    sent: (today.SENT ?? 0) + (today.DELIVERED ?? 0),
    failed: today.FAILED ?? 0,
  };
  const chosen = items.filter((m) => selected.has(m.id));
  const canRetry = chosen.filter((m) => m.status === "FAILED" || m.status === "CANCELLED");
  const canCancel = chosen.filter((m) => m.status === "QUEUED");
  const allChecked = items.length > 0 && items.every((m) => selected.has(m.id));

  const banner = useMemo(() => {
    if (!status) return null;
    if (!phones.length) return { tone: "info" as const, text: "No SMS phone yet. Set up the school's Android phone to start sending SMS." };
    if (!anyOnline && waiting) return { tone: "warning" as const, text: `The phone is offline (last seen ${ago(lastSeen)}). ${waiting} SMS are waiting safely and go out by themselves when it is back online.` };
    if (!anyOnline) return { tone: "warning" as const, text: `The phone is offline (last seen ${ago(lastSeen)}). Check that it is on, charging and connected to the internet.` };
    if (status.retrying) return { tone: "info" as const, text: `${status.retrying} SMS could not go out (no signal or network busy) and are tried again in a few minutes.` };
    return null;
  }, [status, phones.length, anyOnline, waiting, lastSeen]);

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        {/* Banner: title, three numbers, actions, each in its own column */}
        <Paper
          elevation={0}
          sx={{
            ...enter(0),
            position: "relative",
            overflow: "hidden",
            p: { xs: 2.5, md: 3 },
            mb: 3,
            borderRadius: "24px",
            color: "white",
            background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)",
            boxShadow: "0 18px 40px rgba(13,42,92,0.2)",
            "&::after": { content: '""', position: "absolute", right: -80, top: -120, width: 320, height: 320, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,255,255,.16), transparent 70%)", pointerEvents: "none" },
          }}
        >
          <Box sx={{ position: "relative", display: "grid", gap: 2.5, alignItems: "center", gridTemplateColumns: { xs: "1fr", md: "minmax(0,1fr) auto", xl: "minmax(240px,1fr) auto auto" } }}>
            <Stack direction="row" spacing={2} alignItems="center" sx={{ minWidth: 0, gridColumn: { md: "1 / -1", xl: "auto" } }}>
              <Box sx={{ width: 56, height: 56, flexShrink: 0, borderRadius: "16px", display: "grid", placeItems: "center", bgcolor: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.3)" }}>
                <SmsIcon />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: "1.7rem", fontWeight: 800, letterSpacing: "-0.4px", lineHeight: 1.2 }}>SMS Center</Typography>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ opacity: 0.92, mt: 0.5 }}>
                  {phones.length ? (
                    <>
                      <Box sx={{ width: 9, height: 9, flexShrink: 0, borderRadius: "50%", bgcolor: anyOnline ? "#4ade80" : "#f87171", animation: anyOnline ? `${pulse} 2s infinite` : "none" }} />
                      <Typography noWrap sx={{ fontSize: 14 }}>
                        {anyOnline ? `${phones.find((p) => p.online)?.name} is connected` : `Phone offline · seen ${ago(lastSeen)}`}
                      </Typography>
                    </>
                  ) : (
                    <Typography sx={{ fontSize: 14 }}>Sent from the school&apos;s own phone, automatically</Typography>
                  )}
                </Stack>
              </Box>
            </Stack>
            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(118px, 1fr))", gap: 1.25 }}>
              <Stat delay={1} label="Waiting" value={counts.waiting} icon={<WaitingIcon />} color="#93c5fd" onClick={() => setFilter("WAITING")} active={filter === "WAITING"} />
              <Stat delay={2} label="Sent today" value={counts.sent} icon={<SentIcon />} color="#86efac" onClick={() => setFilter("SENT")} active={filter === "SENT"} />
              <Stat delay={3} label="Failed today" value={counts.failed} icon={<FailedIcon />} color="#fca5a5" onClick={() => setFilter("FAILED")} active={filter === "FAILED"} />
            </Box>
            <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr 1fr", xl: "1fr" }, minWidth: { xl: 190 }, gridColumn: { md: "1 / -1", xl: "auto" } }}>
              <Button variant="contained" startIcon={<ComposeIcon />} onClick={() => setQuick(true)} sx={{ height: 40, bgcolor: "white", color: "#0d2a5c", fontWeight: 800, borderRadius: "12px", boxShadow: "none", "&:hover": { bgcolor: "#eef2ff", boxShadow: "none" } }}>
                Send SMS
              </Button>
              <Button startIcon={<ParentsIcon />} onClick={() => router.push("/messaging")} sx={{ height: 40, color: "white", border: "1px solid rgba(255,255,255,0.35)", borderRadius: "12px", fontWeight: 700, "&:hover": { bgcolor: "rgba(255,255,255,.1)" } }}>
                Message parents
              </Button>
            </Box>
          </Box>
        </Paper>

        {status?.backup && <Alert severity="info">Server not reachable: sending through the backup connection</Alert>}
        {error && <AppServiceError error={error} onRetry={() => void Promise.all([loadStatus(), loadList()])} />}
        {banner && (
          <Alert severity={banner.tone} icon={!anyOnline && phones.length ? <OfflineIcon /> : banner.tone === "info" && status?.retrying ? <RetryIcon /> : undefined} sx={{ ...enter(1), mb: 2.5, borderRadius: "14px" }} action={!phones.length ? <Button onClick={() => setSetup(true)}>Set up</Button> : undefined}>
            {banner.text}
          </Alert>
        )}

        <Grid container spacing={2.5}>
          {/* Messages */}
          <Grid size={{ xs: 12, lg: 8 }}>
            <Paper elevation={0} sx={{ ...enter(2), borderRadius: "20px", border: "1px solid rgba(13,42,92,0.08)", overflow: "hidden", boxShadow: "0 6px 24px rgba(13,42,92,.05)" }}>
              <Box sx={{ p: 2, display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center", borderBottom: "1px solid", borderColor: "divider" }}>
                {/* Segmented filter */}
                <Box sx={{ display: "flex", p: 0.5, borderRadius: "12px", bgcolor: "#f1f5fb", gap: 0.25, flexWrap: "wrap" }}>
                  {FILTERS.map((f) => {
                    const on = filter === f.key;
                    const n = f.key === "WAITING" ? counts.waiting : f.key === "FAILED" && !list?.legacy ? list?.week.failed : undefined;
                    return (
                      <Box
                        key={f.key}
                        component="button"
                        onClick={() => setFilter(f.key)}
                        sx={{
                          border: 0,
                          cursor: "pointer",
                          px: 1.5,
                          height: 32,
                          borderRadius: "9px",
                          fontWeight: 700,
                          fontSize: 13,
                          fontFamily: "inherit",
                          color: on ? "#0d2a5c" : "#64748b",
                          bgcolor: on ? "white" : "transparent",
                          boxShadow: on ? "0 2px 8px rgba(13,42,92,.12)" : "none",
                          transition: "all .2s",
                          display: "flex",
                          alignItems: "center",
                          gap: 0.75,
                          "&:hover": { color: "#0d2a5c" },
                        }}
                      >
                        {f.label}
                        {!!n && (
                          <Box component="span" sx={{ px: 0.75, minWidth: 20, height: 18, borderRadius: "9px", fontSize: 11, lineHeight: "18px", textAlign: "center", bgcolor: f.key === "FAILED" ? "#fee2e2" : "#dbeafe", color: f.key === "FAILED" ? "#b91c1c" : "#1d4ed8" }}>
                            {n}
                          </Box>
                        )}
                      </Box>
                    );
                  })}
                </Box>
                <Box sx={{ flex: 1 }} />
                <TextField
                  size="small"
                  placeholder="Search name, number or text"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  sx={{ minWidth: 240, "& .MuiOutlinedInput-root": { borderRadius: "12px", bgcolor: "#fbfcfe" } }}
                  InputProps={{ startAdornment: (<InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>) }}
                />
              </Box>

              {/* Actions on the selected SMS, or on all */}
              <Box sx={{ px: 2, py: 1, display: "flex", gap: 1, alignItems: "center", bgcolor: selected.size ? "#eff6ff" : "#fafbfd", borderBottom: "1px solid", borderColor: "divider", minHeight: 52, transition: "background .2s" }}>
                <Checkbox size="small" checked={allChecked} indeterminate={!allChecked && selected.size > 0} onChange={() => setSelected(allChecked ? new Set() : new Set(items.map((m) => m.id)))} />
                {selected.size ? (
                  <>
                    <Typography variant="body2" fontWeight={700}>
                      {selected.size} selected
                    </Typography>
                    <Box sx={{ flex: 1 }} />
                    <Button size="small" startIcon={<RetryIcon />} disabled={busy || !canRetry.length} onClick={() => void act({ action: "retry", ids: canRetry.map((m) => m.id) }, "{n} SMS sent again")}>
                      Send again ({canRetry.length})
                    </Button>
                    <Button size="small" color="error" startIcon={<CancelIcon />} disabled={busy || !canCancel.length} onClick={() => void act({ action: "cancel", ids: canCancel.map((m) => m.id) }, "{n} SMS stopped")}>
                      Stop ({canCancel.length})
                    </Button>
                  </>
                ) : (
                  <>
                    <Typography variant="body2" color="text.secondary">
                      {status?.retrying ? `${status.retrying} retrying by themselves` : "Newest first"}
                    </Typography>
                    <Box sx={{ flex: 1 }} />
                    {counts.failed > 0 && (
                      <Button size="small" startIcon={<RetryIcon />} disabled={busy} onClick={() => void act({ action: "retry", all: true }, "{n} failed SMS sent again")}>
                        Send all failed again
                      </Button>
                    )}
                    {(status?.waiting ?? 0) > 0 && (
                      <Button size="small" color="error" startIcon={<CancelIcon />} disabled={busy} onClick={() => void act({ action: "cancel", all: true }, "{n} waiting SMS stopped")}>
                        Stop all waiting
                      </Button>
                    )}
                  </>
                )}
              </Box>

              {!list ? (
                [0, 1, 2, 3, 4].map((i) => <RowSkeleton key={i} />)
              ) : items.length === 0 ? (
                <Box sx={{ ...enter(0), py: 8, textAlign: "center", color: "text.secondary" }}>
                  <Box sx={{ width: 72, height: 72, mx: "auto", mb: 1.5, borderRadius: "22px", display: "grid", placeItems: "center", bgcolor: "#f1f5fb" }}>
                    <SmsIcon sx={{ fontSize: 34, color: "#94a3b8" }} />
                  </Box>
                  <Typography fontWeight={800} color="text.primary">
                    {search ? "Nothing matches the search" : filter === "ALL" ? "No SMS yet" : "Nothing here"}
                  </Typography>
                  {filter === "ALL" && !search && (
                    <Button startIcon={<ComposeIcon />} onClick={() => setQuick(true)} sx={{ mt: 1.5, borderRadius: "12px" }}>
                      Send the first SMS
                    </Button>
                  )}
                </Box>
              ) : (
                items.map((m: SmsItem, i) => {
                  const st = smsState(m);
                  const checked = selected.has(m.id);
                  return (
                    <Box
                      key={m.id}
                      sx={{
                        ...enter(i, 25),
                        px: 2,
                        py: 1.5,
                        display: "flex",
                        gap: 1.25,
                        alignItems: "flex-start",
                        borderBottom: "1px solid",
                        borderColor: "divider",
                        borderLeft: "3px solid",
                        borderLeftColor: checked ? "primary.main" : "transparent",
                        bgcolor: checked ? "#f5f9ff" : "white",
                        transition: "background .15s, border-color .15s",
                        "&:hover": { bgcolor: checked ? "#f0f6ff" : "#fafbfd" },
                      }}
                    >
                      <Checkbox
                        size="small"
                        checked={checked}
                        onChange={() => {
                          const n = new Set(selected);
                          if (n.has(m.id)) n.delete(m.id);
                          else n.add(m.id);
                          setSelected(n);
                        }}
                        sx={{ mt: -0.5 }}
                      />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                          <Typography fontWeight={800}>{m.name || pkNumber(m.to)}</Typography>
                          {m.name && (
                            <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums" }}>
                              {pkNumber(m.to)}
                            </Typography>
                          )}
                          <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.6, px: 1, height: 22, borderRadius: "11px", fontSize: 12, fontWeight: 800, color: st.color, bgcolor: st.bg }}>
                            <Box sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: st.color }} />
                            {st.label}
                          </Box>
                        </Stack>
                        <Typography variant="body2" sx={{ mt: 0.4, color: "#334155", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                          {m.body}
                        </Typography>
                        <Typography variant="caption" color={m.status === "FAILED" ? "error" : "text.secondary"} component="div" sx={{ mt: 0.25 }}>
                          {[st.detail, m.createdByName ? `by ${m.createdByName}` : null].filter(Boolean).join(" · ")}
                        </Typography>
                      </Box>
                      <Stack alignItems="flex-end" spacing={0.5}>
                        <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>
                          {when(m.createdAt)}
                        </Typography>
                        {(m.status === "FAILED" || m.status === "CANCELLED") && m.error !== "Not a mobile number" && (
                          <Tooltip title="Send again">
                            <IconButton size="small" color="primary" disabled={busy} onClick={() => void act({ action: "retry", ids: [m.id] }, "SMS sent again")}>
                              <RetryIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {m.status === "QUEUED" && (
                          <Tooltip title="Stop this SMS">
                            <IconButton size="small" color="error" disabled={busy} onClick={() => void act({ action: "cancel", ids: [m.id] }, "SMS stopped")}>
                              <CancelIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Stack>
                    </Box>
                  );
                })
              )}
              {list?.more && (
                <Box sx={{ p: 1.5, textAlign: "center" }}>
                  <Button onClick={() => void more()} disabled={loadingMore} sx={{ borderRadius: "12px" }}>
                    {loadingMore ? "Loading..." : "Show older"}
                  </Button>
                </Box>
              )}
            </Paper>
          </Grid>

          {/* Phones and how it works */}
          <Grid size={{ xs: 12, lg: 4 }}>
            <Stack spacing={2} sx={enter(3)}>
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Typography sx={{ fontSize: 12, fontWeight: 800, letterSpacing: "1px", color: "text.secondary" }}>SMS PHONE{phones.length > 1 ? "S" : ""}</Typography>
                {phones.length > 0 && (
                  <Button size="small" startIcon={<LinkIcon />} onClick={() => setSetup(true)} sx={{ borderRadius: "10px" }}>
                    Link a phone
                  </Button>
                )}
              </Stack>
              {phones.length ? (
                phones.map((p) => (
                  <Box key={p.id} sx={{ borderRadius: "18px", ...lift }}>
                    <PhoneCard p={p} onRemove={() => setRemoving(p.id)} onLimit={(n) => void act({ action: "limit", id: p.id, dailyLimit: n }, `Daily limit set to ${n}`)} onAnswered={() => void loadStatus()} />
                  </Box>
                ))
              ) : (
                <Paper elevation={0} sx={{ p: 3, borderRadius: "18px", border: "1.5px dashed rgba(13,42,92,0.18)", textAlign: "center" }}>
                  <LiveIcon sx={{ fontSize: 40, color: "#94a3b8" }} />
                  <Typography fontWeight={800} sx={{ mt: 1 }}>
                    No phone linked
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    Any Android phone with the school&apos;s SIM.
                  </Typography>
                  <Button variant="contained" startIcon={<LinkIcon />} onClick={() => setSetup(true)} sx={{ borderRadius: "12px" }}>
                    Set up the SMS phone
                  </Button>
                </Paper>
              )}
              {/* Removed lately: link the same phone again with its history */}
              {(status?.removed?.length ?? 0) > 0 && (
                <Paper elevation={0} sx={{ p: 2, borderRadius: "18px" }}>
                  <Typography sx={{ fontSize: 12, fontWeight: 800, letterSpacing: "1px", color: "text.secondary", mb: 1 }}>REMOVED LATELY</Typography>
                  <Stack spacing={1}>
                    {status!.removed!.map((r) => (
                      <Stack key={r.id} direction="row" alignItems="center" spacing={1.25} sx={{ p: 1, borderRadius: "12px", bgcolor: "rgba(241,245,249,.7)" }}>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography fontWeight={700} noWrap>
                            {r.name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" noWrap component="div">
                            {[r.model, `removed ${ago(r.removedAt)}`].filter(Boolean).join(" · ")}
                          </Typography>
                        </Box>
                        <Button size="small" startIcon={<RestoreIcon />} onClick={() => setRestoring({ id: r.id, name: r.name })} sx={{ borderRadius: "10px", fontWeight: 800 }}>
                          Restore
                        </Button>
                      </Stack>
                    ))}
                  </Stack>
                </Paper>
              )}
              <Paper elevation={0} sx={{ p: 2.25, borderRadius: "18px", bgcolor: "#f6f8fc", border: "1px solid rgba(13,42,92,0.06)" }}>
                <Typography fontWeight={800} sx={{ mb: 1 }}>
                  How sending works
                </Typography>
                {[
                  "SMS wait safely on the server while the phone is offline, and go out by themselves when it is back.",
                  "No signal or a busy network: the SMS is tried again after 1, 5 and 15 minutes.",
                  "A daily limit keeps the SIM from being blocked for bulk SMS. The rest go out the next day.",
                  "Anything that still failed can be sent again here, one by one or all at once.",
                ].map((t) => (
                  <Stack key={t} direction="row" spacing={1} sx={{ mb: 0.75 }}>
                    <Box sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: "#1a4a9c", mt: 0.9, flexShrink: 0 }} />
                    <Typography variant="body2" color="text.secondary">
                      {t}
                    </Typography>
                  </Stack>
                ))}
              </Paper>
            </Stack>
          </Grid>
        </Grid>

        <QuickSmsDialog open={quick} onClose={() => setQuick(false)} onSent={() => void Promise.all([loadStatus(), loadList()])} />
        <SmsSetupDialog open={setup} onClose={() => setSetup(false)} phonesBefore={phones.length} phonesNow={phones.length} />
        <SmsSetupDialog
          open={!!restoring}
          restore={restoring}
          onClose={() => setRestoring(null)}
          phonesBefore={phones.length}
          phonesNow={phones.length}
          linkedIds={phones.map((p) => p.id)}
        />

        <Dialog open={!!removing} onClose={() => setRemoving(null)} maxWidth="xs" fullWidth>
          <DialogTitle>Remove this phone?</DialogTitle>
          <DialogContent>
            <Typography variant="body2" color="text.secondary">
              It stops sending the school&apos;s SMS straight away. SMS it had not sent go back to waiting for another phone. You can restore it later under &quot;Removed lately&quot;, with its history.
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setRemoving(null)}>Cancel</Button>
            <Button
              color="error"
              variant="contained"
              onClick={() => {
                const id = removing;
                setRemoving(null);
                if (id) void act({ action: "remove", id }, "Phone removed");
              }}
            >
              Remove
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </MainLayout>
  );
}
