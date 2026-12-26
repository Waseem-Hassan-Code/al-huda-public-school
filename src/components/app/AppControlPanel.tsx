"use client";

// "App control" tab on a student's or teacher's profile: their app emails and access
// (AppLoginsPanel), a message, alert or fee reminder straight to their phones, and
// what was sent before. Messages arrive as a notification and in the app's inbox.

import { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Chip, CircularProgress, Grid, Paper, Stack, TextField, Typography } from "@mui/material";
import {
  Campaign as AlertIcon,
  ChatBubbleOutline as MessageIcon,
  History as HistoryIcon,
  NotificationsActive as SendIcon,
  ReceiptLong as FeeIcon,
} from "@mui/icons-material";
import { toast } from "sonner";
import AppLoginsPanel, { type PanelData } from "./AppLoginsPanel";

type Audience = "STUDENT" | "PARENT" | "FAMILY" | "TEACHER";
type Kind = "MESSAGE" | "ALERT" | "FEE";
interface Sent {
  id: string;
  audience: Audience;
  kind: Kind;
  title: string;
  body: string;
  recipients: number;
  sentByName: string;
  createdAt: string;
}

const KINDS: { key: Kind; label: string; icon: React.ReactElement; color: string; hint: string }[] = [
  { key: "MESSAGE", label: "Message", icon: <MessageIcon />, color: "#1a4a9c", hint: "A normal note from the school" },
  { key: "ALERT", label: "Alert", icon: <AlertIcon />, color: "#c62828", hint: "Marked Important on their phone" },
  { key: "FEE", label: "Fee reminder", icon: <FeeIcon />, color: "#ef6c00", hint: "Opens their Fees screen when tapped" },
];
const AUDIENCE_LABEL: Record<Audience, string> = { STUDENT: "Student", PARENT: "Guardian", FAMILY: "Student and guardian", TEACHER: "Teacher" };
const when = (d: string) =>
  new Date(d).toLocaleString("en-PK", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const rs = (n: number) => `Rs. ${Math.round(n).toLocaleString("en-PK")}`;

/** `stacked`: one column (the teacher profile, whose tabs are in a narrower column) */
export default function AppControlPanel({ kind, id, name, schoolName, stacked }: { kind: "student" | "teacher"; id: string; name: string; schoolName?: string; stacked?: boolean }) {
  const student = kind === "student";
  const [audience, setAudience] = useState<Audience>(student ? "FAMILY" : "TEACHER");
  const [type, setType] = useState<Kind>("MESSAGE");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [history, setHistory] = useState<Sent[] | null>(null);
  const [users, setUsers] = useState<{ student: number; guardian: number; teacher: number } | null>(null);

  const loadHistory = useCallback(async () => {
    const res = await fetch(`/api/app-messages/${kind}s/${id}`, { cache: "no-store" });
    const d = await res.json().catch(() => []);
    setHistory(res.ok && Array.isArray(d) ? d : []);
  }, [kind, id]);
  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  // Who actually uses the app, so the office knows whether a push will reach anyone
  const onLoaded = useCallback((d: PanelData) => {
    const approved = (b?: { accounts: { status: string }[] }) => b?.accounts.filter((a) => a.status === "APPROVED").length ?? 0;
    setUsers({ student: approved(d.student), guardian: approved(d.guardian), teacher: approved(d.teacher) });
  }, []);

  const reach = !users
    ? null
    : audience === "TEACHER"
      ? users.teacher
      : audience === "STUDENT"
        ? users.student
        : audience === "PARENT"
          ? users.guardian
          : users.student + users.guardian;

  // Fee reminder: fill in what the student owes now
  const pickType = async (k: Kind) => {
    setType(k);
    if (k !== "FEE" || !student) return;
    setTitle("Fee reminder");
    try {
      const res = await fetch(`/api/students/${id}/dues`, { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      const total = Number(d.totalOutstanding ?? 0);
      const months = ((d.vouchers ?? []) as { period?: string }[]).map((v) => v.period).filter(Boolean);
      setBody(
        total > 0
          ? `Dear parent, ${name}'s fee of ${rs(total)}${months.length ? ` (${months.slice(0, 4).join(", ")}${months.length > 4 ? " and more" : ""})` : ""} is due. Please pay at the school office or in the app.${schoolName ? ` - ${schoolName}` : ""}`
          : `Dear parent, ${name} has no fee due right now. Thank you.`
      );
      if (total <= 0) toast.info("Nothing is due for this student");
    } catch {
      setBody(`Dear parent, this is a reminder that ${name}'s fee is due. Please pay at the school office or in the app.`);
    }
  };

  const send = async () => {
    setSending(true);
    const res = await fetch(`/api/app-messages/${kind}s/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ audience, kind: type, title: title.trim(), body: body.trim() }),
    });
    setSending(false);
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return toast.error(d.error || "Could not send");
    toast.success(d.recipients ? `Sent to ${d.recipients} phone${d.recipients === 1 ? "" : "s"}` : "Saved. No one in this family uses the app yet, so it shows when they join.");
    setTitle("");
    setBody("");
    setType("MESSAGE");
    void loadHistory();
  };

  const ready = title.trim().length >= 2 && body.trim().length >= 2;
  const card = { p: 2.5, borderRadius: "18px", border: "1px solid rgba(13,42,92,0.08)", boxShadow: "0 6px 18px rgba(13,42,92,0.05)" };

  return (
    <Grid container spacing={2.5}>
      <Grid size={stacked ? { xs: 12 } : { xs: 12, lg: 6 }}>
        <AppLoginsPanel kind={kind} id={id} onLoaded={onLoaded} />
      </Grid>

      <Grid size={stacked ? { xs: 12 } : { xs: 12, lg: 6 }}>
        <Paper elevation={0} sx={card}>
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 0.5 }}>
            <SendIcon color="primary" />
            <Typography variant="h6">Send to their phone</Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Arrives as a notification and stays in the Campusly app&apos;s inbox. Free, unlike SMS.
          </Typography>

          {student && (
            <>
              <Typography sx={{ fontSize: 12, fontWeight: 800, color: "text.secondary", letterSpacing: 0.6, mb: 0.75 }}>TO</Typography>
              <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: "wrap" }} useFlexGap>
                {(["FAMILY", "PARENT", "STUDENT"] as Audience[]).map((a) => (
                  <Chip key={a} label={AUDIENCE_LABEL[a]} onClick={() => setAudience(a)} color={audience === a ? "primary" : "default"} variant={audience === a ? "filled" : "outlined"} sx={{ fontWeight: 700 }} />
                ))}
              </Stack>
            </>
          )}

          <Typography sx={{ fontSize: 12, fontWeight: 800, color: "text.secondary", letterSpacing: 0.6, mb: 0.75 }}>TYPE</Typography>
          <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: "wrap" }} useFlexGap>
            {KINDS.filter((k) => student || k.key !== "FEE").map((k) => {
              const on = type === k.key;
              return (
                <Chip
                  key={k.key}
                  icon={k.icon}
                  label={k.label}
                  title={k.hint}
                  onClick={() => void pickType(k.key)}
                  sx={{
                    fontWeight: 700,
                    bgcolor: on ? k.color : "transparent",
                    color: on ? "white" : "text.primary",
                    border: "1px solid",
                    borderColor: on ? k.color : "divider",
                    "& .MuiChip-icon": { color: on ? "white" : k.color },
                    "&:hover": { bgcolor: on ? k.color : "action.hover" },
                  }}
                />
              );
            })}
          </Stack>

          <TextField fullWidth size="small" label="Title" value={title} onChange={(e) => setTitle(e.target.value)} inputProps={{ maxLength: 100 }} sx={{ mb: 1.5 }} placeholder={type === "ALERT" ? "e.g. School closed tomorrow" : "e.g. Meeting with the principal"} />
          <TextField
            fullWidth
            multiline
            minRows={3}
            label="Message"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            inputProps={{ maxLength: 500 }}
            helperText={`${body.length}/500`}
            sx={{ mb: 1.5 }}
          />

          {reach === 0 && (
            <Alert severity="info" sx={{ mb: 1.5 }}>
              {AUDIENCE_LABEL[audience]} {audience === "FAMILY" ? "do" : "does"} not use the app yet. It is saved here, but no notification goes out. Use WhatsApp or SMS on the Messaging page instead.
            </Alert>
          )}
          <Button fullWidth variant="contained" size="large" startIcon={sending ? <CircularProgress size={18} color="inherit" /> : <SendIcon />} disabled={!ready || sending} onClick={() => void send()} sx={{ borderRadius: "12px", fontWeight: 800 }}>
            {reach ? `Send to ${reach} phone${reach === 1 ? "" : "s"}` : "Send"}
          </Button>
        </Paper>

        <Paper elevation={0} sx={{ ...card, mt: 2.5 }}>
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1.5 }}>
            <HistoryIcon color="primary" />
            <Typography variant="h6">Sent before</Typography>
          </Stack>
          {!history ? (
            <Box sx={{ py: 2, textAlign: "center" }}>
              <CircularProgress size={22} />
            </Box>
          ) : history.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              Nothing sent from here yet.
            </Typography>
          ) : (
            history.map((m) => {
              const k = KINDS.find((x) => x.key === m.kind) ?? KINDS[0];
              return (
                <Box key={m.id} sx={{ py: 1.25, "& + &": { borderTop: "1px solid", borderColor: "divider" } }}>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                    <Box sx={{ color: k.color, display: "flex", "& svg": { fontSize: 18 } }}>{k.icon}</Box>
                    <Typography sx={{ fontWeight: 700, flex: 1, minWidth: 0 }}>{m.title}</Typography>
                    <Chip size="small" label={m.recipients ? `${m.recipients} phone${m.recipients === 1 ? "" : "s"}` : "No app yet"} color={m.recipients ? "success" : "default"} variant="outlined" />
                  </Stack>
                  <Typography variant="body2" sx={{ mt: 0.5, whiteSpace: "pre-wrap" }}>
                    {m.body}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    To {AUDIENCE_LABEL[m.audience].toLowerCase()} · by {m.sentByName} · {when(m.createdAt)}
                  </Typography>
                </Box>
              );
            })
          )}
        </Paper>
      </Grid>
    </Grid>
  );
}
