"use client";
// The "Create a notice" form, in a glass dialog: who gets it, the words, a preview of
// the push notification on a phone, then an animated send.
import { useEffect, useState } from "react";
import { Box, Button, MenuItem, Stack, Switch, TextField, Typography } from "@mui/material";
import { Campaign as NoticeIcon, Class as ClassIcon, Domain as SchoolIcon, Send as SendIcon } from "@mui/icons-material";
import { toast } from "sonner";
import { GlassDialog, SendAnimation, label } from "./glass";
import { saveNotice } from "./types";

const ROLES = [
  { key: "PARENT", label: "Parents" },
  { key: "STUDENT", label: "Students" },
  { key: "TEACHER", label: "Teachers" },
];

export default function NoticeComposer({ open, onClose, onSent, classes, reach }: { open: boolean; onClose: () => void; onSent: () => void; classes: { id: string; name: string }[]; reach: Record<string, number> }) {
  const [audience, setAudience] = useState<"SCHOOL" | "CLASS">("SCHOOL");
  const [roles, setRoles] = useState<string[]>(["PARENT", "STUDENT", "TEACHER"]);
  const [classId, setClassId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(false);
  const [phase, setPhase] = useState<"form" | "sending" | "sent">("form");

  useEffect(() => {
    if (open) setPhase("form");
  }, [open]);

  const ready = title.trim().length >= 3 && body.trim().length >= 3 && (audience === "CLASS" ? !!classId : roles.length > 0);
  const people = audience === "SCHOOL" ? roles.reduce((n, r) => n + (reach[r] ?? 0), 0) : null;

  const send = async () => {
    setPhase("sending");
    const started = Date.now();
    const err = await saveNotice({ kind: "notice", audience, roles, classId, title, body, pinned });
    await new Promise((r) => setTimeout(r, Math.max(0, 900 - (Date.now() - started))));
    if (err) {
      setPhase("form");
      toast.error(err);
      return;
    }
    setPhase("sent");
    onSent();
    setTimeout(() => {
      setTitle("");
      setBody("");
      setPinned(false);
      onClose();
    }, 1300);
  };

  const seg = (on: boolean) => ({
    flex: 1,
    border: 0,
    cursor: "pointer",
    fontFamily: "inherit",
    p: 1.5,
    borderRadius: "14px",
    textAlign: "left" as const,
    display: "flex",
    alignItems: "center",
    gap: 1.25,
    bgcolor: on ? "white" : "transparent",
    boxShadow: on ? "0 6px 18px rgba(13,42,92,.12)" : "none",
    color: on ? "#0d2a5c" : "#64748b",
    transition: "all .25s cubic-bezier(.2,.7,.2,1)",
  });

  return (
    <GlassDialog open={open} onClose={onClose} locked={phase !== "form"} icon={<NoticeIcon />} title="Create a notice" subtitle="Reaches the Campusly app with a push notification" width={720}>
      {phase !== "form" ? (
        <SendAnimation state={phase} sendingText="Sending to the app..." sentText="Notice sent" />
      ) : (
        <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "minmax(0,1fr) 230px" } }}>
          <Stack spacing={2.25}>
            <Box>
              <Typography sx={{ ...label, mb: 1 }}>Who gets it</Typography>
              <Box sx={{ display: "flex", p: 0.5, gap: 0.5, borderRadius: "16px", bgcolor: "rgba(13,42,92,.05)" }}>
                <Box component="button" onClick={() => setAudience("SCHOOL")} sx={seg(audience === "SCHOOL")}>
                  <SchoolIcon fontSize="small" />
                  <Box>
                    <Typography sx={{ fontWeight: 800, fontSize: 14 }}>Whole school</Typography>
                    <Typography sx={{ fontSize: 12, opacity: 0.75 }}>Pick who below</Typography>
                  </Box>
                </Box>
                <Box component="button" onClick={() => setAudience("CLASS")} sx={seg(audience === "CLASS")}>
                  <ClassIcon fontSize="small" />
                  <Box>
                    <Typography sx={{ fontWeight: 800, fontSize: 14 }}>One class</Typography>
                    <Typography sx={{ fontSize: 12, opacity: 0.75 }}>Its parents and students</Typography>
                  </Box>
                </Box>
              </Box>
              <Box sx={{ mt: 1.5, minHeight: 44 }}>
                {audience === "SCHOOL" ? (
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    {ROLES.map((r) => {
                      const on = roles.includes(r.key);
                      return (
                        <Box
                          key={r.key}
                          component="button"
                          onClick={() => setRoles((v) => (on ? v.filter((x) => x !== r.key) : [...v, r.key]))}
                          sx={{ border: "1.5px solid", borderColor: on ? "primary.main" : "rgba(13,42,92,.15)", bgcolor: on ? "rgba(26,79,176,.08)" : "white", color: on ? "primary.main" : "#475569", cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13.5, px: 1.5, height: 38, borderRadius: "12px", display: "flex", alignItems: "center", gap: 0.75, transition: "all .2s" }}
                        >
                          <Box sx={{ width: 16, height: 16, borderRadius: "5px", border: "2px solid", borderColor: on ? "primary.main" : "#cbd5e1", bgcolor: on ? "primary.main" : "transparent", display: "grid", placeItems: "center", transition: "all .2s" }}>
                            {on && <Box component="svg" viewBox="0 0 24 24" sx={{ width: 12, height: 12, fill: "none", stroke: "white", strokeWidth: 3.5 }}><path d="M5 12.5l4.5 4.5L19 7.5" /></Box>}
                          </Box>
                          {r.label}
                          <Box component="span" sx={{ fontSize: 11.5, opacity: 0.7 }}>{reach[r.key] ?? 0}</Box>
                        </Box>
                      );
                    })}
                  </Stack>
                ) : (
                  <TextField select fullWidth size="small" label="Class" value={classId} onChange={(e) => setClassId(e.target.value)} sx={{ "& .MuiOutlinedInput-root": { borderRadius: "12px", bgcolor: "white" } }}>
                    {classes.map((c) => (
                      <MenuItem key={c.id} value={c.id}>
                        {c.name}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              </Box>
            </Box>
            <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value.slice(0, 120))} placeholder="e.g. Holiday on Monday" sx={{ "& .MuiOutlinedInput-root": { borderRadius: "12px", bgcolor: "white" } }} />
            <TextField
              label="Notice"
              multiline
              minRows={4}
              value={body}
              onChange={(e) => setBody(e.target.value.slice(0, 2000))}
              helperText={`${body.length} / 2000`}
              sx={{ "& .MuiOutlinedInput-root": { borderRadius: "12px", bgcolor: "white" } }}
            />
            <Stack direction="row" alignItems="center" justifyContent="space-between">
              <Stack direction="row" alignItems="center">
                <Switch checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
                <Box>
                  <Typography sx={{ fontWeight: 700, fontSize: 14 }}>Pin to top</Typography>
                  <Typography sx={{ fontSize: 12, color: "text.secondary" }}>Stays first in the app&apos;s notices</Typography>
                </Box>
              </Stack>
              <Button variant="contained" size="large" startIcon={<SendIcon />} disabled={!ready} onClick={() => void send()} sx={{ borderRadius: "14px", fontWeight: 800, px: 3, boxShadow: ready ? "0 10px 24px rgba(26,79,176,.3)" : "none" }}>
                Send{people ? ` to ${people}` : ""}
              </Button>
            </Stack>
          </Stack>

          {/* What the phone shows */}
          <Box sx={{ display: { xs: "none", md: "block" } }}>
            <Typography sx={{ ...label, mb: 1 }}>On their phone</Typography>
            <Box sx={{ borderRadius: "30px", p: 1.25, pt: 3, height: 330, background: "linear-gradient(160deg,#0f2350,#2a4f9c 60%,#6b8fe0)", boxShadow: "inset 0 0 0 6px #0b1430, 0 14px 30px rgba(13,42,92,.25)", position: "relative", overflow: "hidden" }}>
              <Box sx={{ position: "absolute", top: 8, left: "50%", transform: "translateX(-50%)", width: 60, height: 6, borderRadius: 3, bgcolor: "#0b1430" }} />
              <Typography sx={{ color: "white", textAlign: "center", fontWeight: 300, fontSize: 38, mt: 1 }}>
                {new Date().toLocaleTimeString("en-PK", { hour: "numeric", minute: "2-digit", hour12: false })}
              </Typography>
              <Box sx={{ mt: 2, p: 1.25, borderRadius: "16px", bgcolor: "rgba(255,255,255,.78)", backdropFilter: "blur(10px)", transition: "all .3s", opacity: title || body ? 1 : 0.55 }}>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.5 }}>
                  <Box sx={{ width: 16, height: 16, borderRadius: "5px", bgcolor: "#1a4fb0" }} />
                  <Typography sx={{ fontSize: 10.5, fontWeight: 700, color: "#475569", flex: 1 }}>CAMPUSLY</Typography>
                  <Typography sx={{ fontSize: 10, color: "#64748b" }}>now</Typography>
                </Stack>
                <Typography sx={{ fontSize: 13, fontWeight: 800, color: "#0f172a", lineHeight: 1.3 }} noWrap>
                  {title || "Notice title"}
                </Typography>
                <Typography sx={{ fontSize: 12, color: "#334155", display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                  {body || "The notice text shows here."}
                </Typography>
              </Box>
            </Box>
          </Box>
        </Box>
      )}
    </GlassDialog>
  );
}
