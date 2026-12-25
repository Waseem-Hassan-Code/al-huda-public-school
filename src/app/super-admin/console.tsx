"use client";

// Super admin portal: schools allowed to use the system, their subscription
// payments and locks. Its own sign-in and page, apart from the school portal.

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  TextField,
  Badge,
  Tab,
  Tabs,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { useRouter } from "next/navigation";
import { Autorenew as NewCodeIcon, DeleteForever as DeleteIcon, Add as AddIcon, AdminPanelSettings as SuperIcon, ContentCopy as CopyIcon, Logout as LogoutIcon, Search as SearchIcon } from "@mui/icons-material";
import { toast } from "sonner";
import { ActivityTab, DatabasesTab, DevicesDialog, OverviewStrip, PauseDialog, SignupsTab, useOverview } from "./platform";

type Phase = "pending" | "rejected" | "active" | "due" | "grace" | "readonly" | "unregistered";
interface School {
  id: string;
  status: "PENDING" | "ACTIVE" | "REJECTED" | "SUSPENDED";
  schoolName: string;
  city?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  students?: number;
  requestedAt?: string;
  paidUntil?: string | null;
  graceUntil?: string | null;
  daysLeft?: number | null;
  monthlyFee?: number;
  graceDays?: number;
  notes?: string;
  rejectReason?: string;
  lastPaymentAt?: string;
  lastPaymentAmount?: number;
  totalPaid?: number;
  lastSeenAt?: string;
  schoolCode?: string;
  adminUsername?: string;
  /** Only right after Add school: the first admin's password, shown once */
  adminPassword?: string;
  /** Paused from this portal: everyone of the school is signed out */
  paused?: boolean;
  pausedReason?: string;
  phase: Phase;
}
interface Payment {
  id: string;
  amount: number;
  months: number;
  method: string;
  reference?: string;
  paidOn: string;
  paidUntilBefore: string | null;
  paidUntilAfter: string;
  recordedBy: string;
}

const PHASE: Record<Phase, { label: string; color: string; bg: string }> = {
  pending: { label: "New request", color: "#1d4ed8", bg: "#dbeafe" },
  active: { label: "Paid", color: "#047857", bg: "#d1fae5" },
  due: { label: "Due soon", color: "#0369a1", bg: "#e0f2fe" },
  grace: { label: "Overdue", color: "#b45309", bg: "#fef3c7" },
  readonly: { label: "Locked", color: "#b91c1c", bg: "#fee2e2" },
  rejected: { label: "Rejected", color: "#475569", bg: "#e2e8f0" },
  unregistered: { label: "Unknown", color: "#475569", bg: "#e2e8f0" },
};
const METHODS = ["Bank transfer", "JazzCash", "EasyPaisa", "Cash", "Cheque", "Other"];
const card = { p: 2.5, borderRadius: "18px", border: "1px solid rgba(13,42,92,0.08)", boxShadow: "0 8px 30px rgba(13,42,92,0.05)" };
const rs = (n?: number) => `Rs ${Math.round(n ?? 0).toLocaleString("en-PK")}`;
const fmt = (d?: string | null) => (d ? new Date(d.length === 10 ? `${d}T00:00:00` : d).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" }) : "-");

type DialogState =
  | { kind: "delete"; s: School }
  | { kind: "create"; s: School }
  | { kind: "key"; s: School }
  | { kind: "approve"; s: School }
  | { kind: "reject"; s: School }
  | { kind: "payment"; s: School }
  | { kind: "edit"; s: School }
  | { kind: "lock"; s: School }
  | { kind: "history"; s: School }
  | null;

export default function SuperAdminConsole({ email }: { email: string }) {
  const router = useRouter();
  const [data, setData] = useState<{ schools: School[]; contact: string; today: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "requests" | "unpaid" | "locked">("all");
  const [q, setQ] = useState("");
  const [dlg, setDlg] = useState<DialogState>(null);
  const [contact, setContact] = useState("");
  const [tab, setTab] = useState<"schools" | "signups" | "databases" | "activity">("schools");
  const [devicesOf, setDevicesOf] = useState<School | null>(null);
  const [pauseOf, setPauseOf] = useState<School | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/super-admin", { cache: "no-store" });
    const d = await res.json();
    if (res.status === 401) return router.replace("/super-admin/login");
    if (!res.ok) return setError(d.error || "Could not load");
    setError(null);
    setData(d);
    setContact(d.contact ?? "");
  }, [router]);
  useEffect(() => {
    load();
  }, [load]);

  const signOut = async () => {
    await fetch("/api/super-admin/auth", { method: "DELETE" });
    router.replace("/super-admin/login");
  };

  const act = useCallback(async (body: object, ok?: string) => {
    const res = await fetch("/api/super-admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await res.json().catch(() => ({}));
    if (res.status === 401) {
      router.replace("/super-admin/login");
      return null;
    }
    if (!res.ok) {
      toast.error(d.error || "Could not save");
      return null;
    }
    if (d.warning) toast.warning(String(d.warning), { duration: 10000 });
    else if (ok) toast.success(ok);
    if (ok) load();
    return d;
  }, [load, router]);
  const { overview, reload: reloadOverview } = useOverview(act);

  const schools = data?.schools ?? [];
  const counts = useMemo(
    () => ({
      requests: schools.filter((s) => s.phase === "pending").length,
      paid: schools.filter((s) => s.phase === "active" || s.phase === "due").length,
      unpaid: schools.filter((s) => s.phase === "grace" || s.phase === "due").length,
      locked: schools.filter((s) => s.phase === "readonly").length,
      monthly: schools.filter((s) => s.status === "ACTIVE" || s.status === "SUSPENDED").reduce((t, s) => t + (s.monthlyFee ?? 0), 0),
    }),
    [schools]
  );
  const shown = schools.filter((s) => {
    if (filter === "requests" && s.phase !== "pending") return false;
    if (filter === "unpaid" && s.phase !== "grace" && s.phase !== "due") return false;
    if (filter === "locked" && s.phase !== "readonly") return false;
    const t = q.trim().toLowerCase();
    return !t || `${s.schoolName} ${s.city} ${s.contactName} ${s.phone}`.toLowerCase().includes(t);
  });

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#f5f7fa" }}>
      <Box
        component="header"
        sx={{ position: "sticky", top: 0, zIndex: 10, display: "flex", alignItems: "center", gap: 1.5, px: { xs: 2, md: 3 }, height: 64, bgcolor: "#0b1f47", color: "#fff", boxShadow: "0 4px 20px rgba(11,31,71,0.25)" }}
      >
        <Avatar sx={{ width: 36, height: 36, bgcolor: "rgba(255,255,255,0.12)" }}>
          <SuperIcon fontSize="small" />
        </Avatar>
        <Typography sx={{ fontWeight: 800, letterSpacing: "0.3px", flex: 1 }}>Campusly Super Admin</Typography>
        <Typography variant="body2" sx={{ opacity: 0.75, display: { xs: "none", sm: "block" } }}>{email}</Typography>
        <Button color="inherit" size="small" startIcon={<LogoutIcon />} onClick={signOut}>Sign out</Button>
      </Box>
      <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1500, mx: "auto" }}>
        <Paper elevation={0} sx={{ p: { xs: 2.5, md: 3 }, mb: 3, borderRadius: "22px", color: "white", background: "linear-gradient(120deg, #0d2a5c 0%, #1a4a9c 55%, #2f6fd1 100%)" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
            <Avatar sx={{ width: 52, height: 52, bgcolor: "rgba(255,255,255,0.15)" }}>
              <SuperIcon />
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 220 }}>
              <Typography sx={{ fontSize: "1.6rem", fontWeight: 800 }}>Super Admin</Typography>
              <Typography sx={{ opacity: 0.85, fontSize: 14 }}>Give schools access, record their subscription payments, lock schools that have not paid.</Typography>
            </Box>
            {[
              ["NEW REQUESTS", String(counts.requests + (overview?.pendingSignups ?? 0))],
              ["PAID", String(counts.paid)],
              ["DUE / OVERDUE", String(counts.unpaid)],
              ["LOCKED", String(counts.locked)],
              ["MONTHLY FEES", rs(counts.monthly)],
            ].map(([l, v]) => (
              <Box key={l} sx={{ px: 1.75, py: 1, borderRadius: "14px", bgcolor: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.2)", minWidth: 96 }}>
                <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.8px", opacity: 0.8 }}>{l}</Typography>
                <Typography sx={{ fontSize: 20, fontWeight: 800 }}>{v}</Typography>
              </Box>
            ))}
          </Box>
        </Paper>

        <OverviewStrip o={overview} />
        <Box sx={{ borderBottom: 1, borderColor: "divider", mb: 2.5 }}>
          <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable">
            <Tab value="schools" label="Schools" />
            <Tab
              value="signups"
              label={
                <Badge color="error" badgeContent={overview?.pendingSignups ?? 0} sx={{ pr: overview?.pendingSignups ? 1.5 : 0 }}>
                  Sign-up requests
                </Badge>
              }
            />
            <Tab value="databases" label="Databases" />
            <Tab value="activity" label="Activity" />
          </Tabs>
        </Box>
        {tab === "signups" && <SignupsTab act={act} suggestCode={(n) => `${suggestCode(n)}_${randomTail()}`} today={data?.today ?? new Date().toISOString().slice(0, 10)} onChanged={() => { load(); void reloadOverview(); }} />}
        {tab === "databases" && <DatabasesTab act={act} />}
        {tab === "activity" && <ActivityTab act={act} />}

        {tab === "schools" && error && <Alert severity="error" sx={{ mb: 2, borderRadius: "14px" }}>{error}</Alert>}
        {tab === "schools" && !data && !error && (
          <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
            <CircularProgress />
          </Box>
        )}

        {tab === "schools" && data && (
          <>
            <Box sx={{ display: "flex", gap: 1.5, mb: 2, flexWrap: "wrap", alignItems: "center" }}>
              <ToggleButtonGroup size="small" exclusive value={filter} onChange={(_, v) => v && setFilter(v)}>
                <ToggleButton value="all">All ({schools.length})</ToggleButton>
                <ToggleButton value="requests">Requests ({counts.requests})</ToggleButton>
                <ToggleButton value="unpaid">Due / overdue ({counts.unpaid})</ToggleButton>
                <ToggleButton value="locked">Locked ({counts.locked})</ToggleButton>
              </ToggleButtonGroup>
              <TextField
                size="small"
                placeholder="Search school, city, phone"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                InputProps={{ startAdornment: <SearchIcon sx={{ mr: 1, color: "text.secondary" }} /> }}
                sx={{ flex: "1 1 220px", maxWidth: 360 }}
              />
              <Box sx={{ flex: 1 }} />
              <Button variant="contained" startIcon={<AddIcon />} onClick={() => setDlg({ kind: "create", s: { id: "", status: "ACTIVE", schoolName: "", phase: "active" } })} sx={{ borderRadius: "10px", fontWeight: 700 }}>
                Add school
              </Button>
            </Box>

            {shown.length === 0 && (
              <Paper elevation={0} sx={{ ...card, textAlign: "center", color: "text.secondary" }}>
                {schools.length ? "No school matches." : "No schools yet. Add one with Add school, or wait for a request from a school's web app."}
              </Paper>
            )}

            <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr", xl: "1fr 1fr 1fr" } }}>
              {shown.map((s) => {
                const ph = PHASE[s.phase] ?? PHASE.unregistered;
                return (
                  <Paper key={s.id} elevation={0} sx={{ ...card, display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
                    <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 800, color: "#0d2a5c", overflowWrap: "anywhere" }}>{s.schoolName}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {[s.city, s.students ? `${s.students} students` : null].filter(Boolean).join(" · ")}
                        </Typography>
                      </Box>
                      {s.paused && <Chip size="small" label="Paused" sx={{ fontWeight: 800, bgcolor: "#fde68a", color: "#78350f" }} />}
                      <Chip size="small" label={ph.label} sx={{ fontWeight: 800, bgcolor: ph.bg, color: ph.color }} />
                    </Box>
                    {s.schoolCode && (
                      <Typography variant="caption" sx={{ fontFamily: "monospace", color: "text.secondary" }}>
                        {s.schoolCode}
                        {s.paused && s.pausedReason ? ` · paused: ${s.pausedReason}` : ""}
                      </Typography>
                    )}
                    <Typography variant="body2">
                      {s.contactName} · {s.phone}
                      {s.email ? ` · ${s.email}` : ""}
                    </Typography>
                    {s.status === "PENDING" ? (
                      <Typography variant="body2" color="text.secondary">Asked on {fmt(s.requestedAt)}</Typography>
                    ) : s.status === "REJECTED" ? (
                      <Typography variant="body2" color="text.secondary">{s.rejectReason || "Rejected"}</Typography>
                    ) : (
                      <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0.5, fontSize: 13 }}>
                        <Typography variant="body2">Paid until: <b>{fmt(s.paidUntil)}</b></Typography>
                        <Typography variant="body2">Fee: <b>{rs(s.monthlyFee)}</b>/month</Typography>
                        <Typography variant="body2">Last payment: {s.lastPaymentAt ? `${rs(s.lastPaymentAmount)} on ${fmt(s.lastPaymentAt)}` : "-"}</Typography>
                        <Typography variant="body2">Total paid: {rs(s.totalPaid)}</Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ gridColumn: "1 / -1" }}>
                          {s.status === "SUSPENDED" ? "Locked by you. " : s.phase === "grace" ? `Read-only after ${fmt(s.graceUntil)}. ` : ""}
                          Last used {fmt(s.lastSeenAt)}
                        </Typography>
                      </Box>
                    )}
                    {s.notes && <Typography variant="caption" color="text.secondary">{s.notes}</Typography>}
                    <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: "auto", pt: 1 }}>
                      {s.status === "PENDING" || s.status === "REJECTED" ? (
                        <>
                          <Button size="small" variant="contained" onClick={() => setDlg({ kind: "approve", s })}>Approve</Button>
                          {s.status === "PENDING" && <Button size="small" color="error" onClick={() => setDlg({ kind: "reject", s })}>Reject</Button>}
                          <Button size="small" color="error" startIcon={<DeleteIcon />} onClick={() => setDlg({ kind: "delete", s })}>Delete</Button>
                        </>
                      ) : (
                        <>
                          <Button size="small" variant="contained" onClick={() => setDlg({ kind: "payment", s })}>Record payment</Button>
                          <Button size="small" onClick={() => setDlg({ kind: "history", s })}>Payments</Button>
                          <Button size="small" onClick={() => setDlg({ kind: "edit", s })}>Edit</Button>
                          <Button size="small" onClick={() => setDlg({ kind: "key", s })}>Access key</Button>
                          {s.schoolCode && <Button size="small" onClick={() => setDevicesOf(s)}>Devices</Button>}
                          {s.schoolCode && (
                            <Button size="small" color={s.paused ? "success" : "warning"} onClick={() => setPauseOf(s)}>
                              {s.paused ? "Restore" : "Pause"}
                            </Button>
                          )}
                          <Button size="small" color="error" startIcon={<DeleteIcon />} onClick={() => setDlg({ kind: "delete", s })}>Delete</Button>
                          {s.status === "SUSPENDED" ? (
                            <Button size="small" color="success" onClick={() => act({ action: "unsuspend", id: s.id }, "Unlocked")}>Unlock</Button>
                          ) : (
                            <Button size="small" color="error" onClick={() => setDlg({ kind: "lock", s })}>Lock</Button>
                          )}
                        </>
                      )}
                    </Box>
                  </Paper>
                );
              })}
            </Box>

            <Paper elevation={0} sx={{ ...card, mt: 3 }}>
              <Typography sx={{ fontWeight: 800, color: "#0d2a5c", mb: 1 }}>Shown to schools</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                Your contact details and how to pay. Schools see this on the waiting, overdue and locked screens.
              </Typography>
              <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}>
                <TextField
                  size="small"
                  multiline
                  minRows={2}
                  placeholder="Call or WhatsApp 03xx xxxxxxx. Bank: ..."
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  sx={{ flex: "1 1 320px" }}
                />
                <Button variant="contained" onClick={() => act({ action: "contact", contact }, "Saved")} sx={{ alignSelf: "flex-start" }}>
                  Save
                </Button>
              </Box>
            </Paper>
          </>
        )}
      </Box>
      {devicesOf?.schoolCode && <DevicesDialog code={devicesOf.schoolCode} name={devicesOf.schoolName} act={act} onClose={() => setDevicesOf(null)} />}
      {pauseOf && (
        <PauseDialog
          id={pauseOf.id}
          name={pauseOf.schoolName}
          paused={!!pauseOf.paused}
          act={act}
          onClose={() => {
            setPauseOf(null);
            load();
            void reloadOverview();
          }}
        />
      )}
      <Dialogs dlg={dlg} setDlg={setDlg} close={() => setDlg(null)} act={act} today={data?.today ?? new Date().toISOString().slice(0, 10)} />
    </Box>
  );
}

/** 6 random letters and digits (at least one of each), no look-alikes such as O/0 or I/1 */
function randomTail() {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const digits = "23456789";
  const all = letters + digits;
  for (;;) {
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    const t = Array.from(bytes, (b) => all[b % all.length]).join("");
    if (/[A-Z]/.test(t) && /\d/.test(t)) return t;
  }
}

function suggestCode(name: string) {
  const words = name.toUpperCase().replace(/[^A-Z0-9 ]/g, " ").split(/\s+/).filter((w) => w && !["THE", "AND", "OF"].includes(w));
  const initials = words.map((w) => w[0]).join("");
  const code = (initials.length >= 2 ? initials : (words[0] ?? "")).replace(/^[^A-Z]+/, "").slice(0, 6);
  return code.length >= 2 ? code : `S${code}`.padEnd(2, "C");
}

function addMonths(date: string, months: number) {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(d, last));
  return t.toISOString().slice(0, 10);
}

function Dialogs({
  dlg,
  setDlg,
  close,
  act,
  today,
}: {
  dlg: DialogState;
  setDlg: (d: DialogState) => void;
  close: () => void;
  act: (body: object, ok?: string) => Promise<Record<string, unknown> | null>;
  today: string;
}) {
  const [f, setF] = useState<Record<string, string>>({});
  const [history, setHistory] = useState<Payment[] | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!dlg) return;
    const s = dlg.s;
    setHistory(null);
    if (dlg.kind === "create") setF({ schoolCode: "", codeTail: randomTail(), schoolName: "", city: "", contactName: "", phone: "", email: "", students: "", monthlyFee: "", paidUntil: addMonths(today, 1), graceDays: "7" });
    else if (dlg.kind === "approve") setF({ monthlyFee: String(s.monthlyFee ?? ""), paidUntil: addMonths(today, 1), graceDays: "7" });
    else if (dlg.kind === "payment") setF({ months: "1", amount: String(s.monthlyFee ?? ""), method: "Bank transfer", reference: "", paidOn: today });
    else if (dlg.kind === "edit") setF({ monthlyFee: String(s.monthlyFee ?? ""), graceDays: String(s.graceDays ?? 7), paidUntil: s.paidUntil ?? "", notes: s.notes ?? "", phone: s.phone ?? "" });
    else if (dlg.kind === "delete") setF({ confirm: "" });
    else if (dlg.kind !== "key") setF({ reason: "" });
    if (dlg.kind === "history") {
      void act({ action: "payments", id: s.id }).then((d) => setHistory(((d?.payments as Payment[]) ?? []) as Payment[]));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dlg]);

  if (!dlg) return null;
  const s = dlg.s;
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = { ...f, [k]: e.target.value };
    // Months change: suggest the amount from the monthly fee
    if (dlg.kind === "payment" && k === "months" && s.monthlyFee) next.amount = String(s.monthlyFee * (Number(e.target.value) || 0));
    // School code: initials from the name (Iqra Model School -> IMS) and a random part
    if (dlg.kind === "create" && k === "schoolName") next.schoolCode = `${suggestCode(e.target.value)}_${f.codeTail}`;
    setF(next);
  };
  const submit = async (body: object, ok: string) => {
    setBusy(true);
    const d = await act({ id: s.id, ...body }, ok);
    setBusy(false);
    if (d) close();
  };
  const from = s.paidUntil && s.paidUntil >= today ? s.paidUntil : today;

  const copyKey = async () => {
    try {
      await navigator.clipboard.writeText(s.id);
      toast.success("Access key copied");
    } catch {
      toast.error("Select the key and copy it");
    }
  };
  const create = async () => {
    setBusy(true);
    const d = await act({ action: "create", ...f }, "School added");
    setBusy(false);
    if (d?.id) {
      setDlg({
        kind: "key",
        s: { id: String(d.id), status: "ACTIVE", schoolName: f.schoolName, schoolCode: String(d.schoolCode ?? ""), adminUsername: String(d.adminUsername ?? ""), adminPassword: String(d.adminPassword ?? ""), phase: "active" },
      });
    }
  };

  const title: Record<string, string> = {
    create: "Add a school",
    delete: `Delete ${s.schoolName}`,
    key: `Access key for ${s.schoolName}`,
    approve: `Approve ${s.schoolName}`,
    reject: `Reject ${s.schoolName}`,
    payment: `Payment from ${s.schoolName}`,
    edit: `Edit ${s.schoolName}`,
    lock: `Lock ${s.schoolName}`,
    history: `Payments from ${s.schoolName}`,
  };

  return (
    <Dialog open onClose={close} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 800 }}>{title[dlg.kind]}</DialogTitle>
      <DialogContent sx={{ display: "grid", gap: 1.75, pt: "8px !important" }}>
        {dlg.kind === "delete" && (
          <>
            <Alert severity="error" sx={{ borderRadius: "12px" }}>
              This deletes the school for good and cannot be undone:
              {s.schoolCode ? " its online database with all students, fees, results and staff, its mobile app accounts' access, posts and messages, its linked computers," : ""} its
              subscription and every payment recorded here. Computers that already have the school keep their local copy but can no longer sync.
            </Alert>
            <TextField
              label={s.schoolCode ? `Type the school code ${s.schoolCode} to confirm` : `Type the school name "${s.schoolName}" to confirm`}
              value={f.confirm ?? ""}
              onChange={set("confirm")}
              autoComplete="off"
              autoFocus
            />
          </>
        )}
        {dlg.kind === "create" && (
          <>
            <Box sx={{ display: "grid", gridTemplateColumns: "1fr 140px", gap: 1.5 }}>
              <TextField label="School name" required value={f.schoolName ?? ""} onChange={set("schoolName")} />
              <TextField
                label="School code"
                value={f.schoolCode ?? ""}
                InputProps={{
                  readOnly: true,
                  sx: { fontFamily: "monospace", fontWeight: 700 },
                  endAdornment: (
                    <IconButton
                      size="small"
                      title="New random part"
                      onClick={() => {
                        const tail = randomTail();
                        setF({ ...f, codeTail: tail, schoolCode: f.schoolName ? `${suggestCode(f.schoolName)}_${tail}` : "" });
                      }}
                    >
                      <NewCodeIcon fontSize="small" />
                    </IconButton>
                  ),
                }}
                helperText="Made from the name"
              />
            </Box>
            <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5 }}>
              <TextField label="City" required value={f.city ?? ""} onChange={set("city")} />
              <TextField label="Students (about)" type="number" value={f.students ?? ""} onChange={set("students")} />
              <TextField label="Contact person" required value={f.contactName ?? ""} onChange={set("contactName")} />
              <TextField label="Phone" required value={f.phone ?? ""} onChange={set("phone")} />
            </Box>
            <TextField label="Email" type="email" value={f.email ?? ""} onChange={set("email")} />
            <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 1.5 }}>
              <TextField label="Monthly fee (Rs)" type="number" value={f.monthlyFee ?? ""} onChange={set("monthlyFee")} />
              <TextField label="Free / paid until" type="date" value={f.paidUntil ?? ""} onChange={set("paidUntil")} InputLabelProps={{ shrink: true }} />
              <TextField label="Grace days" type="number" value={f.graceDays ?? ""} onChange={set("graceDays")} />
            </Box>
            <Alert severity="info" sx={{ borderRadius: "12px" }}>
              This creates the school&apos;s online database with a first admin login, and gives you an access key. The school installs Campusly Desktop, enters the key once, and signs in with that admin login.
            </Alert>
          </>
        )}
        {dlg.kind === "key" && (
          <>
            <Typography color="text.secondary">
              Send these to the school. On the first start of Campusly Desktop they paste the access key; every computer of the school uses the same key. Then they sign in with the admin login.
            </Typography>
            <Box sx={{ display: "flex", gap: 1, alignItems: "center", p: 1.5, borderRadius: "12px", bgcolor: "#f1f5fb", border: "1px dashed rgba(13,42,92,0.25)" }}>
              <Typography sx={{ fontFamily: "monospace", fontSize: 15, fontWeight: 700, flex: 1, wordBreak: "break-all", userSelect: "all" }}>{s.id}</Typography>
              <Button size="small" startIcon={<CopyIcon />} onClick={copyKey}>Copy</Button>
            </Box>
            {(s.schoolCode || s.adminUsername) && (
              <Box sx={{ display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 2, rowGap: 0.75, p: 1.5, borderRadius: "12px", bgcolor: "#f8fafc" }}>
                {s.schoolCode && (<><Typography variant="body2" color="text.secondary">School code</Typography><Typography variant="body2" sx={{ fontWeight: 700 }}>{s.schoolCode}</Typography></>)}
                {s.adminUsername && (<><Typography variant="body2" color="text.secondary">Admin username</Typography><Typography variant="body2" sx={{ fontWeight: 700, fontFamily: "monospace" }}>{s.adminUsername}</Typography></>)}
                {s.adminPassword && (<><Typography variant="body2" color="text.secondary">Admin password</Typography><Typography variant="body2" sx={{ fontWeight: 700, fontFamily: "monospace", userSelect: "all" }}>{s.adminPassword}</Typography></>)}
              </Box>
            )}
            {s.schoolCode && !s.adminPassword && (
              <Button
                variant="outlined"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  const d = await act({ action: "starter", id: s.id });
                  setBusy(false);
                  if (d) toast.success(Number(d.classes) ? `Added ${d.classes} classes with their subjects` : "This school already has classes, nothing was added");
                }}
                sx={{ justifySelf: "start", borderRadius: "10px" }}
              >
                Add starter classes and subjects
              </Button>
            )}
            {s.schoolCode && !s.adminPassword && (
              <Button
                variant="outlined"
                color="warning"
                disabled={busy}
                onClick={async () => {
                  if (!window.confirm(`Make a new password for ${s.schoolName}'s admin account? The old password stops working.`)) return;
                  setBusy(true);
                  const d = await act({ action: "reset-password", id: s.id }, "New password made");
                  setBusy(false);
                  if (d?.adminPassword) setDlg({ kind: "key", s: { ...s, adminUsername: String(d.adminUsername), adminPassword: String(d.adminPassword) } });
                }}
                sx={{ justifySelf: "start", borderRadius: "10px" }}
              >
                Reset admin password
              </Button>
            )}
            {s.adminPassword && (
              <Alert severity="warning" sx={{ borderRadius: "12px" }}>
                Note the password now: it is not shown again. The school should change it after signing in (Profile).
              </Alert>
            )}
          </>
        )}
        {dlg.kind === "approve" && (
          <>
            <TextField label="Monthly fee (Rs)" type="number" value={f.monthlyFee ?? ""} onChange={set("monthlyFee")} />
            <TextField label="Free / paid until" type="date" value={f.paidUntil ?? ""} onChange={set("paidUntil")} InputLabelProps={{ shrink: true }} helperText="The school works normally until this day (a trial, or what they paid already)." />
            <TextField label="Grace days before read-only" type="number" value={f.graceDays ?? ""} onChange={set("graceDays")} />
          </>
        )}
        {(dlg.kind === "reject" || dlg.kind === "lock") && (
          <TextField
            label={dlg.kind === "reject" ? "Reason (the school sees it)" : "Reason (only you see it)"}
            value={f.reason ?? ""}
            onChange={set("reason")}
            multiline
            minRows={2}
            helperText={dlg.kind === "lock" ? "The school becomes read-only right away, whatever it has paid, until you unlock it." : undefined}
          />
        )}
        {dlg.kind === "payment" && (
          <>
            <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5 }}>
              <TextField label="Months paid for" type="number" value={f.months ?? ""} onChange={set("months")} inputProps={{ min: 1, max: 36 }} />
              <TextField label="Amount (Rs)" type="number" value={f.amount ?? ""} onChange={set("amount")} />
              <TextField select label="Paid by" value={f.method ?? ""} onChange={set("method")}>
                {METHODS.map((m) => (
                  <MenuItem key={m} value={m}>{m}</MenuItem>
                ))}
              </TextField>
              <TextField label="Paid on" type="date" value={f.paidOn ?? ""} onChange={set("paidOn")} InputLabelProps={{ shrink: true }} />
            </Box>
            <TextField label="Reference (transaction ID, cheque no.)" value={f.reference ?? ""} onChange={set("reference")} />
            <Alert severity="info" sx={{ borderRadius: "12px" }}>
              Paid until moves from {fmt(s.paidUntil)} to <b>{fmt(addMonths(from, Number(f.months) || 0))}</b>.
              {s.phase === "readonly" && !(s.status === "SUSPENDED") ? " The school unlocks by itself within a few hours (or when they press Check again)." : ""}
            </Alert>
          </>
        )}
        {dlg.kind === "edit" && (
          <>
            <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5 }}>
              <TextField label="Monthly fee (Rs)" type="number" value={f.monthlyFee ?? ""} onChange={set("monthlyFee")} />
              <TextField label="Grace days" type="number" value={f.graceDays ?? ""} onChange={set("graceDays")} />
              <TextField label="Paid until" type="date" value={f.paidUntil ?? ""} onChange={set("paidUntil")} InputLabelProps={{ shrink: true }} helperText="Change only to correct a mistake" />
              <TextField label="Phone" value={f.phone ?? ""} onChange={set("phone")} />
            </Box>
            <TextField label="Notes (only you see them)" value={f.notes ?? ""} onChange={set("notes")} multiline minRows={2} />
          </>
        )}
        {dlg.kind === "history" &&
          (history === null ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
              <CircularProgress />
            </Box>
          ) : history.length === 0 ? (
            <Typography color="text.secondary">No payments recorded yet.</Typography>
          ) : (
            history.map((p) => (
              <Box key={p.id} sx={{ display: "flex", gap: 1.5, py: 1, borderBottom: "1px solid rgba(13,42,92,0.06)" }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 700 }}>
                    {rs(p.amount)} · {p.months} month{p.months === 1 ? "" : "s"}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {p.method}
                    {p.reference ? ` · ${p.reference}` : ""} · paid {fmt(p.paidOn)} · by {p.recordedBy}
                  </Typography>
                </Box>
                <Typography variant="body2" sx={{ whiteSpace: "nowrap" }}>until {fmt(p.paidUntilAfter)}</Typography>
              </Box>
            ))
          ))}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={close}>{dlg.kind === "history" || dlg.kind === "key" ? "Close" : "Cancel"}</Button>
        {dlg.kind === "create" && (
          <Button variant="contained" disabled={busy} onClick={create}>Add school</Button>
        )}
        {dlg.kind === "delete" && (
          <Button
            variant="contained"
            color="error"
            disabled={busy || (f.confirm ?? "").trim().toUpperCase() !== (s.schoolCode ?? s.schoolName).trim().toUpperCase()}
            onClick={() => submit({ action: "delete", confirm: f.confirm }, "School deleted")}
          >
            Delete for good
          </Button>
        )}
        {dlg.kind === "approve" && (
          <Button variant="contained" disabled={busy} onClick={() => submit({ action: "approve", ...f }, "School approved")}>Approve</Button>
        )}
        {dlg.kind === "reject" && (
          <Button variant="contained" color="error" disabled={busy} onClick={() => submit({ action: "reject", reason: f.reason }, "Rejected")}>Reject</Button>
        )}
        {dlg.kind === "lock" && (
          <Button variant="contained" color="error" disabled={busy} onClick={() => submit({ action: "suspend", reason: f.reason }, "Locked")}>Lock now</Button>
        )}
        {dlg.kind === "payment" && (
          <Button variant="contained" disabled={busy} onClick={() => submit({ action: "payment", ...f }, "Payment recorded")}>Save payment</Button>
        )}
        {dlg.kind === "edit" && (
          <Button variant="contained" disabled={busy} onClick={() => submit({ action: "update", ...f, paidUntil: f.paidUntil || undefined }, "Saved")}>Save</Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
