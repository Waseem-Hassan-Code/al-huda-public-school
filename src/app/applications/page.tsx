"use client";

// Applications: parents and students write from the Campusly mobile app to the
// school office (or to one of the child's teachers). The office reads and answers
// them here, like email threads, and closes them when done.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Avatar, Box, Button, Chip, CircularProgress, IconButton, Paper, TextField, Tooltip, Typography } from "@mui/material";
import {
  MarkEmailUnread as ApplicationsIcon,
  Business as OfficeIcon,
  School as TeacherIcon,
  Send as SendIcon,
  DoneAll as CloseIcon,
  Replay as ReopenIcon,
  Refresh as RefreshIcon,
  ArrowBack as BackIcon,
  ChildCare as ChildIcon,
} from "@mui/icons-material";
import { toast } from "sonner";
import MainLayout from "@/components/layout/MainLayout";
import PageHeader from "@/components/layout/PageHeader";
import AppServiceError from "@/components/AppServiceError";
import { refreshApplications } from "@/components/layout/useApplications";
import { usePermissions } from "@/hooks/usePermissions";
import { Permission } from "@/lib/permissions";

type Kind = "FAMILY" | "TEACHER" | "OFFICE";
interface Letter {
  id: string;
  subject: string;
  status: "OPEN" | "CLOSED";
  studentName: string;
  classLabel: string | null;
  fromName: string;
  fromRole: "PARENT" | "STUDENT";
  toKind: "TEACHER" | "OFFICE";
  toName: string;
  lastMessageAt: string;
  preview: string;
  messages: number;
  unread: boolean;
  createdAt: string;
  lastBy: Kind;
  /** When the family last opened it */
  otherReadAt: string | null;
  /** Older than the server's 30 days: kept only here, read only */
  gone: boolean;
}
interface Message {
  id: string;
  authorKind: Kind;
  authorName: string;
  body: string;
  createdAt: string;
  mine: boolean;
}

const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-PK", { day: "numeric", month: "short" });
};
const stamp = (iso: string) => new Date(iso).toLocaleString("en-PK", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const initials = (n: string) =>
  n
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** Where it stands, from the school's side */
function statusOf(l: Letter): { label: string; color: string; bg: string } {
  if (l.gone) return { label: "Kept here only", color: "#475569", bg: "#f1f5f9" };
  if (l.status === "CLOSED") return { label: "Closed", color: "#475569", bg: "#f1f5f9" };
  if (l.lastBy === "FAMILY") return l.unread ? { label: "New", color: "#b91c1c", bg: "#fee2e2" } : { label: "Waiting for answer", color: "#b45309", bg: "#fef3c7" };
  const seen = !!l.otherReadAt && l.otherReadAt >= l.lastMessageAt;
  return seen ? { label: `Seen by ${l.fromRole === "PARENT" ? "parent" : "student"} ✓✓`, color: "#0369a1", bg: "#e0f2fe" } : { label: "Answered ✓", color: "#15803d", bg: "#dcfce7" };
}

const KIND: Record<Kind, { label: string; bg: string; color: string }> = {
  FAMILY: { label: "", bg: "#dcfce7", color: "#15803d" },
  TEACHER: { label: "Teacher", bg: "#e0eaff", color: "#1a4a9c" },
  OFFICE: { label: "School office", bg: "#fef3c7", color: "#b45309" },
};

export default function ApplicationsPage() {
  const { can } = usePermissions();
  const canAnswer = can(Permission.UPDATE_STUDENT);
  const [to, setTo] = useState<"OFFICE" | "TEACHER" | "">("OFFICE");
  const [status, setStatus] = useState<"OPEN" | "CLOSED" | "">("OPEN");
  const [items, setItems] = useState<Letter[]>([]);
  const [counts, setCounts] = useState<{ openToOffice: number; unread: number }>({ openToOffice: 0, unread: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [thread, setThread] = useState<{ letter: Letter; messages: Message[] } | null>(null);
  const [threadLoading, setThreadLoading] = useState(false);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState<"" | "reply" | "close">("");
  const [offline, setOffline] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = new URLSearchParams({ ...(status ? { status } : {}), ...(to ? { to } : {}) });
      const res = await fetch(`/api/applications?${q}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load applications");
      setItems(data.items);
      setCounts(data.counts);
      setOffline(data.offline ?? null);
    } catch (e) {
      setError((e as Error).message);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [status, to]);
  useEffect(() => {
    void load();
  }, [load]);

  const open = async (id: string) => {
    setOpenId(id);
    setThreadLoading(true);
    setReply("");
    try {
      const res = await fetch(`/api/applications/${id}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not open it");
      setThread(data);
      // Opening it marks it read
      setItems((list) => list.map((l) => (l.id === id ? { ...l, ...data.letter, unread: false } : l)));
      refreshApplications();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setThreadLoading(false);
    }
  };

  const act = async (action: "reply" | "close", body: object) => {
    if (!openId) return;
    setBusy(action);
    try {
      const res = await fetch(`/api/applications/${openId}/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not do that");
      setThread(data);
      setItems((list) => list.map((l) => (l.id === openId ? { ...data.letter } : l)));
      refreshApplications();
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    } finally {
      setBusy("");
    }
  };
  const send = async (close: boolean) => {
    if (!reply.trim()) return;
    if (await act("reply", { body: reply.trim(), close })) {
      setReply("");
      toast.success(close ? "Answered and closed" : "Reply sent. They are told on their phone.");
    }
  };

  const l = thread?.letter;
  const officeOwns = l?.toKind === "OFFICE";
  const unreadHere = useMemo(() => items.filter((i) => i.unread).length, [items]);

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <PageHeader
          icon={<ApplicationsIcon />}
          title="Applications"
          subtitle="Parents and students write from the Campusly app to the office or a teacher. Answer them here like email."
          stats={[
            { label: "Open, to the office", value: counts.openToOffice, icon: <OfficeIcon /> },
            { label: "Not read yet", value: counts.unread, icon: <ApplicationsIcon />, color: "#ffc857" },
          ]}
          loading={loading && !items.length}
          actions={
            <Tooltip title="Refresh">
              <IconButton onClick={load}>
                <RefreshIcon />
              </IconButton>
            </Tooltip>
          }
        />

        {/* Filters */}
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center", mb: 2 }}>
          {(
            [
              ["OFFICE", "To the office"],
              ["TEACHER", "To teachers"],
              ["", "All"],
            ] as const
          ).map(([v, label]) => (
            <Chip key={label} label={label} onClick={() => setTo(v)} color={to === v ? "primary" : "default"} variant={to === v ? "filled" : "outlined"} sx={{ fontWeight: 700 }} />
          ))}
          <Box sx={{ width: 10 }} />
          {(
            [
              ["OPEN", "Open"],
              ["CLOSED", "Closed"],
              ["", "Any status"],
            ] as const
          ).map(([v, label]) => (
            <Chip key={label} size="small" label={label} onClick={() => setStatus(v)} variant={status === v ? "filled" : "outlined"} sx={{ fontWeight: 700 }} />
          ))}
        </Box>

        {error && <AppServiceError error={error} onRetry={load} />}
        {offline && !error && (
          <Paper sx={{ p: 1.5, mb: 2, borderRadius: "14px", bgcolor: "#fffbeb", border: "1px solid #fde68a" }}>
            <Typography variant="body2" sx={{ color: "#92400e" }}>
              Showing the applications kept in this school&apos;s records. New ones arrive when the Campusly server can be reached again.
            </Typography>
          </Paper>
        )}

        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "minmax(320px, 400px) 1fr" }, alignItems: "start" }}>
          {/* List */}
          <Paper sx={{ p: 1, borderRadius: "20px", display: { xs: openId ? "none" : "block", md: "block" }, maxHeight: { md: "calc(100vh - 320px)" }, overflow: "auto" }}>
            {loading ? (
              <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
                <CircularProgress size={28} />
              </Box>
            ) : items.length === 0 ? (
              <Box sx={{ textAlign: "center", py: 6, px: 2 }}>
                <ApplicationsIcon sx={{ fontSize: 44, color: "#94a3b8" }} />
                <Typography fontWeight={700}>Nothing here</Typography>
                <Typography variant="body2" color="text.secondary">
                  New applications from the app appear here{unreadHere ? "" : ", with a badge in the menu"}.
                </Typography>
              </Box>
            ) : (
              items.map((i) => {
                const on = i.id === openId;
                return (
                  <Box
                    key={i.id}
                    onClick={() => open(i.id)}
                    sx={{
                      display: "flex",
                      gap: 1.5,
                      p: 1.5,
                      borderRadius: "14px",
                      cursor: "pointer",
                      position: "relative",
                      bgcolor: on ? "rgba(26,79,176,0.08)" : "transparent",
                      "&:hover": { bgcolor: on ? "rgba(26,79,176,0.1)" : "rgba(13,42,92,0.04)" },
                      transition: "background .15s",
                    }}
                  >
                    {i.unread && <Box sx={{ position: "absolute", left: 4, top: "50%", width: 6, height: 6, mt: "-3px", borderRadius: "50%", bgcolor: "var(--hero-mid)" }} />}
                    <Avatar sx={{ width: 40, height: 40, fontSize: 14, fontWeight: 800, background: "linear-gradient(135deg, var(--hero-from), var(--hero-to))" }}>{initials(i.fromName)}</Avatar>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Box sx={{ display: "flex", gap: 1, alignItems: "baseline" }}>
                        <Typography fontWeight={i.unread ? 900 : 700} noWrap sx={{ flex: 1 }}>
                          {i.fromName}
                        </Typography>
                        <Typography variant="caption" color={i.unread ? "primary" : "text.secondary"} fontWeight={i.unread ? 800 : 500} sx={{ whiteSpace: "nowrap" }}>
                          {ago(i.lastMessageAt)}
                        </Typography>
                      </Box>
                      <Typography variant="caption" color="text.secondary" component="div" noWrap>
                        {i.fromRole === "PARENT" ? `Parent of ${i.studentName}` : "Student"}
                        {i.classLabel ? ` · ${i.classLabel}` : ""}
                        {i.toKind === "TEACHER" ? ` · to ${i.toName}` : ""}
                      </Typography>
                      <Typography fontSize={14} fontWeight={i.unread ? 800 : 600} noWrap sx={{ mt: 0.25 }}>
                        {i.subject}
                      </Typography>
                      <Typography variant="body2" color="text.secondary" noWrap>
                        {i.preview}
                      </Typography>
                      <Box sx={{ display: "flex", gap: 0.75, mt: 0.75 }}>
                        {(() => {
                          const st = statusOf(i);
                          return <Box sx={{ px: 1, py: 0.2, borderRadius: "999px", fontSize: 11.5, fontWeight: 800, color: st.color, bgcolor: st.bg }}>{st.label}</Box>;
                        })()}
                        <Box sx={{ px: 1, py: 0.2, borderRadius: "999px", fontSize: 11.5, fontWeight: 700, color: "text.secondary", bgcolor: "rgba(13,42,92,0.05)" }}>{i.messages} {i.messages === 1 ? "message" : "messages"}</Box>
                      </Box>
                    </Box>
                  </Box>
                );
              })
            )}
          </Paper>

          {/* Thread */}
          <Paper sx={{ borderRadius: "20px", overflow: "hidden", display: { xs: openId ? "block" : "none", md: "block" }, minHeight: 420 }}>
            {!openId ? (
              <Box sx={{ textAlign: "center", py: 10, px: 3 }}>
                <ApplicationsIcon sx={{ fontSize: 56, color: "#cbd5e1" }} />
                <Typography fontWeight={800} sx={{ mt: 1 }}>
                  Choose an application
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  It opens here with every reply. Answer it, and the parent is told on their phone.
                </Typography>
              </Box>
            ) : threadLoading || !l ? (
              <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
                <CircularProgress />
              </Box>
            ) : (
              <>
                {/* Subject */}
                <Box sx={{ p: { xs: 2, md: 3 }, color: "#fff", background: "linear-gradient(120deg, var(--hero-from), var(--hero-mid) 60%, var(--hero-to))" }}>
                  <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
                    <IconButton onClick={() => setOpenId(null)} sx={{ color: "#fff", display: { md: "none" }, ml: -1 }}>
                      <BackIcon />
                    </IconButton>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: 1, opacity: 0.75 }}>SUBJECT</Typography>
                      <Typography sx={{ fontSize: 22, fontWeight: 900, letterSpacing: "-0.3px", lineHeight: 1.25 }}>{l.subject}</Typography>
                    </Box>
                    {canAnswer && officeOwns && !l.gone && (
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={busy === "close" ? <CircularProgress size={14} color="inherit" /> : l.status === "OPEN" ? <CloseIcon /> : <ReopenIcon />}
                        disabled={!!busy}
                        onClick={() => act("close", { closed: l.status === "OPEN" })}
                        sx={{ bgcolor: "rgba(255,255,255,0.16)", boxShadow: "none", "&:hover": { bgcolor: "rgba(255,255,255,0.26)" }, borderRadius: "10px", fontWeight: 700, flexShrink: 0 }}
                      >
                        {l.status === "OPEN" ? "Close" : "Reopen"}
                      </Button>
                    )}
                  </Box>
                  <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1.5 }}>
                    {[
                      { icon: <ChildIcon sx={{ fontSize: 15 }} />, t: `${l.studentName}${l.classLabel ? `, ${l.classLabel}` : ""}` },
                      { icon: l.toKind === "OFFICE" ? <OfficeIcon sx={{ fontSize: 15 }} /> : <TeacherIcon sx={{ fontSize: 15 }} />, t: `To ${l.toName}` },
                      { icon: null, t: statusOf(l).label },
                    ].map((c) => (
                      <Box key={c.t} sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, px: 1.25, py: 0.4, borderRadius: "999px", bgcolor: "rgba(255,255,255,0.16)", fontSize: 12.5, fontWeight: 700 }}>
                        {c.icon}
                        {c.t}
                      </Box>
                    ))}
                  </Box>
                </Box>

                {/* Messages */}
                <Box sx={{ p: { xs: 2, md: 3 }, display: "grid", gap: 1.5, bgcolor: "rgba(244,246,251,0.6)", maxHeight: { md: "calc(100vh - 560px)" }, minHeight: 200, overflow: "auto" }}>
                  {thread!.messages.map((m, i) => {
                    const k = KIND[m.authorKind];
                    const who = m.authorKind === "FAMILY" ? (l.fromRole === "PARENT" ? `Parent of ${l.studentName}` : "Student") : k.label;
                    return (
                      <Paper key={m.id} elevation={0} sx={{ p: 2, borderRadius: "16px", border: "1px solid rgba(13,42,92,0.08)", ml: m.authorKind === "FAMILY" ? 0 : { md: 6 }, mr: m.authorKind === "FAMILY" ? { md: 6 } : 0 }}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, mb: 1 }}>
                          <Avatar sx={{ width: 32, height: 32, fontSize: 12, fontWeight: 800, bgcolor: k.bg, color: k.color }}>{m.authorKind === "OFFICE" ? "SO" : initials(m.authorName)}</Avatar>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography fontWeight={800} fontSize={14} noWrap>
                              {m.authorName}{" "}
                              <Box component="span" sx={{ fontWeight: 600, color: "text.secondary", fontSize: 12 }}>
                                {who}
                              </Box>
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {stamp(m.createdAt)}
                            </Typography>
                          </Box>
                          {i === 0 && <Chip size="small" label="Application" sx={{ fontWeight: 800, fontSize: 11, bgcolor: "rgba(26,79,176,0.1)", color: "var(--hero-mid)" }} />}
                        </Box>
                        <Typography sx={{ whiteSpace: "pre-wrap", lineHeight: 1.6, fontSize: 14.5 }}>{m.body}</Typography>
                        {m.authorKind !== "FAMILY" && (
                          <Typography sx={{ mt: 1, fontSize: 12, fontWeight: 700, textAlign: "right", color: l.otherReadAt && l.otherReadAt >= m.createdAt ? "#0369a1" : "text.secondary" }}>
                            {l.otherReadAt && l.otherReadAt >= m.createdAt ? `✓✓ Seen by the ${l.fromRole === "PARENT" ? "parent" : "student"}` : "✓ Delivered"}
                          </Typography>
                        )}
                      </Paper>
                    );
                  })}
                </Box>

                {/* Reply */}
                {l.gone ? (
                  <Typography variant="body2" color="text.secondary" sx={{ p: 2, borderTop: "1px solid rgba(13,42,92,0.08)" }}>
                    Older than 30 days: the Campusly server no longer has it, so it is kept only in this school&apos;s records and cannot be answered. The family can write a new application.
                  </Typography>
                ) : canAnswer && officeOwns ? (
                  <Box sx={{ p: 2, borderTop: "1px solid rgba(13,42,92,0.08)" }}>
                    <TextField
                      fullWidth
                      multiline
                      minRows={3}
                      maxRows={10}
                      placeholder={`Reply to ${l.fromName}…`}
                      value={reply}
                      onChange={(e) => setReply(e.target.value.slice(0, 4000))}
                    />
                    <Box sx={{ display: "flex", gap: 1, justifyContent: "flex-end", mt: 1.25, flexWrap: "wrap" }}>
                      <Button variant="outlined" disabled={!reply.trim() || !!busy} onClick={() => send(true)} startIcon={<CloseIcon />} sx={{ borderRadius: "12px", fontWeight: 700 }}>
                        Send and close
                      </Button>
                      <Button
                        variant="contained"
                        disabled={!reply.trim() || !!busy}
                        onClick={() => send(false)}
                        startIcon={busy === "reply" ? <CircularProgress size={14} color="inherit" /> : <SendIcon />}
                        sx={{ borderRadius: "12px", fontWeight: 700 }}
                      >
                        Send reply
                      </Button>
                    </Box>
                  </Box>
                ) : (
                  <Typography variant="body2" color="text.secondary" sx={{ p: 2, borderTop: "1px solid rgba(13,42,92,0.08)" }}>
                    {officeOwns ? "You can read this; answering needs permission to update students." : `Sent to ${l.toName}: the teacher answers it in the app. The office can read it here.`}
                  </Typography>
                )}
              </>
            )}
          </Paper>
        </Box>
      </Box>
    </MainLayout>
  );
}
