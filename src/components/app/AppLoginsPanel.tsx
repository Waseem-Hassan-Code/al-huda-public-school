"use client";

// "Mobile app" panel on a student's or teacher's profile: the school login email the
// person signs up with in the Campusly app (they choose their own password), whether
// they use the app, and Allow / Remove access. Access ends by itself when a student
// leaves the school.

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
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  CheckCircleOutline as AllowIcon,
  ContentCopy as CopyIcon,
  PhoneIphone as PhoneIcon,
  RemoveCircleOutline as RevokeIcon,
} from "@mui/icons-material";
import { toast } from "sonner";

interface Account {
  membershipId: string;
  name: string;
  account: string;
  viaSchoolEmail: boolean;
  status: string;
  requestedAt: string;
  decidedAt: string | null;
  decidedByName: string | null;
  lastSeenAt: string | null;
  reason: string | null;
}
interface LoginBlock {
  email: string | null;
  accounts: Account[];
}

const day = (d: string) => new Date(d).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });
const STATUS: Record<string, { label: string; color: "success" | "warning" | "default" | "error" }> = {
  APPROVED: { label: "Using the app", color: "success" },
  PENDING: { label: "Waiting for you to allow", color: "warning" },
  SUSPENDED: { label: "Access removed", color: "default" },
  REJECTED: { label: "Not allowed", color: "error" },
};

function Block({ title, note, block, onChanged }: { title: string; note?: string; block: LoginBlock; onChanged: () => void }) {
  const [revoke, setRevoke] = useState<Account | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const act = async (a: Account, action: "approve" | "suspend", why?: string) => {
    setBusy(a.membershipId);
    const res = await fetch(`/api/app-access/${a.membershipId}/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(action === "suspend" ? { reason: why || "Access removed by the school" } : {}),
    });
    setBusy(null);
    if (!res.ok) return toast.error((await res.json().catch(() => ({}))).error || "Could not do that");
    toast.success(action === "approve" ? `${a.name} can use the app now` : `${a.name} can no longer use the app`);
    setRevoke(null);
    setReason("");
    onChanged();
  };

  const copy = async () => {
    if (!block.email) return;
    await navigator.clipboard.writeText(block.email).catch(() => undefined);
    toast.success("Email copied");
  };

  return (
    <Box sx={{ py: 1.5, "& + &": { borderTop: "1px solid", borderColor: "divider" } }}>
      <Typography sx={{ fontWeight: 800, fontSize: 14 }}>{title}</Typography>
      {note && (
        <Typography variant="caption" color="text.secondary" component="div">
          {note}
        </Typography>
      )}
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mt: 1 }}>
        <Box sx={{ fontFamily: "ui-monospace, Consolas, monospace", fontSize: 14, px: 1.25, py: 0.5, borderRadius: "8px", bgcolor: "action.hover" }}>
          {block.email ?? "Not made yet"}
        </Box>
        {block.email && (
          <Tooltip title="Copy">
            <IconButton size="small" onClick={() => void copy()}>
              <CopyIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Stack>

      {block.accounts.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Not signed up yet. Give them this email: they sign up in the Campusly app, choose their own password, and you allow it here.
        </Typography>
      ) : (
        block.accounts.map((a) => {
          const st = STATUS[a.status] ?? { label: a.status, color: "default" as const };
          return (
            <Stack key={a.membershipId} direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} sx={{ mt: 1.25 }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                  <Typography sx={{ fontWeight: 700 }}>{a.name}</Typography>
                  <Chip size="small" color={st.color} label={st.label} variant={a.status === "APPROVED" ? "filled" : "outlined"} />
                </Stack>
                <Typography variant="caption" color="text.secondary" component="div">
                  {a.viaSchoolEmail ? "Signed up with the school email" : `Signed up with ${a.account}`} on {day(a.requestedAt)}
                  {a.status === "APPROVED" && a.lastSeenAt ? ` · last opened ${day(a.lastSeenAt)}` : ""}
                  {a.reason ? ` · ${a.reason}` : ""}
                </Typography>
              </Box>
              {a.status === "APPROVED" ? (
                <Button size="small" color="error" startIcon={<RevokeIcon />} disabled={busy === a.membershipId} onClick={() => setRevoke(a)}>
                  Remove access
                </Button>
              ) : (
                <Button size="small" variant="contained" color="success" startIcon={<AllowIcon />} disabled={busy === a.membershipId} onClick={() => void act(a, "approve")}>
                  Allow
                </Button>
              )}
            </Stack>
          );
        })
      )}

      <Dialog open={!!revoke} onClose={() => setRevoke(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Remove {revoke?.name}&apos;s app access?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            They are signed out of the app straight away. You can allow them again later.
          </Typography>
          <TextField fullWidth size="small" label="Reason (they see it)" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Left the school" />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRevoke(null)}>Cancel</Button>
          <Button color="error" variant="contained" disabled={!revoke || busy === revoke.membershipId} onClick={() => revoke && void act(revoke, "suspend", reason)}>
            Remove access
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

/** `kind`: a student (shows the student and their guardian) or a teacher */
export default function AppLoginsPanel({ kind, id }: { kind: "student" | "teacher"; id: string }) {
  const [data, setData] = useState<{ student?: LoginBlock; guardian?: LoginBlock; teacher?: LoginBlock } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/app-logins/${kind}s/${id}`);
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return setError(d.error || "Could not load the app details");
    setError(null);
    setData(d);
  }, [kind, id]);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Paper elevation={1} sx={{ p: 2.5 }}>
      <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 0.5 }}>
        <PhoneIcon color="primary" />
        <Typography variant="h6">Mobile app</Typography>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        {kind === "student"
          ? "The student and the guardian each sign up with their own school email. Access ends by itself if the student leaves the school."
          : "The teacher signs up with this school email. Access ends by itself if the teacher leaves."}
      </Typography>
      {error ? (
        <Alert severity="info">{error}</Alert>
      ) : !data ? (
        <Box sx={{ py: 2, textAlign: "center" }}>
          <CircularProgress size={22} />
        </Box>
      ) : kind === "student" ? (
        <>
          {data.student && <Block title="Student" block={data.student} onChanged={load} />}
          {data.guardian && <Block title="Guardian" note="Shared by brothers and sisters: one sign-up covers all their children here." block={data.guardian} onChanged={load} />}
        </>
      ) : (
        data.teacher && <Block title="Teacher" block={data.teacher} onChanged={load} />
      )}
    </Paper>
  );
}
