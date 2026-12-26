"use client";

// Super admin portal, platform tabs: sign-up requests from the website and the
// desktop app, every database on the server, each school's computers and phones,
// pausing a school (everyone signed out) and the activity log.

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  LinearProgress,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Computer as ComputerIcon,
  ContentCopy as CopyIcon,
  PauseCircle as PauseIcon,
  PhoneIphone as PhoneIcon,
  PlayCircle as RestoreIcon,
  Refresh as RefreshIcon,
  Storage as DbIcon,
  WhatsApp as WhatsAppIcon,
  LinkOff as UnlinkIcon,
} from "@mui/icons-material";
import { toast } from "sonner";

export type Act = (body: object, ok?: string) => Promise<Record<string, unknown> | null>;

const card = { p: 2.5, borderRadius: "18px", border: "1px solid rgba(13,42,92,0.08)", boxShadow: "0 8px 30px rgba(13,42,92,0.05)" };
const when = (d?: string | null) =>
  d ? new Date(d).toLocaleString("en-PK", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "-";
const ago = (d?: string | null) => {
  if (!d) return "never";
  const m = Math.round((Date.now() - new Date(d).getTime()) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 48 * 60) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} days ago`;
};
/** +923001234567 -> 0300-1234567 */
const local = (e164: string) => e164.replace(/^\+92(3\d{2})(\d{7})$/, "0$1-$2");
const wa = (e164: string, text: string) => `https://wa.me/${e164.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;

// ---------------------------------------------------------------------------
// Numbers at a glance (from the Campusly server)
// ---------------------------------------------------------------------------

export interface Overview {
  schools: { total: number; active: number; pilot: number; paused: number; closed: number };
  appUsers: number;
  signedInPhones: number;
  activeLastWeek: number;
  members: Record<string, number>;
  computers: number;
  computersOnline: number;
  pendingSignups: number;
}

export function useOverview(act: Act) {
  const [o, setO] = useState<Overview | null>(null);
  const load = useCallback(async () => {
    const d = await act({ action: "overview" });
    if (d?.overview) setO(d.overview as Overview);
  }, [act]);
  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 60_000);
    return () => clearInterval(t);
  }, [load]);
  return { overview: o, reload: load };
}

export function OverviewStrip({ o }: { o: Overview | null }) {
  if (!o) return null;
  const items: [string, string, string?][] = [
    ["SCHOOLS ON CAMPUSLY", String(o.schools.total), `${o.schools.active + o.schools.pilot} running, ${o.schools.paused} paused`],
    ["APP USERS", o.appUsers.toLocaleString("en-PK"), `${o.activeLastWeek.toLocaleString("en-PK")} signed in this week`],
    ["PHONES SIGNED IN", o.signedInPhones.toLocaleString("en-PK")],
    ["COMPUTERS ONLINE", `${o.computersOnline} / ${o.computers}`, "desktop apps seen in the last 10 minutes"],
    ["STUDENTS · PARENTS · TEACHERS", `${o.members.STUDENT ?? 0} · ${o.members.PARENT ?? 0} · ${o.members.TEACHER ?? 0}`],
  ];
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(5, 1fr)" }, gap: 1.5, mb: 3 }}>
      {items.map(([l, v, hint]) => (
        <Paper key={l} elevation={0} sx={{ ...card, p: 2 }}>
          <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.6px", color: "text.secondary" }}>{l}</Typography>
          <Typography sx={{ fontSize: 22, fontWeight: 800, color: "#0d2a5c" }}>{v}</Typography>
          {hint && (
            <Typography variant="caption" color="text.secondary">
              {hint}
            </Typography>
          )}
        </Paper>
      ))}
    </Box>
  );
}

// ---------------------------------------------------------------------------
// Sign-up requests
// ---------------------------------------------------------------------------

interface Signup {
  id: string;
  source: "WEBSITE" | "DESKTOP";
  schoolName: string;
  city: string;
  address: string | null;
  contactName: string;
  whatsapp: string;
  phone: string | null;
  email: string | null;
  students: number | null;
  message: string | null;
  deviceName: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectReason: string | null;
  schoolCode: string | null;
  claimed: boolean;
  requests: number;
  createdAt: string;
  decidedAt: string | null;
}

export function SignupsTab({ act, suggestCode, today, onChanged }: { act: Act; suggestCode: (name: string) => string; today: string; onChanged: () => void }) {
  const [status, setStatus] = useState<"PENDING" | "APPROVED" | "REJECTED" | "ALL">("PENDING");
  const [rows, setRows] = useState<Signup[] | null>(null);
  const [approve, setApprove] = useState<Signup | null>(null);
  const [reject, setReject] = useState<Signup | null>(null);
  const [made, setMade] = useState<Record<string, string> | null>(null);
  const [f, setF] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setRows(null);
    const d = await act({ action: "signups", status });
    setRows(((d?.signups as Signup[]) ?? []) as Signup[]);
  }, [act, status]);
  useEffect(() => {
    void load();
  }, [load]);

  const openApprove = (s: Signup) => {
    const inMonth = new Date(`${today}T00:00:00Z`);
    inMonth.setUTCMonth(inMonth.getUTCMonth() + 1);
    setF({ schoolCode: suggestCode(s.schoolName), monthlyFee: "", paidUntil: inMonth.toISOString().slice(0, 10), graceDays: "7" });
    setApprove(s);
  };

  const doApprove = async () => {
    if (!approve) return;
    setBusy(true);
    try {
      const d = await act({ action: "approve-signup", signupId: approve.id, ...f }, "School approved and created");
      if (d) {
        setMade({
          schoolName: String(d.schoolName),
          schoolCode: String(d.schoolCode),
          accessKey: String(d.accessKey),
          adminUsername: String(d.adminUsername),
          adminPassword: String(d.adminPassword),
          whatsapp: String(d.whatsapp),
          contactName: String(d.contactName),
          desktop: approve.source === "DESKTOP" ? "1" : "",
        });
        setApprove(null);
        onChanged();
        void load();
      }
    } finally {
      setBusy(false);
    }
  };

  const doReject = async () => {
    if (!reject) return;
    setBusy(true);
    try {
      const d = await act({ action: "reject-signup", signupId: reject.id, reason }, "Request rejected");
      if (d) {
        setReject(null);
        setReason("");
        void load();
        onChanged();
      }
    } finally {
      setBusy(false);
    }
  };

  const message = made
    ? `Assalam-o-Alaikum ${made.contactName}, ${made.schoolName} is approved on Campusly.\n\n` +
      `School code: ${made.schoolCode}\nAccess key: ${made.accessKey}\nAdmin username: ${made.adminUsername}\nAdmin password: ${made.adminPassword}\n\n` +
      `Install Campusly for Windows, paste the access key on each office computer, then sign in and change the password.`
    : "";

  return (
    <Box>
      <Box sx={{ display: "flex", gap: 1.5, mb: 2, flexWrap: "wrap", alignItems: "center" }}>
        <ToggleButtonGroup size="small" exclusive value={status} onChange={(_, v) => v && setStatus(v)}>
          <ToggleButton value="PENDING">Waiting</ToggleButton>
          <ToggleButton value="APPROVED">Approved</ToggleButton>
          <ToggleButton value="REJECTED">Rejected</ToggleButton>
          <ToggleButton value="ALL">All</ToggleButton>
        </ToggleButtonGroup>
        <Box sx={{ flex: 1 }} />
        <IconButton onClick={() => void load()}>
          <RefreshIcon />
        </IconButton>
      </Box>
      {!rows ? (
        <LinearProgress sx={{ borderRadius: 2 }} />
      ) : rows.length === 0 ? (
        <Paper elevation={0} sx={{ ...card, textAlign: "center", color: "text.secondary" }}>
          No requests here. Schools register on the website or in the desktop app.
        </Paper>
      ) : (
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr", xl: "1fr 1fr 1fr" } }}>
          {rows.map((s) => (
            <Paper key={s.id} elevation={0} sx={{ ...card, display: "flex", flexDirection: "column", gap: 0.75 }}>
              <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 800, color: "#0d2a5c", overflowWrap: "anywhere" }}>{s.schoolName}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {[s.city, s.students ? `about ${s.students} students` : null].filter(Boolean).join(" · ")}
                  </Typography>
                </Box>
                <Chip
                  size="small"
                  label={s.status === "PENDING" ? "Waiting" : s.status === "APPROVED" ? (s.claimed ? "Approved, set up" : "Approved") : "Rejected"}
                  color={s.status === "PENDING" ? "info" : s.status === "APPROVED" ? "success" : "default"}
                  sx={{ fontWeight: 800 }}
                />
              </Box>
              <Typography variant="body2">
                <b>{s.contactName}</b> · {local(s.whatsapp)}
                {s.phone ? ` · ${s.phone}` : ""}
                {s.email ? ` · ${s.email}` : ""}
              </Typography>
              {s.address && (
                <Typography variant="body2" color="text.secondary">
                  {s.address}
                </Typography>
              )}
              {s.message && (
                <Typography variant="body2" sx={{ bgcolor: "#f5f7fb", p: 1, borderRadius: "10px" }}>
                  {s.message}
                </Typography>
              )}
              <Typography variant="caption" color="text.secondary">
                From the {s.source === "DESKTOP" ? `desktop app${s.deviceName ? ` (${s.deviceName})` : ""}` : "website"} · {when(s.createdAt)}
                {s.requests > 1 ? ` · this number asked ${s.requests} times` : ""}
                {s.schoolCode ? ` · school ${s.schoolCode}` : ""}
                {s.rejectReason ? ` · ${s.rejectReason}` : ""}
              </Typography>
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: "auto", pt: 1 }}>
                <Button size="small" startIcon={<WhatsAppIcon />} href={wa(s.whatsapp, `Assalam-o-Alaikum ${s.contactName}, this is Campusly about your request for ${s.schoolName}.`)} target="_blank" sx={{ color: "#128c4a" }}>
                  WhatsApp
                </Button>
                {s.status === "PENDING" && (
                  <>
                    <Button size="small" variant="contained" onClick={() => openApprove(s)}>
                      Approve
                    </Button>
                    <Button size="small" color="error" onClick={() => setReject(s)}>
                      Reject
                    </Button>
                  </>
                )}
              </Box>
            </Paper>
          ))}
        </Box>
      )}

      <Dialog open={!!approve} onClose={() => !busy && setApprove(null)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 800 }}>Approve {approve?.schoolName}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Makes the school&apos;s database with classes and subjects, its first admin and its subscription.
            {approve?.source === "DESKTOP" ? " The computer that asked sets itself up on its own." : " The website shows the details to whoever asked, once."}
          </Typography>
          <TextField fullWidth size="small" label="School code" value={f.schoolCode ?? ""} onChange={(e) => setF({ ...f, schoolCode: e.target.value.toUpperCase() })} helperText="Initials, _ and 4 to 6 letters or digits" sx={{ mb: 2 }} />
          <TextField fullWidth size="small" type="number" label="Monthly fee (Rs)" value={f.monthlyFee ?? ""} onChange={(e) => setF({ ...f, monthlyFee: e.target.value })} sx={{ mb: 2 }} />
          <Box sx={{ display: "flex", gap: 1.5 }}>
            <TextField fullWidth size="small" type="date" label="Paid until" InputLabelProps={{ shrink: true }} value={f.paidUntil ?? ""} onChange={(e) => setF({ ...f, paidUntil: e.target.value })} />
            <TextField fullWidth size="small" type="number" label="Grace days" value={f.graceDays ?? ""} onChange={(e) => setF({ ...f, graceDays: e.target.value })} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setApprove(null)} disabled={busy}>
            Cancel
          </Button>
          <Button variant="contained" onClick={() => void doApprove()} disabled={busy} startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}>
            {busy ? "Creating the school" : "Approve and create"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!reject} onClose={() => !busy && setReject(null)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 800 }}>Reject {reject?.schoolName}</DialogTitle>
        <DialogContent>
          <TextField fullWidth multiline minRows={2} size="small" label="Reason (they see it)" value={reason} onChange={(e) => setReason(e.target.value)} sx={{ mt: 1 }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReject(null)} disabled={busy}>
            Cancel
          </Button>
          <Button variant="contained" color="error" onClick={() => void doReject()} disabled={busy}>
            Reject
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!made} onClose={() => setMade(null)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 800 }}>{made?.schoolName} is on Campusly</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 2, borderRadius: "12px" }}>
            The password is shown once. Send it now.
          </Alert>
          {made &&
            [
              ["School code", made.schoolCode],
              ["Access key", made.accessKey],
              ["Admin username", made.adminUsername],
              ["Admin password", made.adminPassword],
            ].map(([k, v]) => (
              <Box key={k} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.5 }}>
                <Typography variant="body2" color="text.secondary" sx={{ width: 130, flexShrink: 0 }}>
                  {k}
                </Typography>
                <Typography sx={{ fontFamily: "monospace", fontWeight: 700, flex: 1, overflowWrap: "anywhere" }}>{v}</Typography>
                <IconButton size="small" onClick={() => void navigator.clipboard.writeText(v).then(() => toast.success("Copied"))}>
                  <CopyIcon fontSize="small" />
                </IconButton>
              </Box>
            ))}
          {made?.desktop && (
            <Alert severity="success" sx={{ mt: 2, borderRadius: "12px" }}>
              The computer that registered sets itself up within a minute and shows this sign-in once.
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => void navigator.clipboard.writeText(message).then(() => toast.success("Copied"))} startIcon={<CopyIcon />}>
            Copy all
          </Button>
          {made && (
            <Button variant="contained" startIcon={<WhatsAppIcon />} href={wa(made.whatsapp, message)} target="_blank" sx={{ bgcolor: "#128c4a", "&:hover": { bgcolor: "#0e7a40" } }}>
              Send on WhatsApp
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// ---------------------------------------------------------------------------
// Databases
// ---------------------------------------------------------------------------

interface Database {
  name: string;
  sizeMb: number;
  connections: number;
  main: boolean;
  schools: { code: string; name: string; status: string }[];
  orphan: boolean;
  pendingUpdates: number | null;
}

export function DatabasesTab({ act }: { act: Act }) {
  const [rows, setRows] = useState<Database[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setRows(null);
    setError(null);
    const d = await act({ action: "databases" });
    if (!d) return setError("Could not read the databases");
    setRows(d.databases as Database[]);
  }, [act]);
  useEffect(() => {
    void load();
  }, [load]);
  const total = (rows ?? []).reduce((n, r) => n + r.sizeMb, 0);
  return (
    <Box>
      <Box sx={{ display: "flex", alignItems: "center", mb: 2, gap: 1 }}>
        <Typography color="text.secondary" sx={{ flex: 1 }}>
          {rows ? `${rows.length} databases on the server, ${Math.round(total).toLocaleString("en-PK")} MB in all` : " "}
        </Typography>
        <IconButton onClick={() => void load()}>
          <RefreshIcon />
        </IconButton>
      </Box>
      {error && <Alert severity="error">{error}</Alert>}
      {!rows && !error && <LinearProgress sx={{ borderRadius: 2 }} />}
      {rows && (
        <TableContainer component={Paper} elevation={0} sx={{ ...card, p: 0 }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 800 }}>Database</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>School</TableCell>
                <TableCell align="right" sx={{ fontWeight: 800 }}>
                  Size
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: 800 }}>
                  Connections
                </TableCell>
                <TableCell sx={{ fontWeight: 800 }}>Updates</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.name} hover>
                  <TableCell>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <DbIcon fontSize="small" color={r.orphan ? "disabled" : "primary"} />
                      <Typography sx={{ fontFamily: "monospace", fontWeight: 700 }}>{r.name}</Typography>
                      {r.main && <Chip size="small" label="main" />}
                    </Box>
                  </TableCell>
                  <TableCell>
                    {r.orphan ? (
                      <Chip size="small" color="warning" variant="outlined" label="No school uses it" />
                    ) : (
                      r.schools.map((s) => (
                        <Box key={s.code} sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {s.code}
                          </Typography>
                          <Typography variant="body2" color="text.secondary" noWrap>
                            {s.name}
                          </Typography>
                          {s.status === "SUSPENDED" && <Chip size="small" color="warning" label="Paused" />}
                        </Box>
                      ))
                    )}
                  </TableCell>
                  <TableCell align="right">{r.sizeMb.toLocaleString("en-PK")} MB</TableCell>
                  <TableCell align="right">{r.connections}</TableCell>
                  <TableCell>
                    {r.pendingUpdates === null ? "-" : r.pendingUpdates === 0 ? <Chip size="small" color="success" label="Up to date" /> : <Chip size="small" color="warning" label={`${r.pendingUpdates} waiting`} />}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1.5 }}>
        Waiting updates are applied by themselves when the Campusly server starts. A database no school uses is left from a deleted school.
      </Typography>
    </Box>
  );
}

// ---------------------------------------------------------------------------
// Activity
// ---------------------------------------------------------------------------

interface AuditRow {
  id: string;
  at: string;
  school: { code: string; name: string } | null;
  actor: string;
  action: string;
  entity: string;
  details: Record<string, unknown> | null;
}

const ACTION_LABEL: Record<string, string> = {
  SCHOOL_CREATED: "School created",
  SCHOOL_PAUSED: "School paused",
  SCHOOL_RESTORED: "School restored",
  SIGNUP_APPROVED: "Sign-up approved",
  SIGNUP_REJECTED: "Sign-up rejected",
  DESKTOP_LINKED: "Computer linked",
  DESKTOP_UNLINKED: "Computer unlinked",
};

export function ActivityTab({ act }: { act: Act }) {
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  const [q, setQ] = useState("");
  const load = useCallback(async () => {
    setRows(null);
    const d = await act({ action: "audit" });
    setRows(((d?.audit as AuditRow[]) ?? []) as AuditRow[]);
  }, [act]);
  useEffect(() => {
    void load();
  }, [load]);
  const t = q.trim().toLowerCase();
  const shown = (rows ?? []).filter((r) => !t || `${r.action} ${r.school?.code} ${r.school?.name} ${r.actor} ${JSON.stringify(r.details)}`.toLowerCase().includes(t));
  return (
    <Box>
      <Box sx={{ display: "flex", gap: 1, mb: 2 }}>
        <TextField size="small" placeholder="Search activity" value={q} onChange={(e) => setQ(e.target.value)} sx={{ flex: "1 1 260px", maxWidth: 360 }} />
        <Box sx={{ flex: 1, alignSelf: "center", px: 1 }}>
          <Typography variant="caption" color="text.secondary">Kept for 15 days; older entries are deleted automatically.</Typography>
        </Box>
        <IconButton onClick={() => void load()}>
          <RefreshIcon />
        </IconButton>
      </Box>
      {!rows ? (
        <LinearProgress sx={{ borderRadius: 2 }} />
      ) : (
        <TableContainer component={Paper} elevation={0} sx={{ ...card, p: 0, maxHeight: "70vh" }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 800 }}>When</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>School</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>What</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>By</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>Details</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {shown.map((r) => (
                <TableRow key={r.id} hover>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{when(r.at)}</TableCell>
                  <TableCell>{r.school ? `${r.school.code}` : "-"}</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>{ACTION_LABEL[r.action] ?? r.action.replace(/_/g, " ").toLowerCase()}</TableCell>
                  <TableCell>{r.actor === "owner" ? "You" : r.actor.length > 20 ? "App user" : r.actor}</TableCell>
                  <TableCell sx={{ color: "text.secondary", fontSize: 12, maxWidth: 420, overflowWrap: "anywhere" }}>
                    {r.details ? Object.entries(r.details).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`).join(", ") : ""}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}

// ---------------------------------------------------------------------------
// A school's computers and phones; pausing
// ---------------------------------------------------------------------------

interface Devices {
  school: { code: string; name: string; status: string };
  computers: { id: string; kind: string; name: string; linkedBy: string; appVersion: string | null; lastSeenAt: string | null; online: boolean; revokedAt: string | null; createdAt: string }[];
  members: Record<string, number>;
  signedInPhones: number;
}

export function DevicesDialog({ code, name, act, onClose }: { code: string; name: string; act: Act; onClose: () => void }) {
  const [d, setD] = useState<Devices | null>(null);
  const load = useCallback(async () => {
    const r = await act({ action: "devices", code });
    if (r?.devices) setD(r.devices as Devices);
  }, [act, code]);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle sx={{ fontWeight: 800 }}>
        {name} <Typography component="span" color="text.secondary">· {code}</Typography>
      </DialogTitle>
      <DialogContent>
        {!d ? (
          <LinearProgress />
        ) : (
          <>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
              <Chip icon={<PhoneIcon />} label={`${d.signedInPhones} phones signed in`} />
              <Chip label={`${d.members.STUDENT ?? 0} students`} variant="outlined" />
              <Chip label={`${d.members.PARENT ?? 0} parents`} variant="outlined" />
              <Chip label={`${d.members.TEACHER ?? 0} teachers`} variant="outlined" />
              {d.school.status === "SUSPENDED" && <Chip color="warning" label="Paused" />}
            </Box>
            <Typography sx={{ fontWeight: 800, mb: 1 }}>Computers</Typography>
            {d.computers.length === 0 ? (
              <Typography color="text.secondary">No computer is linked yet.</Typography>
            ) : (
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Computer</TableCell>
                    <TableCell>Kind</TableCell>
                    <TableCell>Version</TableCell>
                    <TableCell>Last seen</TableCell>
                    <TableCell />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {d.computers.map((c) => (
                    <TableRow key={c.id} sx={{ opacity: c.revokedAt ? 0.5 : 1 }}>
                      <TableCell>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                          <Box sx={{ width: 9, height: 9, borderRadius: "50%", bgcolor: c.online ? "#16a34a" : "#cbd5e1" }} />
                          <ComputerIcon fontSize="small" color="action" />
                          <Box>
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                              {c.name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              linked {when(c.createdAt)} by {c.linkedBy}
                            </Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell>{c.kind === "WEBAPP" ? "School's own server" : "Desktop app"}</TableCell>
                      <TableCell>{c.appVersion ?? "-"}</TableCell>
                      <TableCell>{c.revokedAt ? `Unlinked ${when(c.revokedAt)}` : ago(c.lastSeenAt)}</TableCell>
                      <TableCell align="right">
                        {!c.revokedAt && (
                          <Tooltip title="Unlink this computer (it must be set up again with the access key)">
                            <IconButton
                              size="small"
                              color="error"
                              onClick={async () => {
                                if (!window.confirm(`Unlink ${c.name}?`)) return;
                                await act({ action: "revoke-device", code, deviceId: c.id }, "Computer unlinked");
                                void load();
                              }}
                            >
                              <UnlinkIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

export function PauseDialog({ id, name, paused, act, onClose }: { id: string; name: string; paused: boolean; act: Act; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      const d = await act(paused ? { action: "restore", id } : { action: "pause", id, reason }, paused ? "Restored: the school can sign in again" : "Paused: everyone is being signed out");
      if (d) onClose();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onClose={() => !busy && onClose()} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 800 }}>
        {paused ? "Restore" : "Pause"} {name}
      </DialogTitle>
      <DialogContent>
        {paused ? (
          <Typography variant="body2">Staff, teachers, students and parents can sign in again on every computer and phone. Nothing was lost while it was paused.</Typography>
        ) : (
          <>
            <Alert severity="warning" sx={{ mb: 2, borderRadius: "12px" }}>
              Everyone of this school is signed out: phones at once, desktop apps and the online app within a minute or two. Nobody can sign in until you restore
              it. Their data is kept.
            </Alert>
            <TextField fullWidth multiline minRows={2} size="small" label="Reason (for your records)" value={reason} onChange={(e) => setReason(e.target.value)} />
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color={paused ? "success" : "warning"}
          startIcon={paused ? <RestoreIcon /> : <PauseIcon />}
          disabled={busy}
          onClick={() => void go()}
        >
          {paused ? "Restore" : "Pause and sign everyone out"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
