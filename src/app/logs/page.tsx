"use client";

// Transaction logs: everything done in the app (fees taken, students added,
// attendance saved...), who did it and when, as a timeline by day. Each entry
// reads as a sentence and opens to show its details.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Avatar, Box, Button, Chip, CircularProgress, IconButton, InputAdornment, MenuItem, Paper, Skeleton, TextField, Tooltip, Typography } from "@mui/material";
import {
  Search as SearchIcon,
  History as HistoryIcon,
  AddCircle as CreateIcon,
  Edit as UpdateIcon,
  Delete as DeleteIcon,
  Payments as PaymentIcon,
  SwapHoriz as StatusIcon,
  ToggleOn as ActivateIcon,
  ToggleOff as DeactivateIcon,
  TrendingUp as PromoteIcon,
  CompareArrows as TransferIcon,
  ReceiptLong as FeeIcon,
  EmojiEvents as ResultIcon,
  Refresh as RefreshIcon,
  Close as CloseIcon,
  ExpandMore as MoreIcon,
} from "@mui/icons-material";
import MainLayout from "@/components/layout/MainLayout";

interface Log {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown>;
  about: string | null;
  ipAddress: string | null;
  createdAt: string;
  user: { id: string; name: string; email: string; avatar: string | null };
}

const ACTIONS: Record<string, { label: string; verb: string; icon: React.ReactNode; color: string }> = {
  CREATE: { label: "Added", verb: "added", icon: <CreateIcon />, color: "#16a34a" },
  UPDATE: { label: "Changed", verb: "changed", icon: <UpdateIcon />, color: "#2563eb" },
  DELETE: { label: "Deleted", verb: "deleted", icon: <DeleteIcon />, color: "#dc2626" },
  PAYMENT_RECEIVED: { label: "Payments", verb: "received a payment", icon: <PaymentIcon />, color: "#059669" },
  STATUS_CHANGE: { label: "Status", verb: "changed the status of", icon: <StatusIcon />, color: "#7c3aed" },
  ACTIVATE: { label: "Activated", verb: "activated", icon: <ActivateIcon />, color: "#0891b2" },
  DEACTIVATE: { label: "Deactivated", verb: "deactivated", icon: <DeactivateIcon />, color: "#64748b" },
  PROMOTE: { label: "Promoted", verb: "promoted", icon: <PromoteIcon />, color: "#d97706" },
  TRANSFER: { label: "Transferred", verb: "transferred", icon: <TransferIcon />, color: "#db2777" },
  FEE_GENERATED: { label: "Fees made", verb: "generated fee vouchers", icon: <FeeIcon />, color: "#ca8a04" },
  RESULT_PUBLISHED: { label: "Results", verb: "published results", icon: <ResultIcon />, color: "#9333ea" },
};
const ENTITY: Record<string, string> = {
  USER: "user",
  STUDENT: "student",
  TEACHER: "teacher",
  CLASS: "class",
  SECTION: "section",
  FEE: "fee",
  PAYMENT: "payment",
  ATTENDANCE: "attendance",
  EXAM: "exam",
  RESULT: "result",
  COMPLAINT: "complaint",
  TIMETABLE: "timetable",
  SUBJECT: "subject",
  SALARY: "salary",
  MESSAGE: "message",
};
const RANGES = [
  { days: 1, label: "Today" },
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 0, label: "All" },
];

const rs = (n: unknown) => (typeof n === "number" ? `Rs ${n.toLocaleString("en-PK")}` : null);
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-PK", { hour: "numeric", minute: "2-digit" });
const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const t = new Date();
  const y = new Date(Date.now() - 86_400_000);
  if (d.toDateString() === t.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-PK", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
};
const initials = (n: string) =>
  n
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** One line in plain words: what was done and to what */
function sentence(l: Log): { main: string; extra: string | null } {
  const d = l.details;
  const what = ENTITY[l.entityType] ?? l.entityType.toLowerCase();
  const a = ACTIONS[l.action];
  const name = l.about ?? (typeof d.name === "string" ? d.name : null) ?? (typeof d.description === "string" ? d.description : null);
  if (l.action === "PAYMENT_RECEIVED") {
    const allocated = Array.isArray(d.allocations) ? (d.allocations as { applied?: number; amount?: number }[]).reduce((n, x) => n + (Number(x.applied ?? x.amount) || 0), 0) : null;
    return { main: `received a payment${l.about ? ` from ${l.about}` : ""}`, extra: rs(d.amount) ?? rs(allocated) };
  }
  if (l.entityType === "PAYMENT" && d.type === "EXPENSE") return { main: `recorded an expense${typeof d.category === "string" ? ` (${d.category})` : ""}`, extra: [typeof d.description === "string" ? d.description : null, rs(d.amount)].filter(Boolean).join(" · ") || null };
  if (l.entityType === "ATTENDANCE") return { main: `saved attendance${l.about ? ` for ${l.about}` : ""}`, extra: [typeof d.date === "string" ? d.date : null, typeof d.recordsCount === "number" ? `${d.recordsCount} students` : null].filter(Boolean).join(" · ") || null };
  if (l.action === "FEE_GENERATED" || l.action === "RESULT_PUBLISHED") return { main: a.verb + (name ? ` for ${name}` : ""), extra: typeof d.count === "number" ? `${d.count} records` : null };
  if (l.action === "UPDATE" && Array.isArray(d.updatedFields)) return { main: `changed ${what}${name ? ` ${name}` : ""}`, extra: `${(d.updatedFields as string[]).slice(0, 5).join(", ")}${(d.updatedFields as string[]).length > 5 ? "…" : ""}` };
  return { main: `${a?.verb ?? l.action.toLowerCase()} ${l.action === "STATUS_CHANGE" ? "" : "a "}${what}${name ? `: ${name}` : ""}`.replace(/\s+/g, " "), extra: typeof d.email === "string" ? d.email : null };
}

export default function LogsPage() {
  const [items, setItems] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<{ today: number; byAction: Record<string, number> }>({ today: 0, byAction: {} });
  const [people, setPeople] = useState<{ id: string; name: string }[]>([]);
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [action, setAction] = useState("");
  const [entity, setEntity] = useState("");
  const [user, setUser] = useState("");
  const [days, setDays] = useState(7);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(
    async (p = 1) => {
      p === 1 ? setLoading(true) : setMore(true);
      setError(null);
      try {
        const qs = new URLSearchParams({ page: String(p), days: String(days), ...(q ? { q } : {}), ...(action ? { action } : {}), ...(entity ? { entity } : {}), ...(user ? { user } : {}) });
        const res = await fetch(`/api/logs?${qs}`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not load the logs");
        setItems((old) => (p === 1 ? data.items : [...old, ...data.items]));
        setPage(p);
        setTotalPages(data.totalPages);
        setTotal(data.total);
        setCounts(data.counts);
        setPeople(data.people);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
        setMore(false);
      }
    },
    [q, action, entity, user, days]
  );
  useEffect(() => {
    void load(1);
  }, [load]);

  const groups = useMemo(() => {
    const out: { day: string; items: Log[] }[] = [];
    for (const l of items) {
      const d = dayLabel(l.createdAt);
      if (out[out.length - 1]?.day !== d) out.push({ day: d, items: [] });
      out[out.length - 1].items.push(l);
    }
    return out;
  }, [items]);

  const filtered = !!(q || action || entity || user);
  const topActions = Object.entries(counts.byAction)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        {/* Slim header */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 2,
            flexWrap: "wrap",
            px: 2.5,
            py: 1.75,
            mb: 2,
            borderRadius: "18px",
            color: "#fff",
            background: "linear-gradient(120deg, var(--hero-from), var(--hero-mid) 60%, var(--hero-to))",
            boxShadow: "0 12px 30px -16px var(--hero-mid)",
          }}
        >
          <Box sx={{ width: 40, height: 40, borderRadius: "12px", display: "grid", placeItems: "center", bgcolor: "rgba(255,255,255,0.16)" }}>
            <HistoryIcon />
          </Box>
          <Box sx={{ flex: "1 1 220px", minWidth: 0 }}>
            <Typography sx={{ fontSize: 19, fontWeight: 900, lineHeight: 1.2 }}>Transaction logs</Typography>
            <Typography sx={{ fontSize: 13, opacity: 0.8 }} noWrap>
              Everything done in the app: who did it, and when
            </Typography>
          </Box>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            {[["Today", counts.today], ["In this view", total], ...topActions.map(([k, v]) => [ACTIONS[k]?.label ?? k, v] as [string, number])].map(([k, v]) => (
              <Box key={k} sx={{ px: 1.5, py: 0.5, borderRadius: "10px", bgcolor: "rgba(255,255,255,0.14)", border: "1px solid rgba(255,255,255,0.18)" }}>
                <Typography component="span" sx={{ fontWeight: 900, fontSize: 15, mr: 0.75 }}>
                  {v}
                </Typography>
                <Typography component="span" sx={{ fontSize: 12, opacity: 0.85 }}>
                  {k}
                </Typography>
              </Box>
            ))}
          </Box>
          <Tooltip title="Refresh">
            <IconButton onClick={() => load(1)} sx={{ color: "#fff", bgcolor: "rgba(255,255,255,0.12)" }}>
              <RefreshIcon />
            </IconButton>
          </Tooltip>
        </Box>

        {/* Filters */}
        <Paper sx={{ p: 1.5, mb: 2, borderRadius: "16px", display: "flex", gap: 1.25, flexWrap: "wrap", alignItems: "center" }}>
          <TextField
            size="small"
            placeholder="Search by person or record id"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ flex: "1 1 220px", maxWidth: 340 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
              endAdornment: search ? (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => setSearch("")}>
                    <CloseIcon fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ) : undefined,
            }}
          />
          <TextField select size="small" label="What" value={action} onChange={(e) => setAction(e.target.value)} sx={{ minWidth: 150 }}>
            <MenuItem value="">Anything</MenuItem>
            {Object.entries(ACTIONS).map(([k, a]) => (
              <MenuItem key={k} value={k}>
                {a.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField select size="small" label="About" value={entity} onChange={(e) => setEntity(e.target.value)} sx={{ minWidth: 140 }}>
            <MenuItem value="">Any record</MenuItem>
            {Object.entries(ENTITY).map(([k, v]) => (
              <MenuItem key={k} value={k}>
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </MenuItem>
            ))}
          </TextField>
          <TextField select size="small" label="Who" value={user} onChange={(e) => setUser(e.target.value)} sx={{ minWidth: 160 }}>
            <MenuItem value="">Everyone</MenuItem>
            {people.map((p) => (
              <MenuItem key={p.id} value={p.id}>
                {p.name}
              </MenuItem>
            ))}
          </TextField>
          <Box sx={{ display: "flex", gap: 0.5, p: 0.5, borderRadius: "12px", bgcolor: "rgba(13,42,92,0.05)" }}>
            {RANGES.map((r) => (
              <Box
                key={r.days}
                onClick={() => setDays(r.days)}
                sx={{ px: 1.5, py: 0.6, borderRadius: "9px", cursor: "pointer", fontSize: 13, fontWeight: 700, bgcolor: days === r.days ? "#fff" : "transparent", boxShadow: days === r.days ? "0 2px 6px rgba(13,42,92,0.12)" : "none", color: days === r.days ? "var(--hero-mid)" : "text.secondary" }}
              >
                {r.label}
              </Box>
            ))}
          </Box>
          {filtered && (
            <Button
              size="small"
              onClick={() => {
                setSearch("");
                setAction("");
                setEntity("");
                setUser("");
              }}
            >
              Clear
            </Button>
          )}
        </Paper>

        {error && (
          <Paper sx={{ p: 3, mb: 2, borderRadius: "16px", textAlign: "center" }}>
            <Typography color="error" fontWeight={700}>
              {error}
            </Typography>
            <Button onClick={() => load(1)} sx={{ mt: 1 }}>
              Try again
            </Button>
          </Paper>
        )}

        {/* Timeline */}
        {loading ? (
          <Paper sx={{ p: 2, borderRadius: "18px" }}>
            {[0, 1, 2, 3, 4].map((i) => (
              <Box key={i} sx={{ display: "flex", gap: 2, py: 1.25 }}>
                <Skeleton variant="rounded" width={36} height={36} />
                <Box sx={{ flex: 1 }}>
                  <Skeleton width="45%" />
                  <Skeleton width="25%" />
                </Box>
              </Box>
            ))}
          </Paper>
        ) : items.length === 0 ? (
          <Paper sx={{ py: 7, borderRadius: "18px", textAlign: "center" }}>
            <HistoryIcon sx={{ fontSize: 48, color: "#cbd5e1" }} />
            <Typography fontWeight={800}>Nothing recorded {days === 1 ? "today" : days ? `in the last ${days} days` : "yet"}</Typography>
            <Typography variant="body2" color="text.secondary">
              {filtered ? "Try other filters." : "Fees, admissions, attendance and other changes appear here as they happen."}
            </Typography>
          </Paper>
        ) : (
          groups.map((g) => (
            <Box key={g.day} sx={{ mb: 2 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1, ml: 0.5 }}>
                <Typography sx={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.08em", color: "text.secondary", textTransform: "uppercase" }}>{g.day}</Typography>
                <Chip size="small" label={g.items.length} sx={{ height: 20, fontWeight: 800, fontSize: 11 }} />
              </Box>
              <Paper sx={{ borderRadius: "18px", overflow: "hidden" }}>
                {g.items.map((l, i) => {
                  const a = ACTIONS[l.action] ?? { label: l.action, verb: l.action, icon: <HistoryIcon />, color: "#475569" };
                  const s = sentence(l);
                  const isOpen = open === l.id;
                  const detailRows = Object.entries(l.details).filter(([, v]) => v !== null && v !== undefined && v !== "" && typeof v !== "object");
                  return (
                    <Box key={l.id} sx={{ borderTop: i ? "1px solid rgba(13,42,92,0.06)" : 0 }}>
                      <Box
                        onClick={() => setOpen(isOpen ? null : l.id)}
                        sx={{ display: "flex", alignItems: "center", gap: 1.5, px: 2, py: 1.25, cursor: "pointer", transition: "background .15s", "&:hover": { bgcolor: "rgba(13,42,92,0.025)" } }}
                      >
                        <Box sx={{ width: 36, height: 36, minWidth: 36, borderRadius: "11px", display: "grid", placeItems: "center", color: a.color, bgcolor: `${a.color}14`, "& svg": { fontSize: 19 } }}>{a.icon}</Box>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Typography sx={{ fontSize: 14.5, lineHeight: 1.35 }} noWrap>
                            <b>{l.user.name}</b> {s.main}
                          </Typography>
                          {s.extra ? (
                            <Typography variant="body2" color="text.secondary" noWrap>
                              {s.extra}
                            </Typography>
                          ) : null}
                        </Box>
                        <Chip size="small" label={(ENTITY[l.entityType] ?? l.entityType).replace(/^./, (c) => c.toUpperCase())} variant="outlined" sx={{ display: { xs: "none", sm: "flex" }, fontWeight: 700 }} />
                        <Typography variant="body2" color="text.secondary" sx={{ minWidth: 64, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                          {time(l.createdAt)}
                        </Typography>
                        <MoreIcon sx={{ color: "text.disabled", transform: isOpen ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
                      </Box>
                      {isOpen && (
                        <Box sx={{ px: 2, pb: 1.75, pl: { xs: 2, sm: 8.5 } }}>
                          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1, p: 1.5, borderRadius: "12px", bgcolor: "rgba(13,42,92,0.035)" }}>
                            <Detail k="By" v={`${l.user.name} (${l.user.email})`} />
                            <Detail k="When" v={new Date(l.createdAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })} />
                            {l.about ? <Detail k="About" v={l.about} /> : null}
                            <Detail k="Record" v={l.entityId} mono />
                            {detailRows.slice(0, 10).map(([k, v]) => (
                              <Detail key={k} k={k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())} v={typeof v === "number" && /amount|fee|paid|total/i.test(k) ? (rs(v) ?? String(v)) : String(v)} mono={/id$/i.test(k)} />
                            ))}
                            {l.ipAddress ? <Detail k="From" v={l.ipAddress} mono /> : null}
                          </Box>
                        </Box>
                      )}
                    </Box>
                  );
                })}
              </Paper>
            </Box>
          ))
        )}

        {page < totalPages && !loading && (
          <Box sx={{ display: "flex", justifyContent: "center", mt: 1 }}>
            <Button variant="outlined" onClick={() => load(page + 1)} disabled={more} startIcon={more ? <CircularProgress size={16} /> : undefined} sx={{ borderRadius: "12px", fontWeight: 700 }}>
              Show older
            </Button>
          </Box>
        )}
      </Box>
    </MainLayout>
  );
}

function Detail({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={{ fontSize: 11, fontWeight: 800, color: "text.secondary", letterSpacing: "0.04em", textTransform: "uppercase" }}>{k}</Typography>
      <Typography sx={{ fontSize: 13.5, fontFamily: mono ? "ui-monospace, monospace" : undefined, wordBreak: "break-word" }}>{v}</Typography>
    </Box>
  );
}
