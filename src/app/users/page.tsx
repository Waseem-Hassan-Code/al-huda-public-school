"use client";

// Users: staff who sign in to the school's web and desktop app. A new user's
// sign-in email is made from their name and department (no typing, no typos);
// the password can be made too, and both are shown once to pass on.

import { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Box,
  Paper,
  Typography,
  Button,
  TextField,
  Dialog,
  DialogContent,
  DialogActions,
  IconButton,
  InputAdornment,
  CircularProgress,
  Tooltip,
  Switch,
  Chip,
  Skeleton,
  Pagination,
  Alert,
} from "@mui/material";
import {
  Add,
  Edit,
  Delete,
  Search,
  Close,
  Security,
  Refresh,
  Visibility,
  VisibilityOff,
  ManageAccounts as UsersIcon,
  AutoAwesome as GenerateIcon,
  ContentCopy as CopyIcon,
  Badge as BadgeIcon,
  Key as KeyIcon,
  AdminPanelSettings,
  School,
  AccountBalanceWallet,
  SupportAgent,
  Tune,
  CheckCircle,
  PersonOff,
  Login as LoginIcon,
  Apartment,
  Phone as PhoneIcon,
  LockOutlined as LockIcon,
} from "@mui/icons-material";
import MainLayout from "@/components/layout/MainLayout";
import PageHeader from "@/components/layout/PageHeader";
import UserAvatar from "@/components/common/UserAvatar";
import ImageUpload from "@/components/common/ImageUpload";
import { DEPARTMENTS } from "@/lib/staff-email";
import { toast } from "sonner";
import { isSystemUser, SYSTEM_USER_LOCKED } from "@/lib/system-user-id";
import { passwordProblem } from "@/lib/password-rules";
import PasswordRules from "@/components/common/PasswordRules";
import { MAIN_ADMIN_LOCKED } from "@/lib/main-admin";

interface User {
  id: string;
  email: string;
  name: string;
  avatar: string | null;
  phone: string | null;
  role: string;
  isActive: boolean;
  createdAt: string;
  lastLogin: string | null;
  permissions: { permission: string }[];
  /** The school's first admin: always Super admin, never deleted */
  isMainAdmin?: boolean;
}

const parseUserName = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2 ? { firstName: parts[0], lastName: parts.slice(1).join(" ") } : { firstName: name.trim(), lastName: "" };
};

/** Roles a user can be given here, with what each means */
const ROLES: { value: string; label: string; detail: string; icon: React.ReactNode; color: string }[] = [
  { value: "ADMIN", label: "Admin", detail: "Everything, including users and settings", icon: <AdminPanelSettings />, color: "#dc2626" },
  { value: "TEACHER", label: "Teacher", detail: "Classes, attendance, marks", icon: <School />, color: "#1a4fb0" },
  { value: "ACCOUNTANT", label: "Accountant", detail: "Fees, payments, salaries", icon: <AccountBalanceWallet />, color: "#059669" },
  { value: "RECEPTIONIST", label: "Receptionist", detail: "Students, enquiries, front desk", icon: <SupportAgent />, color: "#0891b2" },
  { value: "", label: "Custom", detail: "Only the permissions you tick", icon: <Tune />, color: "#7c3aed" },
];
const roleMeta = (r: string) =>
  ROLES.find((x) => x.value === r) ?? { value: r, label: r.charAt(0) + r.slice(1).toLowerCase().replace(/_/g, " "), detail: "", icon: <BadgeIcon />, color: "#475569" };

const ago = (iso: string | null) => {
  if (!iso) return "Never";
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 30 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });
};

/** 12 characters: letters and digits that are not easy to confuse, plus one symbol */
function makePassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const pick = (n: number) => Array.from(crypto.getRandomValues(new Uint32Array(n)), (x) => chars[x % chars.length]).join("");
  // Always with a number in it (the password rule)
  for (;;) {
    const p = `${pick(5)}-${pick(6)}`;
    if (/\d/.test(p)) return p;
  }
}

const copy = (text: string, what: string) => {
  void navigator.clipboard.writeText(text).then(() => toast.success(`${what} copied`));
};

const EMPTY = { email: "", password: "", firstName: "", lastName: "", phone: "", role: "TEACHER", isActive: true, avatar: "", department: "" };

export default function UsersPage() {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [touched, setTouched] = useState(false);

  // Email from the department
  const [deptOpen, setDeptOpen] = useState(false);
  const [dept, setDept] = useState("");
  const [customDept, setCustomDept] = useState("");
  const [generating, setGenerating] = useState(false);
  const [editEmail, setEditEmail] = useState(false);

  // Shown once after creating a user
  const [created, setCreated] = useState<{ name: string; email: string; password: string } | null>(null);

  // Search waits for typing to pause
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "12",
        ...(query && { search: query }),
        ...(roleFilter && { role: roleFilter }),
        ...(statusFilter && { status: statusFilter }),
      });
      const res = await fetch(`/api/users?${params}`);
      const data = await res.json();
      if (res.ok) {
        setUsers(data.data || []);
        setTotalPages(data.pagination?.totalPages || 1);
        setTotal(data.pagination?.total ?? (data.data || []).length);
      } else toast.error(data.error || "Could not load users");
    } catch {
      toast.error("Could not load users");
    } finally {
      setLoading(false);
    }
  }, [page, query, roleFilter, statusFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const stats = useMemo(
    () => ({
      // The built-in account is not a person: left out of the numbers
      active: users.filter((u) => u.isActive && !isSystemUser(u.id)).length,
      admins: users.filter((u) => (u.role === "ADMIN" || u.role === "SUPER_ADMIN") && !isSystemUser(u.id)).length,
      never: users.filter((u) => !u.lastLogin && !isSystemUser(u.id)).length,
    }),
    [users]
  );

  const openDialog = (user?: User) => {
    setTouched(false);
    setShowPassword(false);
    setEditEmail(false);
    if (user) {
      const { firstName, lastName } = parseUserName(user.name);
      setSelectedUser(user);
      setForm({ ...EMPTY, email: user.email, firstName, lastName, phone: user.phone || "", role: user.role, isActive: user.isActive, avatar: user.avatar || "" });
    } else {
      setSelectedUser(null);
      setForm(EMPTY);
    }
    setDialogOpen(true);
  };

  const nameReady = form.firstName.trim().length > 0 && form.lastName.trim().length > 0;

  const generateEmail = async () => {
    const department = dept === "__other" ? customDept.trim() : dept;
    if (!department) return;
    setGenerating(true);
    try {
      const qs = new URLSearchParams({ first: form.firstName, last: form.lastName, department, ...(selectedUser ? { except: selectedUser.id } : {}) });
      const res = await fetch(`/api/users/generate-email?${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not make the email");
      setForm((f) => ({ ...f, email: data.email, department }));
      setDeptOpen(false);
      setEditEmail(false);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setGenerating(false);
    }
  };

  const errors = {
    firstName: !form.firstName.trim() ? "Enter the first name" : form.firstName.length > 40 ? "Too long" : "",
    lastName: !form.lastName.trim() ? "Enter the last name" : form.lastName.length > 40 ? "Too long" : "",
    email: !form.email ? "Generate the sign-in email" : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email) ? "Not a valid email" : "",
    password: !selectedUser && !form.password ? "Set a password" : form.password ? passwordProblem(form.password) ?? "" : "",
    phone: form.phone && !/^[0-9+\-\s()]{7,20}$/.test(form.phone) ? "Digits only, e.g. 0300 1234567" : "",
  };
  const valid = !Object.values(errors).some(Boolean);

  const handleSave = async () => {
    setTouched(true);
    if (!valid) return;
    setSaving(true);
    try {
      const url = selectedUser ? `/api/users/${selectedUser.id}` : "/api/users";
      const { department: _d, ...rest } = form;
      const body: Record<string, unknown> = { ...rest, firstName: form.firstName.trim(), lastName: form.lastName.trim(), phone: form.phone.trim() };
      if (selectedUser && !form.password) delete body.password;
      const res = await fetch(url, { method: selectedUser ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save the user");
      setDialogOpen(false);
      if (!selectedUser) setCreated({ name: `${form.firstName} ${form.lastName}`.trim(), email: form.email, password: form.password });
      else toast.success(`${form.firstName} is updated`);
      setSelectedUser(null);
      fetchUsers();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedUser) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/users/${selectedUser.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json()).error || "Could not delete the user");
      toast.success(`${selectedUser.name} is deleted`);
      setDeleteOpen(false);
      setSelectedUser(null);
      fetchUsers();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const show = (k: keyof typeof errors) => (touched ? errors[k] : "") || undefined;

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <PageHeader
          icon={<UsersIcon />}
          title="Users"
          subtitle="Staff who sign in to the school app, their roles and what each may do"
          stats={[
            { label: "Users", value: total, icon: <UsersIcon /> },
            { label: "Active on this page", value: stats.active, icon: <CheckCircle />, color: "#86efac" },
            { label: "Admins", value: stats.admins, icon: <AdminPanelSettings />, color: "#fca5a5" },
            { label: "Never signed in", value: stats.never, icon: <PersonOff />, color: "#fde68a" },
          ]}
          loading={loading && !users.length}
          actions={
            <Button variant="contained" startIcon={<Add />} onClick={() => openDialog()}>
              Add user
            </Button>
          }
        />

        {/* Search and filters */}
        <Paper sx={{ p: 1.5, mb: 2, borderRadius: "18px", display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap" }}>
          <TextField
            size="small"
            placeholder="Search name or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ flex: "1 1 260px", maxWidth: 420 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search fontSize="small" />
                </InputAdornment>
              ),
              endAdornment: search ? (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => setSearch("")}>
                    <Close fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ) : undefined,
            }}
          />
          <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
            {[{ value: "", label: "All roles" }, ...ROLES.filter((r) => r.value)].map((r) => (
              <Chip
                key={r.value || "all"}
                label={r.label}
                onClick={() => {
                  setRoleFilter(r.value);
                  setPage(1);
                }}
                variant={roleFilter === r.value ? "filled" : "outlined"}
                color={roleFilter === r.value ? "primary" : "default"}
                sx={{ fontWeight: 700 }}
              />
            ))}
          </Box>
          <Box sx={{ display: "flex", gap: 0.75 }}>
            {[
              ["", "Any status"],
              ["active", "Active"],
              ["inactive", "Inactive"],
            ].map(([v, l]) => (
              <Chip
                key={l}
                size="small"
                label={l}
                onClick={() => {
                  setStatusFilter(v);
                  setPage(1);
                }}
                variant={statusFilter === v ? "filled" : "outlined"}
                sx={{ fontWeight: 700 }}
              />
            ))}
          </Box>
          <Box sx={{ flex: 1 }} />
          <Tooltip title="Refresh">
            <IconButton onClick={fetchUsers}>
              <Refresh />
            </IconButton>
          </Tooltip>
        </Paper>

        {/* Users */}
        <Paper sx={{ borderRadius: "20px", overflow: "hidden" }}>
          <Box sx={{ display: { xs: "none", md: "grid" }, gridTemplateColumns: "minmax(220px,1.4fr) minmax(220px,1.6fr) 140px 130px 120px 128px", px: 2.5, py: 1.25, bgcolor: "rgba(13,42,92,0.04)" }}>
            {["User", "Sign-in email", "Role", "Permissions", "Last signed in", ""].map((h) => (
              <Typography key={h} sx={{ fontSize: 11.5, fontWeight: 800, letterSpacing: "0.06em", color: "text.secondary", textTransform: "uppercase" }}>
                {h}
              </Typography>
            ))}
          </Box>
          {loading ? (
            [0, 1, 2, 3].map((i) => (
              <Box key={i} sx={{ display: "flex", gap: 2, alignItems: "center", px: 2.5, py: 1.75, borderTop: i ? "1px solid rgba(13,42,92,0.06)" : 0 }}>
                <Skeleton variant="circular" width={40} height={40} />
                <Box sx={{ flex: 1 }}>
                  <Skeleton width="30%" />
                  <Skeleton width="50%" />
                </Box>
              </Box>
            ))
          ) : users.length === 0 ? (
            <Box sx={{ textAlign: "center", py: 7 }}>
              <UsersIcon sx={{ fontSize: 48, color: "#cbd5e1" }} />
              <Typography fontWeight={800}>No users found</Typography>
              <Typography variant="body2" color="text.secondary">
                {query || roleFilter || statusFilter ? "Try another search or filter." : "Add the first staff member who should sign in."}
              </Typography>
            </Box>
          ) : (
            users.map((u, i) => {
              const r = roleMeta(u.role);
              return (
                <Box
                  key={u.id}
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr auto", md: "minmax(220px,1.4fr) minmax(220px,1.6fr) 140px 130px 120px 128px" },
                    gap: { xs: 1, md: 0 },
                    alignItems: "center",
                    px: 2.5,
                    py: 1.5,
                    borderTop: i ? "1px solid rgba(13,42,92,0.06)" : 0,
                    opacity: u.isActive ? 1 : 0.6,
                    transition: "background .15s",
                    "&:hover": { bgcolor: "rgba(26,79,176,0.03)" },
                  }}
                >
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minWidth: 0 }}>
                    <UserAvatar src={u.avatar} name={u.name} size="sm" showBadge badgeColor={u.isActive ? "success" : "default"} />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography fontWeight={800} noWrap title={u.name}>
                        {u.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" noWrap component="div">
                        {isSystemUser(u.id) ? "Built-in: automatic work, never signs in" : u.isMainAdmin ? "Main admin of the school" : u.isActive ? (u.phone ?? "Active") : "Inactive: cannot sign in"}
                      </Typography>
                    </Box>
                  </Box>
                  <Box sx={{ display: { xs: "none", md: "flex" }, alignItems: "center", gap: 0.5, minWidth: 0, pr: 2 }}>
                    <Tooltip title={u.email}>
                      <Typography noWrap sx={{ fontFamily: "ui-monospace, monospace", fontSize: 12.5, color: "#334155", minWidth: 0 }}>
                        {u.email}
                      </Typography>
                    </Tooltip>
                    <IconButton size="small" onClick={() => copy(u.email, "Email")} sx={{ opacity: 0.6 }}>
                      <CopyIcon sx={{ fontSize: 15 }} />
                    </IconButton>
                  </Box>
                  <Box sx={{ display: { xs: "none", md: "block" } }}>
                    {isSystemUser(u.id) ? (
                      <Chip size="small" icon={<LockIcon sx={{ fontSize: 15 }} />} label="Built-in" sx={{ fontWeight: 800, bgcolor: "#64748b14", color: "#475569" }} />
                    ) : (
                      <Chip
                        size="small"
                        icon={<Box sx={{ display: "flex", color: `${r.color} !important`, "& svg": { fontSize: 16 } }}>{r.icon}</Box>}
                        label={r.label}
                        sx={{ fontWeight: 800, bgcolor: `${r.color}14`, color: r.color }}
                      />
                    )}
                  </Box>
                  <Box sx={{ display: { xs: "none", md: "block" } }}>
                    {u.isMainAdmin ? (
                      <Tooltip title={MAIN_ADMIN_LOCKED}>
                        <Chip size="small" icon={<LockIcon sx={{ fontSize: 15 }} />} label="Main admin" sx={{ fontWeight: 800, bgcolor: "#b4530914", color: "#b45309" }} />
                      </Tooltip>
                    ) : !isSystemUser(u.id) && (
                      <Chip
                        size="small"
                        icon={<Security sx={{ fontSize: 15 }} />}
                        label={u.permissions?.length ? `${u.permissions.length} custom` : "From role"}
                        variant="outlined"
                        onClick={() => router.push(`/users/${u.id}/permissions`)}
                        sx={{ fontWeight: 700 }}
                      />
                    )}
                  </Box>
                  <Typography variant="body2" color="text.secondary" sx={{ display: { xs: "none", md: "block" } }}>
                    {ago(u.lastLogin)}
                  </Typography>
                  {isSystemUser(u.id) ? (
                    <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
                      <Tooltip title={SYSTEM_USER_LOCKED}>
                        <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, px: 1, py: 0.5, borderRadius: "8px", color: "#64748b", fontSize: 12, fontWeight: 700, cursor: "default" }}>
                          <LockIcon sx={{ fontSize: 16 }} /> Locked
                        </Box>
                      </Tooltip>
                    </Box>
                  ) : (
                  <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 0.25 }}>
                    {!u.isMainAdmin && (
                    <Tooltip title="Permissions">
                      <IconButton size="small" onClick={() => router.push(`/users/${u.id}/permissions`)}>
                        <Security fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    )}
                    <Tooltip title="Edit">
                      <IconButton size="small" onClick={() => openDialog(u)}>
                        <Edit fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    {u.isMainAdmin ? (
                      <Tooltip title={MAIN_ADMIN_LOCKED}>
                        <Box component="span" sx={{ display: "inline-grid", placeItems: "center", width: 30, height: 30, color: "#94a3b8", cursor: "default" }}>
                          <LockIcon sx={{ fontSize: 18 }} />
                        </Box>
                      </Tooltip>
                    ) : (
                    <Tooltip title="Delete">
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => {
                          setSelectedUser(u);
                          setDeleteOpen(true);
                        }}
                      >
                        <Delete fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    )}
                  </Box>
                  )}
                </Box>
              );
            })
          )}
        </Paper>

        {totalPages > 1 && (
          <Box sx={{ display: "flex", justifyContent: "center", mt: 2.5 }}>
            <Pagination count={totalPages} page={page} onChange={(_, p) => setPage(p)} color="primary" shape="rounded" />
          </Box>
        )}

        {/* Add / edit */}
        <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: "24px", overflow: "hidden" } }}>
          <Box sx={{ px: 3, pt: 3, pb: 2.5, color: "#fff", background: "linear-gradient(120deg, var(--hero-from), var(--hero-mid) 60%, var(--hero-to))", position: "relative" }}>
            <IconButton onClick={() => setDialogOpen(false)} sx={{ position: "absolute", top: 12, right: 12, color: "rgba(255,255,255,0.85)" }}>
              <Close />
            </IconButton>
            <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              {/* Its own caption does not fit the banner: the line on the right says it instead */}
              <Box sx={{ flexShrink: 0, "& > * > .MuiTypography-caption, & .MuiTypography-caption": { display: "none" } }}>
                <ImageUpload value={form.avatar} onChange={(url) => setForm({ ...form, avatar: url || "" })} type="user" name={`${form.firstName} ${form.lastName}`.trim() || undefined} size={76} />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.1em", opacity: 0.75 }}>{selectedUser ? "EDIT USER" : "NEW USER"}</Typography>
                <Typography sx={{ fontSize: 22, fontWeight: 900, lineHeight: 1.2, wordBreak: "break-word" }}>
                  {`${form.firstName} ${form.lastName}`.trim() || "Who is this?"}
                </Typography>
                <Typography sx={{ fontSize: 13, opacity: 0.8 }}>Click the photo to add one</Typography>
              </Box>
            </Box>
          </Box>

          <DialogContent sx={{ px: 3, py: 2.5 }}>
            <SectionLabel icon={<BadgeIcon fontSize="small" />} text="Name" />
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2, mb: 2.5 }}>
              <TextField
                label="First name"
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                inputProps={{ maxLength: 40 }}
                error={!!show("firstName")}
                helperText={show("firstName")}
                autoFocus={!selectedUser}
                fullWidth
              />
              <TextField
                label="Last name"
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                inputProps={{ maxLength: 40 }}
                error={!!show("lastName")}
                helperText={show("lastName")}
                fullWidth
              />
            </Box>

            <SectionLabel icon={<LoginIcon fontSize="small" />} text="Signing in" />
            {/* The email: generated from name and department */}
            {form.email && !editEmail ? (
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, p: 1.5, mb: 2, borderRadius: "14px", border: "1.5px solid rgba(26,79,176,0.25)", bgcolor: "rgba(26,79,176,0.04)" }}>
                <Box sx={{ width: 36, height: 36, borderRadius: "11px", display: "grid", placeItems: "center", bgcolor: "rgba(26,79,176,0.1)", color: "var(--hero-mid)", flexShrink: 0 }}>
                  <Apartment fontSize="small" />
                </Box>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    Sign-in email{form.department ? ` · ${form.department}` : ""}
                  </Typography>
                  <Typography sx={{ fontFamily: "ui-monospace, monospace", fontSize: 13.5, fontWeight: 700, wordBreak: "break-all", lineHeight: 1.35 }}>{form.email}</Typography>
                </Box>
                <Tooltip title="Copy">
                  <IconButton size="small" onClick={() => copy(form.email, "Email")}>
                    <CopyIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Button size="small" onClick={() => setDeptOpen(true)} disabled={!nameReady} sx={{ fontWeight: 700, flexShrink: 0 }}>
                  Change
                </Button>
              </Box>
            ) : editEmail ? (
              <TextField
                label="Sign-in email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value.trim() })}
                fullWidth
                sx={{ mb: 2 }}
                error={!!show("email")}
                helperText={show("email") ?? "Typed by hand. Better: generate it from the department."}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <Button size="small" onClick={() => setEditEmail(false)}>
                        Done
                      </Button>
                    </InputAdornment>
                  ),
                }}
              />
            ) : (
              <Box sx={{ mb: 2 }}>
                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<GenerateIcon />}
                  onClick={() => setDeptOpen(true)}
                  disabled={!nameReady}
                  sx={{ py: 1.5, borderRadius: "14px", borderStyle: "dashed", borderWidth: 1.5, fontWeight: 800, justifyContent: "flex-start", "&:hover": { borderStyle: "dashed", borderWidth: 1.5 } }}
                >
                  Generate the sign-in email
                </Button>
                <Typography variant="caption" color={show("email") ? "error" : "text.secondary"} component="div" sx={{ mt: 0.75, ml: 0.5 }}>
                  {!nameReady ? "Enter the name first; the email is made from the name and the department." : (show("email") ?? "Made from the name and the department, so no one types it wrong.")}
                </Typography>
              </Box>
            )}

            <TextField
              label={selectedUser ? "New password (leave empty to keep the current one)" : "Password"}
              type={showPassword ? "text" : "password"}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              fullWidth
              error={!!show("password")}
              helperText={show("password") ?? "Make one with the key button and pass it on; they can change it later."}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <Tooltip title="Make a strong password">
                      <IconButton
                        onClick={() => {
                          setForm({ ...form, password: makePassword() });
                          setShowPassword(true);
                        }}
                      >
                        <KeyIcon />
                      </IconButton>
                    </Tooltip>
                    {form.password ? (
                      <Tooltip title="Copy">
                        <IconButton onClick={() => copy(form.password, "Password")}>
                          <CopyIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    ) : null}
                    <IconButton onClick={() => setShowPassword(!showPassword)} edge="end">
                      {showPassword ? <VisibilityOff /> : <Visibility />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
              sx={{ mb: 2.5 }}
            />
            {(form.password || !selectedUser) && <PasswordRules value={form.password} />}

            <SectionLabel icon={<Security fontSize="small" />} text="Role" />
            {selectedUser?.isMainAdmin && (
              <Box sx={{ display: "flex", gap: 1.25, alignItems: "flex-start", p: 1.5, mb: 2.5, borderRadius: "14px", bgcolor: "#fffbeb", color: "#92400e", border: "1px solid #fde68a" }}>
                <LockIcon sx={{ fontSize: 20, mt: "1px" }} />
                <Box>
                  <Typography fontWeight={800} fontSize={14} sx={{ color: "#78350f" }}>
                    Super admin · Main admin
                  </Typography>
                  <Typography variant="caption" sx={{ lineHeight: 1.45, fontWeight: 600, display: "block", mt: 0.25 }}>
                    {MAIN_ADMIN_LOCKED}
                  </Typography>
                </Box>
              </Box>
            )}
            <Box sx={{ display: selectedUser?.isMainAdmin ? "none" : "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1, mb: 2.5 }}>
              {ROLES.map((r) => {
                const on = form.role === r.value;
                return (
                  <Box
                    key={r.value || "custom"}
                    onClick={() => setForm({ ...form, role: r.value })}
                    sx={{
                      display: "flex",
                      gap: 1.25,
                      alignItems: "center",
                      p: 1.25,
                      borderRadius: "14px",
                      cursor: "pointer",
                      border: "1.5px solid",
                      borderColor: on ? r.color : "rgba(13,42,92,0.1)",
                      bgcolor: on ? `${r.color}0d` : "transparent",
                      transition: "all .15s",
                      "&:hover": { borderColor: r.color },
                    }}
                  >
                    <Box sx={{ width: 34, height: 34, borderRadius: "10px", display: "grid", placeItems: "center", color: on ? "#fff" : r.color, bgcolor: on ? r.color : `${r.color}14`, flexShrink: 0, "& svg": { fontSize: 19 } }}>{r.icon}</Box>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography fontWeight={800} fontSize={14}>
                        {r.label}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.3 }}>
                        {r.detail}
                      </Typography>
                    </Box>
                  </Box>
                );
              })}
            </Box>

            <SectionLabel icon={<PhoneIcon fontSize="small" />} text="More" />
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr auto" }, gap: 2, alignItems: "center" }}>
              <TextField
                label="Phone (optional)"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="0300 1234567"
                inputProps={{ maxLength: 20, inputMode: "tel" }}
                error={!!show("phone")}
                helperText={show("phone")}
                fullWidth
              />
              <Box
                onClick={() => !selectedUser?.isMainAdmin && setForm({ ...form, isActive: !form.isActive })}
                sx={{ display: "flex", alignItems: "center", gap: 1, px: 1.5, py: 0.75, borderRadius: "14px", border: "1px solid rgba(13,42,92,0.1)", cursor: selectedUser?.isMainAdmin ? "default" : "pointer", opacity: selectedUser?.isMainAdmin ? 0.6 : 1 }}
              >
                <Switch checked={form.isActive} disabled={!!selectedUser?.isMainAdmin} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} onClick={(e) => e.stopPropagation()} />
                <Box>
                  <Typography fontWeight={800} fontSize={14}>
                    {form.isActive ? "Active" : "Inactive"}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {form.isActive ? "Can sign in" : "Cannot sign in"}
                  </Typography>
                </Box>
              </Box>
            </Box>
            {touched && !valid && (
              <Alert severity="warning" sx={{ mt: 2, borderRadius: "12px" }}>
                Some details are missing; they are marked in red above.
              </Alert>
            )}
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2, borderTop: "1px solid rgba(13,42,92,0.08)" }}>
            {form.email && !editEmail && (
              <Button size="small" onClick={() => setEditEmail(true)} sx={{ mr: "auto", color: "text.secondary" }}>
                Type the email instead
              </Button>
            )}
            <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button variant="contained" onClick={handleSave} disabled={saving} sx={{ minWidth: 120, borderRadius: "12px", fontWeight: 800 }}>
              {saving ? <CircularProgress size={22} color="inherit" /> : selectedUser ? "Save changes" : "Create user"}
            </Button>
          </DialogActions>
        </Dialog>

        {/* Department, for the email */}
        <Dialog open={deptOpen} onClose={() => setDeptOpen(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: "22px" } }}>
          <Box sx={{ p: 3, pb: 1 }}>
            <Typography sx={{ fontSize: 20, fontWeight: 900 }}>Which department?</Typography>
            <Typography variant="body2" color="text.secondary">
              The email shows where {form.firstName || "they"} work{form.firstName ? "s" : ""}.
            </Typography>
          </Box>
          <DialogContent sx={{ pt: 1 }}>
            <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
              {[...DEPARTMENTS, { name: "__other", detail: "Type its name" }].map((d) => {
                const on = dept === d.name;
                return (
                  <Box
                    key={d.name}
                    onClick={() => setDept(d.name)}
                    sx={{ p: 1.25, borderRadius: "12px", cursor: "pointer", border: "1.5px solid", borderColor: on ? "var(--hero-mid)" : "rgba(13,42,92,0.1)", bgcolor: on ? "rgba(26,79,176,0.06)" : "transparent", transition: "all .15s" }}
                  >
                    <Typography fontWeight={800} fontSize={14}>
                      {d.name === "__other" ? "Other" : d.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.25, display: "block" }}>
                      {d.detail}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
            {dept === "__other" && (
              <TextField fullWidth autoFocus size="small" label="Department" value={customDept} onChange={(e) => setCustomDept(e.target.value)} inputProps={{ maxLength: 30 }} sx={{ mt: 1.5 }} />
            )}
            {(dept && dept !== "__other") || customDept.trim() ? (
              <Box sx={{ mt: 2, p: 1.5, borderRadius: "12px", bgcolor: "#f6f8fc" }}>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  It will look like
                </Typography>
                <Typography sx={{ fontFamily: "ui-monospace, monospace", fontSize: 12.5, wordBreak: "break-all" }}>
                  {[form.firstName, form.lastName]
                    .join(" ")
                    .toLowerCase()
                    .replace(/[^a-z0-9\s]/g, "")
                    .trim()
                    .split(/\s+/)
                    .join(".")}
                  @…user.at.
                  {(dept === "__other" ? customDept : dept)
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-|-$/g, "")}
                  .campusly.app
                </Typography>
              </Box>
            ) : null}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={() => setDeptOpen(false)}>Cancel</Button>
            <Button
              variant="contained"
              startIcon={generating ? <CircularProgress size={16} color="inherit" /> : <GenerateIcon />}
              disabled={generating || !dept || (dept === "__other" && !customDept.trim())}
              onClick={generateEmail}
              sx={{ borderRadius: "12px", fontWeight: 800 }}
            >
              Generate email
            </Button>
          </DialogActions>
        </Dialog>

        {/* The new login, shown once */}
        <Dialog open={!!created} onClose={() => setCreated(null)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: "22px" } }}>
          <Box sx={{ p: 3, textAlign: "center" }}>
            <Box sx={{ width: 56, height: 56, mx: "auto", borderRadius: "18px", display: "grid", placeItems: "center", bgcolor: "#dcfce7", color: "#15803d", mb: 1.5 }}>
              <CheckCircle />
            </Box>
            <Typography sx={{ fontSize: 20, fontWeight: 900 }}>{created?.name} can sign in</Typography>
            <Typography variant="body2" color="text.secondary">
              Give them these details. The password is not shown again.
            </Typography>
          </Box>
          <DialogContent sx={{ pt: 0 }}>
            {created &&
              [
                ["Email", created.email],
                ["Password", created.password],
              ].map(([k, v]) => (
                <Box key={k} sx={{ display: "flex", alignItems: "center", gap: 1, p: 1.5, mb: 1, borderRadius: "12px", bgcolor: "#f6f8fc" }}>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700}>
                      {k}
                    </Typography>
                    <Typography sx={{ fontFamily: "ui-monospace, monospace", fontWeight: 700, fontSize: 13.5, wordBreak: "break-all" }}>{v}</Typography>
                  </Box>
                  <IconButton size="small" onClick={() => copy(v, k)}>
                    <CopyIcon fontSize="small" />
                  </IconButton>
                </Box>
              ))}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={() => created && copy(`Sign in to the school app\nEmail: ${created.email}\nPassword: ${created.password}`, "Login")} startIcon={<CopyIcon />}>
              Copy both
            </Button>
            <Button variant="contained" onClick={() => setCreated(null)} sx={{ borderRadius: "12px", fontWeight: 800 }}>
              Done
            </Button>
          </DialogActions>
        </Dialog>

        {/* Delete */}
        <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: "22px" } }}>
          <Box sx={{ p: 3 }}>
            <Typography sx={{ fontSize: 20, fontWeight: 900 }}>Delete {selectedUser?.name}?</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              They can no longer sign in, and this cannot be undone. To stop them only for a while, edit them and switch them to Inactive instead.
            </Typography>
          </Box>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button variant="contained" color="error" onClick={handleDelete} disabled={saving} sx={{ borderRadius: "12px", fontWeight: 800 }}>
              {saving ? <CircularProgress size={22} color="inherit" /> : "Delete"}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </MainLayout>
  );
}

function SectionLabel({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, mb: 1.25, color: "text.secondary" }}>
      {icon}
      <Typography sx={{ fontSize: 11.5, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase" }}>{text}</Typography>
    </Box>
  );
}
