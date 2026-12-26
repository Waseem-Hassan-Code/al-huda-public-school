"use client";
// SMS Center: the school's SMS phone and every SMS it sends. SMS wait safely on the
// Campusly server while the phone is offline and go out when it is back; a failure
// for a temporary reason (no signal...) is retried by itself, and anything that
// still failed can be sent again here.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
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
  HourglassTop as WaitingIcon,
  Refresh as RetryIcon,
  Search as SearchIcon,
  Send as ComposeIcon,
  Sms as SmsIcon,
  WifiTethering as LiveIcon,
} from "@mui/icons-material";
import { toast } from "sonner";
import MainLayout from "@/components/layout/MainLayout";
import AppServiceError from "@/components/AppServiceError";
import PhoneCard from "@/components/sms/PhoneCard";
import SmsSetupDialog from "@/components/sms/SmsSetupDialog";
import { ago, pkNumber, smsApi, smsState, when, type SmsItem, type SmsList, type SmsStatus } from "@/components/sms/sms-data";

type Filter = "ALL" | "WAITING" | "SENT" | "FAILED" | "CANCELLED";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "WAITING", label: "Waiting" },
  { key: "SENT", label: "Sent" },
  { key: "FAILED", label: "Failed" },
  { key: "CANCELLED", label: "Cancelled" },
];

function Stat({ label, value, icon, color, onClick, active }: { label: string; value: number | string; icon: React.ReactNode; color: string; onClick?: () => void; active?: boolean }) {
  return (
    <Box
      onClick={onClick}
      sx={{
        px: 2,
        py: 1.5,
        borderRadius: "16px",
        bgcolor: active ? "rgba(255,255,255,0.24)" : "rgba(255,255,255,0.12)",
        border: "1px solid rgba(255,255,255,0.2)",
        minWidth: 118,
        cursor: onClick ? "pointer" : "default",
        transition: "background .2s",
        "&:hover": onClick ? { bgcolor: "rgba(255,255,255,0.2)" } : undefined,
      }}
    >
      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ opacity: 0.9 }}>
        <Box sx={{ color, display: "flex", "& svg": { fontSize: 17 } }}>{icon}</Box>
        <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.8px" }}>{label.toUpperCase()}</Typography>
      </Stack>
      <Typography sx={{ fontSize: 26, fontWeight: 800, lineHeight: 1.15, mt: 0.25 }}>{value}</Typography>
    </Box>
  );
}

// An older Campusly server answers with a bare array; never let that break the page
function asList(d: unknown): SmsList {
  const o = (d ?? {}) as Partial<SmsList>;
  const items = Array.isArray(d) ? (d as SmsItem[]) : Array.isArray(o.items) ? o.items : [];
  return { ...(o as SmsList), items, more: Boolean(o.more), week: { waiting: 0, sent: 0, delivered: 0, failed: 0, cancelled: 0, ...(o.week ?? {}) } };
}

export default function SmsCenter() {
  const router = useRouter();
  const [status, setStatus] = useState<SmsStatus | null>(null);
  const [list, setList] = useState<SmsList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [setup, setSetup] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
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
      setList(asList(await smsApi<unknown>(undefined, `?${qs}`)));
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
      const next = asList(await smsApi<unknown>(undefined, `?${qs}`));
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
        {/* Banner */}
        <Paper elevation={0} sx={{ p: { xs: 2.5, md: 3 }, mb: 3, borderRadius: "24px", color: "white", background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)", boxShadow: "0 18px 40px rgba(13,42,92,0.2)" }}>
          <Stack direction={{ xs: "column", lg: "row" }} spacing={2.5} alignItems={{ lg: "center" }}>
            <Stack direction="row" spacing={2} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
              <Avatar sx={{ width: 56, height: 56, bgcolor: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.3)" }}>
                <SmsIcon />
              </Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: "1.7rem", fontWeight: 800, letterSpacing: "-0.4px" }}>SMS Center</Typography>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ opacity: 0.9 }}>
                  {phones.length ? (
                    <>
                      <Box sx={{ width: 9, height: 9, borderRadius: "50%", bgcolor: anyOnline ? "#4ade80" : "#f87171", boxShadow: anyOnline ? "0 0 0 4px rgba(74,222,128,0.25)" : "none" }} />
                      <Typography sx={{ fontSize: 14 }}>
                        {anyOnline ? `${phones.find((p) => p.online)?.name} is connected` : `Phone offline · seen ${ago(lastSeen)}`}
                      </Typography>
                    </>
                  ) : (
                    <Typography sx={{ fontSize: 14 }}>Sent from the school&apos;s own phone, automatically</Typography>
                  )}
                </Stack>
              </Box>
            </Stack>
            <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap>
              <Stat label="Waiting" value={list?.week.waiting ?? "-"} icon={<WaitingIcon />} color="#93c5fd" onClick={() => setFilter("WAITING")} active={filter === "WAITING"} />
              <Stat label="Sent · 7 days" value={list?.week.sent ?? "-"} icon={<SentIcon />} color="#86efac" onClick={() => setFilter("SENT")} active={filter === "SENT"} />
              <Stat label="Failed · 7 days" value={list?.week.failed ?? "-"} icon={<FailedIcon />} color="#fca5a5" onClick={() => setFilter("FAILED")} active={filter === "FAILED"} />
            </Stack>
            <Stack direction={{ xs: "row", lg: "column" }} spacing={1}>
              <Button variant="contained" startIcon={<ComposeIcon />} onClick={() => router.push("/messaging")} sx={{ bgcolor: "white", color: "#0d2a5c", fontWeight: 800, borderRadius: "12px", "&:hover": { bgcolor: "#eef2ff" } }}>
                Write SMS
              </Button>
              <Button startIcon={<LinkIcon />} onClick={() => setSetup(true)} sx={{ color: "white", border: "1px solid rgba(255,255,255,0.35)", borderRadius: "12px", fontWeight: 700 }}>
                {phones.length ? "Link a phone" : "Set up phone"}
              </Button>
            </Stack>
          </Stack>
        </Paper>

        {error && <AppServiceError error={error} onRetry={() => void Promise.all([loadStatus(), loadList()])} />}
        {banner && (
          <Alert severity={banner.tone} icon={!anyOnline && phones.length ? <OfflineIcon /> : banner.tone === "info" && status?.retrying ? <RetryIcon /> : undefined} sx={{ mb: 2.5, borderRadius: "14px" }} action={!phones.length ? <Button onClick={() => setSetup(true)}>Set up</Button> : undefined}>
            {banner.text}
          </Alert>
        )}

        <Grid container spacing={2.5}>
          {/* Messages */}
          <Grid size={{ xs: 12, lg: 8 }}>
            <Paper elevation={0} sx={{ borderRadius: "20px", border: "1px solid rgba(13,42,92,0.08)", overflow: "hidden" }}>
              <Box sx={{ p: 2, display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center", borderBottom: "1px solid", borderColor: "divider" }}>
                {FILTERS.map((f) => {
                  const on = filter === f.key;
                  const n = f.key === "WAITING" ? list?.week.waiting : f.key === "FAILED" ? list?.week.failed : undefined;
                  return (
                    <Chip
                      key={f.key}
                      label={n ? `${f.label} (${n})` : f.label}
                      onClick={() => setFilter(f.key)}
                      sx={{ fontWeight: 700, bgcolor: on ? "#1a4a9c" : "transparent", color: on ? "white" : "#334155", border: "1px solid", borderColor: on ? "#1a4a9c" : "rgba(13,42,92,0.14)", "&:hover": { bgcolor: on ? "#1a4a9c" : "#f3f6fb" } }}
                    />
                  );
                })}
                <Box sx={{ flex: 1 }} />
                <TextField
                  size="small"
                  placeholder="Search name, number or text"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  sx={{ minWidth: 240, "& .MuiOutlinedInput-root": { borderRadius: "12px" } }}
                  InputProps={{ startAdornment: (<InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>) }}
                />
              </Box>

              {/* Actions on the selected SMS, or on all */}
              <Box sx={{ px: 2, py: 1, display: "flex", gap: 1, alignItems: "center", bgcolor: selected.size ? "#eff6ff" : "#fafbfd", borderBottom: "1px solid", borderColor: "divider", minHeight: 52 }}>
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
                    {(list?.week.failed ?? 0) > 0 && (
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
                <Box sx={{ py: 8, textAlign: "center" }}>
                  <CircularProgress />
                </Box>
              ) : items.length === 0 ? (
                <Box sx={{ py: 8, textAlign: "center", color: "text.secondary" }}>
                  <SmsIcon sx={{ fontSize: 46, color: "#cbd5e1" }} />
                  <Typography fontWeight={700}>{search ? "Nothing matches the search" : filter === "ALL" ? "No SMS yet" : "Nothing here"}</Typography>
                </Box>
              ) : (
                items.map((m: SmsItem) => {
                  const st = smsState(m);
                  const checked = selected.has(m.id);
                  return (
                    <Box key={m.id} sx={{ px: 2, py: 1.5, display: "flex", gap: 1.25, alignItems: "flex-start", borderBottom: "1px solid", borderColor: "divider", bgcolor: checked ? "#f5f9ff" : "white", "&:hover": { bgcolor: checked ? "#f0f6ff" : "#fafbfd" } }}>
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
                            <Typography variant="body2" color="text.secondary">
                              {pkNumber(m.to)}
                            </Typography>
                          )}
                          <Chip size="small" label={st.label} sx={{ fontWeight: 800, color: st.color, bgcolor: st.bg, height: 22 }} />
                        </Stack>
                        <Typography variant="body2" sx={{ mt: 0.4, color: "#334155", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                          {m.body}
                        </Typography>
                        <Typography variant="caption" color={m.status === "FAILED" ? "error" : "text.secondary"} component="div" sx={{ mt: 0.25 }}>
                          {[st.detail, `by ${m.createdByName}`].filter(Boolean).join(" · ")}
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
                  <Button onClick={() => void more()} disabled={loadingMore}>
                    {loadingMore ? "Loading..." : "Show older"}
                  </Button>
                </Box>
              )}
            </Paper>
          </Grid>

          {/* Phones and how it works */}
          <Grid size={{ xs: 12, lg: 4 }}>
            <Stack spacing={2}>
              <Typography sx={{ fontSize: 12, fontWeight: 800, letterSpacing: "1px", color: "text.secondary" }}>SMS PHONE{phones.length > 1 ? "S" : ""}</Typography>
              {phones.length ? (
                phones.map((p) => (
                  <PhoneCard
                    key={p.id}
                    p={p}
                    onRemove={() => setRemoving(p.id)}
                    onLimit={(n) => void act({ action: "limit", id: p.id, dailyLimit: n }, `Daily limit set to ${n}`)}
                  />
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

        <SmsSetupDialog open={setup} onClose={() => setSetup(false)} phonesBefore={phones.length} phonesNow={phones.length} />

        <Dialog open={!!removing} onClose={() => setRemoving(null)} maxWidth="xs" fullWidth>
          <DialogTitle>Remove this phone?</DialogTitle>
          <DialogContent>
            <Typography variant="body2" color="text.secondary">
              It stops sending the school&apos;s SMS straight away. SMS it had not sent go back to waiting for another phone.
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
