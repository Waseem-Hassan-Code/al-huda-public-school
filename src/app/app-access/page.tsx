"use client";

// App Access: people who signed up in the Campusly mobile app ask to join the
// school as a student, parent or teacher. Staff check the details against the
// school's records here and approve or reject them.

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Autocomplete,
  Avatar,
  AvatarGroup,
  Badge,
  Checkbox,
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
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  CheckCircle as ApproveIcon,
  Cancel as RejectIcon,
  PauseCircle as SuspendIcon,
  Key as KeyIcon,
  PhoneIphone as AppIcon,
  Refresh as RefreshIcon,
  Verified as MatchedIcon,
  ReportProblem as CheckIcon,
  ContentCopy as CopyIcon,
  FamilyRestroom as FamilyIcon,
} from "@mui/icons-material";
import { toast } from "sonner";
import MainLayout from "@/components/layout/MainLayout";
import { refreshAppAccessRequests } from "@/components/layout/useAppAccessRequests";
import AppServiceError from "@/components/AppServiceError";
import { usePermissions } from "@/hooks/usePermissions";
import { Permission } from "@/lib/permissions";

type Status = "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
type Role = "STUDENT" | "PARENT" | "TEACHER";

interface Item {
  id: string;
  role: Role;
  status: Status;
  /** phone is empty for people who signed up with their school email */
  user: { id: string; name: string; phone: string | null; email?: string | null; status: string };
  claimed: Record<string, string>;
  matched: boolean;
  matchNote: string | null;
  record: { kind: "student" | "teacher"; id: string; name: string; registrationNo: string; detail: string | null; status: string } | null;
  decidedByName: string | null;
  decidedAt: string | null;
  rejectReason: string | null;
  createdAt: string;
  /** A parent's request: every child they asked for (each has its own request id) */
  children?: Child[];
}

interface Child {
  id: string;
  matched: boolean;
  matchNote: string | null;
  record: Item["record"];
}

interface StudentHit {
  id: string;
  name: string;
  registrationNo: string;
  detail: string | null;
  status: string;
}

const STATUS_TABS: { key: Status; label: string }[] = [
  { key: "PENDING", label: "Waiting" },
  { key: "APPROVED", label: "Approved" },
  { key: "REJECTED", label: "Rejected" },
  { key: "SUSPENDED", label: "Suspended" },
];

const ROLE_META: Record<Role, { label: string; color: string; bg: string }> = {
  STUDENT: { label: "Student", color: "#1a4a9c", bg: "#e0eaff" },
  PARENT: { label: "Parent", color: "#6d28d9", bg: "#ede9fe" },
  TEACHER: { label: "Teacher", color: "#0f766e", bg: "#ccfbf1" },
};

const CLAIM_LABELS: Record<string, string> = {
  registrationNo: "Registration no",
  dateOfBirth: "Date of birth",
  childRegistrationNo: "Child's registration no",
  cnic: "CNIC",
};

const when = (d: string) =>
  new Date(d).toLocaleString("en-PK", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

export default function AppAccessPage() {
  const { can } = usePermissions();
  const [status, setStatus] = useState<Status>("PENDING");
  const [role, setRole] = useState<Role | "">("");
  const [items, setItems] = useState<Item[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  // Dialogs
  const [approving, setApproving] = useState<Item | null>(null);
  /** Children kept in a parent's request (unticked ones are removed when approving) */
  const [keep, setKeep] = useState<Set<string>>(new Set());
  const [linkTo, setLinkTo] = useState<StudentHit | null>(null);
  const [teacherCnic, setTeacherCnic] = useState("");
  const [hits, setHits] = useState<StudentHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [reasonFor, setReasonFor] = useState<{ item: Item; action: "reject" | "suspend" } | null>(null);
  const [reason, setReason] = useState("");
  const [tempPassword, setTempPassword] = useState<{ name: string; phone: string; temporaryPassword: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ status, ...(role ? { role } : {}) });
      const res = await fetch(`/api/app-access?${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load requests");
      setItems(data.items);
      setCounts(data.counts ?? {});
    } catch (e) {
      setError((e as Error).message);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [status, role]);

  useEffect(() => {
    load();
  }, [load]);

  // Student search for linking (debounced)
  const [query, setQuery] = useState("");
  useEffect(() => {
    if (!approving || approving.role === "TEACHER" || query.trim().length < 2) {
      setHits([]);
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/app-access/students?q=${encodeURIComponent(query)}`);
        setHits(res.ok ? await res.json() : []);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query, approving]);

  const act = async (item: Item, action: string, body: object = {}, target = item.id) => {
    setBusy(item.id);
    try {
      const res = await fetch(`/api/app-access/${target}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");
      refreshAppAccessRequests(); // the bell and the menu count
      return data;
    } catch (e) {
      toast.error((e as Error).message);
      return null;
    } finally {
      setBusy(null);
    }
  };

  const openApprove = (item: Item) => {
    setApproving(item);
    setKeep(new Set((item.children ?? []).map((c) => c.id)));
    setLinkTo(null);
    setQuery("");
    setTeacherCnic("");
  };

  const confirmApprove = async () => {
    if (!approving) return;
    // A parent's request is approved through the first child kept; the rest come with it
    const kids = approving.children ?? [];
    const target = kids.length ? (kids.find((c) => keep.has(c.id))?.id ?? approving.id) : approving.id;
    const exclude = kids.filter((c) => !keep.has(c.id)).map((c) => c.id);
    const body =
      approving.role === "TEACHER"
        ? { teacherCnic: teacherCnic.trim() || undefined }
        : { registrationNo: linkTo?.registrationNo, ...(exclude.length ? { exclude } : {}) };
    const ok = await act(approving, "approve", body, target);
    if (ok) {
      const n = kids.length ? keep.size : 0;
      toast.success(n > 1 ? `${approving.user.name} can now use the app for ${n} children` : `${approving.user.name} can now use the app`);
      setApproving(null);
      load();
    }
  };

  const confirmReason = async () => {
    if (!reasonFor) return;
    const ok = await act(reasonFor.item, reasonFor.action, { reason });
    if (ok) {
      toast.success(reasonFor.action === "reject" ? "Request rejected" : "Access suspended and signed out");
      setReasonFor(null);
      setReason("");
      load();
    }
  };

  const resetPassword = async (item: Item) => {
    const data = await act(item, "reset-password");
    if (data) setTempPassword(data);
  };

  const canDecide = (item: Item) => can(item.role === "TEACHER" ? Permission.UPDATE_TEACHER : Permission.UPDATE_STUDENT);
  const kids = approving?.children ?? [];
  const approveTarget = kids.length ? kids.find((c) => keep.has(c.id)) : approving;
  const approveNeedsLink = approving && !approveTarget?.record;

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        {/* Banner */}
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
              <AppIcon />
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 220 }}>
              <Typography sx={{ fontSize: "1.6rem", fontWeight: 800, letterSpacing: "-0.4px" }}>App Access</Typography>
              <Typography sx={{ opacity: 0.85, fontSize: 14 }}>
                Students, parents and teachers who asked to join the Campusly app. Check their details, then approve.
              </Typography>
            </Box>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
              {STATUS_TABS.map((t) => (
                <Box key={t.key} sx={{ px: 1.75, py: 1, borderRadius: "14px", bgcolor: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.2)", minWidth: 86 }}>
                  <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.8px", opacity: 0.8 }}>{t.label.toUpperCase()}</Typography>
                  <Typography sx={{ fontSize: 22, fontWeight: 800, lineHeight: 1.1 }}>{counts[t.key] ?? 0}</Typography>
                </Box>
              ))}
            </Box>
          </Box>
        </Paper>

        {/* Filters */}
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center", mb: 2 }}>
          {STATUS_TABS.map((t) => {
            const on = status === t.key;
            return (
              <Chip
                key={t.key}
                label={`${t.label}${counts[t.key] ? ` (${counts[t.key]})` : ""}`}
                onClick={() => setStatus(t.key)}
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
          <Box sx={{ width: 12 }} />
          {(["", "STUDENT", "PARENT", "TEACHER"] as const).map((r) => (
            <Chip
              key={r || "all"}
              size="small"
              label={r ? ROLE_META[r].label : "All roles"}
              onClick={() => setRole(r)}
              variant={role === r ? "filled" : "outlined"}
              sx={{ fontWeight: 700, ...(role === r && r ? { bgcolor: ROLE_META[r].bg, color: ROLE_META[r].color } : {}) }}
            />
          ))}
          <Box sx={{ flex: 1 }} />
          <Tooltip title="Refresh">
            <IconButton onClick={load} sx={{ bgcolor: "white", border: "1px solid rgba(13,42,92,0.12)" }}>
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
            <AppIcon sx={{ fontSize: 48, color: "#94a3b8" }} />
            <Typography fontWeight={700} color="#334155">
              {status === "PENDING" ? "No one is waiting for approval" : "Nothing here yet"}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              New requests from the app appear here.
            </Typography>
          </Paper>
        ) : (
          <Box sx={{ display: "grid", gap: 1.5 }}>
            {items.map((item) => {
              const meta = ROLE_META[item.role];
              const claims = Object.entries(item.claimed ?? {}).filter(([, v]) => v);
              return (
                <Paper
                  key={item.id}
                  elevation={0}
                  sx={{
                    p: 2,
                    borderRadius: "18px",
                    border: "1px solid rgba(13,42,92,0.08)",
                    boxShadow: "0 8px 30px rgba(13,42,92,0.05)",
                    display: "grid",
                    gap: 1.5,
                    gridTemplateColumns: { xs: "1fr", md: "1.1fr 1.3fr auto" },
                    alignItems: "center",
                  }}
                >
                  {/* Person */}
                  <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", minWidth: 0 }}>
                    <Badge
                      overlap="circular"
                      invisible={(item.children?.length ?? 0) < 2}
                      badgeContent={item.children?.length}
                      sx={{ "& .MuiBadge-badge": { bgcolor: "var(--accent)", color: "#1f2937", fontWeight: 900, border: "2px solid white", minWidth: 22, height: 22, borderRadius: "11px" } }}
                    >
                      <Avatar sx={{ bgcolor: meta.bg, color: meta.color, fontWeight: 800 }}>{item.user.name.charAt(0).toUpperCase()}</Avatar>
                    </Badge>
                    <Box sx={{ minWidth: 0 }}>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                        <Typography fontWeight={800} noWrap>
                          {item.user.name}
                        </Typography>
                        <Box component="span" sx={{ px: 1, py: 0.2, borderRadius: "6px", fontSize: 11, fontWeight: 800, bgcolor: meta.bg, color: meta.color }}>
                          {meta.label.toUpperCase()}
                        </Box>
                        {(item.children?.length ?? 0) > 1 && (
                          <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, px: 1, py: 0.2, borderRadius: "6px", fontSize: 11, fontWeight: 800, bgcolor: "#fff7e0", color: "#92400e" }}>
                            <FamilyIcon sx={{ fontSize: 14 }} />
                            {item.children!.length} CHILDREN
                          </Box>
                        )}
                      </Box>
                      <Typography variant="body2" color="text.secondary">
                        {item.user.phone || item.user.email} · asked {when(item.createdAt)}
                      </Typography>
                    </Box>
                  </Box>

                  {/* Details and match */}
                  <Box sx={{ minWidth: 0 }}>
                    <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap", mb: 0.75 }}>
                      {claims.map(([k, v]) => (
                        <Box key={k} sx={{ px: 1, py: 0.4, borderRadius: "8px", bgcolor: "#f3f6fb", fontSize: 12.5 }}>
                          <Box component="span" sx={{ color: "text.secondary", fontWeight: 600 }}>
                            {CLAIM_LABELS[k] ?? k}:
                          </Box>{" "}
                          <b>{v}</b>
                        </Box>
                      ))}
                    </Box>
                    {(item.children?.length ?? 0) > 1 ? (
                      <Box sx={{ display: "grid", gap: 0.75 }}>
                        {item.children!.map((c) => (
                          <Box key={c.id} sx={{ display: "flex", alignItems: "center", gap: 1, px: 1.25, py: 0.75, borderRadius: "12px", bgcolor: "#f6f8fc", border: "1px solid rgba(13,42,92,0.06)" }}>
                            <Avatar sx={{ width: 28, height: 28, fontSize: 12, fontWeight: 800, bgcolor: c.matched ? "#dcfce7" : "#fef3c7", color: c.matched ? "#15803d" : "#b45309" }}>
                              {(c.record?.name ?? "?").charAt(0).toUpperCase()}
                            </Avatar>
                            <Box sx={{ minWidth: 0, flex: 1 }}>
                              <Typography fontWeight={700} fontSize={13.5} noWrap>
                                {c.record?.name ?? "Child not found in the records"}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" noWrap component="div">
                                {c.record ? `${c.record.registrationNo}${c.record.detail ? ` · ${c.record.detail}` : ""}` : c.matchNote}
                              </Typography>
                            </Box>
                            <Tooltip title={c.matchNote ?? (c.matched ? "Matches the school record" : "Check these details")}>
                              {c.matched ? <MatchedIcon sx={{ fontSize: 18, color: "#16a34a" }} /> : <CheckIcon sx={{ fontSize: 18, color: "#d97706" }} />}
                            </Tooltip>
                          </Box>
                        ))}
                      </Box>
                    ) : (
                    <>
                    <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.75 }}>
                      {item.matched ? (
                        <MatchedIcon sx={{ fontSize: 18, color: "#16a34a", mt: "1px" }} />
                      ) : (
                        <CheckIcon sx={{ fontSize: 18, color: "#d97706", mt: "1px" }} />
                      )}
                      <Typography variant="body2" sx={{ color: item.matched ? "#15803d" : "#b45309", fontWeight: 600 }}>
                        {item.matchNote ?? (item.matched ? "Matches the school record" : "Check these details")}
                      </Typography>
                    </Box>
                    {item.record && (
                      <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.25 }}>
                        Linked to {item.record.name} · {item.record.registrationNo}
                        {item.record.detail ? ` · ${item.record.detail}` : ""}
                      </Typography>
                    )}
                    </>
                    )}
                    {item.status !== "PENDING" && item.decidedByName && (
                      <Typography variant="caption" color="text.secondary" component="div">
                        {item.status.charAt(0) + item.status.slice(1).toLowerCase()} by {item.decidedByName}
                        {item.decidedAt ? `, ${when(item.decidedAt)}` : ""}
                        {item.rejectReason ? `: ${item.rejectReason}` : ""}
                      </Typography>
                    )}
                  </Box>

                  {/* Actions */}
                  <Box sx={{ display: "flex", gap: 1, justifyContent: { md: "flex-end" }, flexWrap: "wrap" }}>
                    {canDecide(item) && item.status !== "APPROVED" && (
                      <Button
                        variant="contained"
                        size="small"
                        startIcon={busy === item.id ? <CircularProgress size={14} color="inherit" /> : <ApproveIcon />}
                        disabled={busy === item.id}
                        onClick={() => openApprove(item)}
                        sx={{ borderRadius: "10px", fontWeight: 700, bgcolor: "#16a34a", "&:hover": { bgcolor: "#15803d" } }}
                      >
                        {item.status === "PENDING" ? ((item.children?.length ?? 0) > 1 ? `Approve all ${item.children!.length}` : "Approve") : "Approve again"}
                      </Button>
                    )}
                    {canDecide(item) && item.status === "PENDING" && (
                      <Button
                        variant="outlined"
                        size="small"
                        color="error"
                        startIcon={<RejectIcon />}
                        onClick={() => setReasonFor({ item, action: "reject" })}
                        sx={{ borderRadius: "10px", fontWeight: 700 }}
                      >
                        Reject
                      </Button>
                    )}
                    {canDecide(item) && item.status === "APPROVED" && (
                      <>
                        <Button
                          variant="outlined"
                          size="small"
                          startIcon={<KeyIcon />}
                          disabled={busy === item.id}
                          onClick={() => resetPassword(item)}
                          sx={{ borderRadius: "10px", fontWeight: 700 }}
                        >
                          Reset password
                        </Button>
                        <Button
                          variant="outlined"
                          size="small"
                          color="warning"
                          startIcon={<SuspendIcon />}
                          onClick={() => setReasonFor({ item, action: "suspend" })}
                          sx={{ borderRadius: "10px", fontWeight: 700 }}
                        >
                          Suspend
                        </Button>
                      </>
                    )}
                  </Box>
                </Paper>
              );
            })}
          </Box>
        )}
      </Box>

      {/* Approve */}
      <Dialog open={!!approving} onClose={() => setApproving(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Approve {approving?.user.name}</DialogTitle>
        <DialogContent>
          {kids.length > 1 && (
            <Box sx={{ mb: 2 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1.5 }}>
                <AvatarGroup max={4} sx={{ "& .MuiAvatar-root": { width: 32, height: 32, fontSize: 13, fontWeight: 800, border: "2px solid white" } }}>
                  {kids.map((c, i) => (
                    <Avatar key={c.id} sx={{ bgcolor: ["#6366f1", "#0ea5e9", "#f59e0b", "#10b981"][i % 4] }}>
                      {(c.record?.name ?? "?").charAt(0).toUpperCase()}
                    </Avatar>
                  ))}
                </AvatarGroup>
                <Typography variant="body2" color="text.secondary">
                  One request for <b>{kids.length} children</b>. Untick a child who is not theirs; the parent gets all the ticked children.
                </Typography>
              </Box>
              <Box sx={{ display: "grid", gap: 1 }}>
                {kids.map((c) => {
                  const on = keep.has(c.id);
                  return (
                    <Box
                      key={c.id}
                      onClick={() =>
                        setKeep((k) => {
                          const n = new Set(k);
                          if (n.has(c.id)) n.delete(c.id);
                          else n.add(c.id);
                          return n;
                        })
                      }
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 1,
                        p: 1,
                        pr: 1.5,
                        borderRadius: "14px",
                        cursor: "pointer",
                        border: "1.5px solid",
                        borderColor: on ? "rgba(22,163,74,0.45)" : "rgba(13,42,92,0.1)",
                        bgcolor: on ? "rgba(22,163,74,0.06)" : "#fafbfd",
                        opacity: on ? 1 : 0.6,
                        transition: "all .15s ease",
                      }}
                    >
                      <Checkbox checked={on} size="small" color="success" sx={{ p: 0.5 }} />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography fontWeight={700} sx={{ textDecoration: on ? "none" : "line-through" }} noWrap>
                          {c.record?.name ?? "Child not found in the records"}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" component="div" noWrap>
                          {c.record ? `${c.record.registrationNo}${c.record.detail ? ` · ${c.record.detail}` : ""}` : c.matchNote}
                        </Typography>
                      </Box>
                      {c.matched ? <MatchedIcon sx={{ fontSize: 18, color: "#16a34a" }} /> : <CheckIcon sx={{ fontSize: 18, color: "#d97706" }} />}
                    </Box>
                  );
                })}
              </Box>
              {keep.size === 0 && (
                <Alert severity="warning" sx={{ mt: 1.5, borderRadius: "12px" }}>
                  Keep at least one child, or use Reject instead.
                </Alert>
              )}
            </Box>
          )}
          {kids.length <= 1 && approving?.record && (
            <Alert severity={approving.matched ? "success" : "warning"} sx={{ mb: 2, borderRadius: "12px" }}>
              Will be linked to <b>{approving.record.name}</b> ({approving.record.registrationNo}
              {approving.record.detail ? `, ${approving.record.detail}` : ""}).
              {!approving.matched && " The details did not fully match: make sure this is the right person."}
            </Alert>
          )}
          {approveNeedsLink && (
            <Alert severity="info" sx={{ mb: 2, borderRadius: "12px" }}>
              No school record is linked yet. Choose the right {approving?.role === "TEACHER" ? "teacher" : "student"} first.
            </Alert>
          )}
          {approving && approving.role !== "TEACHER" && (kids.length <= 1 || approveNeedsLink) && (
            <Autocomplete
              options={hits}
              loading={searching}
              value={linkTo}
              onChange={(_, v) => setLinkTo(v)}
              onInputChange={(_, v) => setQuery(v)}
              filterOptions={(x) => x}
              getOptionLabel={(o) => `${o.name} · ${o.registrationNo}`}
              isOptionEqualToValue={(a, b) => a.id === b.id}
              renderOption={(props, o) => (
                <li {...props} key={o.id}>
                  <Box>
                    <Typography fontWeight={700}>{o.name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {o.registrationNo}
                      {o.detail ? ` · ${o.detail}` : ""}
                      {o.status !== "ACTIVE" ? ` · ${o.status}` : ""}
                    </Typography>
                  </Box>
                </li>
              )}
              renderInput={(p) => (
                <TextField
                  {...p}
                  label={approving.record ? "Link to a different student (optional)" : "Find the student"}
                  placeholder="Name or registration no"
                />
              )}
            />
          )}
          {approving?.role === "TEACHER" && (
            <TextField
              fullWidth
              label={approving.record ? "Link to a different teacher by CNIC (optional)" : "Teacher's CNIC"}
              value={teacherCnic}
              onChange={(e) => setTeacherCnic(e.target.value)}
              placeholder="XXXXX-XXXXXXX-X"
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setApproving(null)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={confirmApprove}
            disabled={!!busy || (kids.length > 1 && keep.size === 0) || (!!approveNeedsLink && (approving?.role === "TEACHER" ? !teacherCnic.trim() : !linkTo))}
            sx={{ bgcolor: "#16a34a", "&:hover": { bgcolor: "#15803d" } }}
          >
            {kids.length > 1 ? `Approve ${keep.size} ${keep.size === 1 ? "child" : "children"}` : "Approve"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Reject / suspend */}
      <Dialog open={!!reasonFor} onClose={() => setReasonFor(null)} maxWidth="xs" fullWidth>
        <DialogTitle>{reasonFor?.action === "reject" ? "Reject request" : "Suspend app access"}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {reasonFor?.action === "reject"
              ? `${reasonFor?.item.user.name} will see this reason in the app and can ask again.${(reasonFor?.item.children?.length ?? 0) > 1 ? ` This rejects the request for all ${reasonFor!.item.children!.length} children.` : ""}`
              : `${reasonFor?.item.user.name} is signed out of the app now and cannot use it until approved again.`}
          </Typography>
          <TextField
            fullWidth
            autoFocus
            multiline
            minRows={2}
            label="Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={reasonFor?.action === "reject" ? "e.g. Registration number does not match" : "e.g. Left the school"}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReasonFor(null)}>Cancel</Button>
          <Button variant="contained" color={reasonFor?.action === "reject" ? "error" : "warning"} onClick={confirmReason} disabled={!!busy}>
            {reasonFor?.action === "reject" ? "Reject" : "Suspend"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Temporary password */}
      <Dialog open={!!tempPassword} onClose={() => setTempPassword(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Temporary password</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Give this to {tempPassword?.name} ({tempPassword?.phone}). They sign in with it and choose a new password. It is shown
            only once.
          </Typography>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              p: 2,
              borderRadius: "14px",
              bgcolor: "var(--hero-from)",
              color: "white",
            }}
          >
            <Typography sx={{ fontFamily: "monospace", fontSize: 26, fontWeight: 800, letterSpacing: 3 }}>{tempPassword?.temporaryPassword}</Typography>
            <IconButton
              onClick={() => {
                navigator.clipboard.writeText(tempPassword?.temporaryPassword ?? "");
                toast.success("Copied");
              }}
              sx={{ color: "white" }}
            >
              <CopyIcon />
            </IconButton>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button variant="contained" onClick={() => setTempPassword(null)}>
            Done
          </Button>
        </DialogActions>
      </Dialog>
    </MainLayout>
  );
}
