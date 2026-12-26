"use client";
// "Add to the calendar" in a glass dialog: the kind (holiday, event, exam, meeting),
// title, from and to, details, then an animated save.
import { useEffect, useState } from "react";
import { Box, Button, Stack, TextField, Typography } from "@mui/material";
import { Event as EventIcon } from "@mui/icons-material";
import { toast } from "sonner";
import { GlassDialog, SendAnimation, label } from "./glass";
import { EVENT_TYPES, saveNotice } from "./types";

export default function EventComposer({ open, onClose, onSaved, date }: { open: boolean; onClose: () => void; onSaved: () => void; date: string }) {
  const [type, setType] = useState("HOLIDAY");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [start, setStart] = useState(date);
  const [end, setEnd] = useState(date);
  const [phase, setPhase] = useState<"form" | "sending" | "sent">("form");
  useEffect(() => {
    if (open) {
      setPhase("form");
      setStart(date);
      setEnd(date);
    }
  }, [open, date]);
  const t = EVENT_TYPES.find((x) => x.key === type)!;

  const save = async () => {
    setPhase("sending");
    const started = Date.now();
    const err = await saveNotice({ kind: "event", type, title, details, startDate: start, endDate: end < start ? start : end });
    await new Promise((r) => setTimeout(r, Math.max(0, 700 - (Date.now() - started))));
    if (err) {
      setPhase("form");
      toast.error(err);
      return;
    }
    setPhase("sent");
    onSaved();
    setTimeout(() => {
      setTitle("");
      setDetails("");
      onClose();
    }, 1100);
  };
  const field = { "& .MuiOutlinedInput-root": { borderRadius: "12px", bgcolor: "white" } };

  return (
    <GlassDialog open={open} onClose={onClose} locked={phase !== "form"} icon={<EventIcon />} title="Add to the school calendar" subtitle="Shows on the app's calendar for everyone" color={t.color}>
      {phase !== "form" ? (
        <SendAnimation state={phase} sendingText="Adding..." sentText="Added to the calendar" />
      ) : (
        <Stack spacing={2.25}>
          <Box>
            <Typography sx={{ ...label, mb: 1 }}>Kind</Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 1 }}>
              {EVENT_TYPES.map((x) => {
                const on = type === x.key;
                return (
                  <Box
                    key={x.key}
                    component="button"
                    onClick={() => setType(x.key)}
                    sx={{ border: "1.5px solid", borderColor: on ? x.color : "transparent", bgcolor: on ? x.color : x.bg, color: on ? "white" : x.color, cursor: "pointer", fontFamily: "inherit", fontWeight: 800, fontSize: 13.5, height: 42, borderRadius: "12px", transition: "all .2s", transform: on ? "translateY(-1px)" : "none", boxShadow: on ? `0 8px 18px ${x.color}44` : "none" }}
                  >
                    {x.label}
                  </Box>
                );
              })}
            </Box>
          </Box>
          <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value.slice(0, 120))} placeholder="e.g. Quaid-e-Azam Day" sx={field} autoFocus />
          <Stack direction="row" spacing={2}>
            <TextField fullWidth type="date" label="From" value={start} onChange={(e) => setStart(e.target.value)} InputLabelProps={{ shrink: true }} sx={field} />
            <TextField fullWidth type="date" label="To" value={end < start ? start : end} onChange={(e) => setEnd(e.target.value)} InputLabelProps={{ shrink: true }} inputProps={{ min: start }} sx={field} />
          </Stack>
          <TextField label="Details (optional)" value={details} onChange={(e) => setDetails(e.target.value.slice(0, 300))} sx={field} />
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="caption" color="text.secondary">
              Exam date sheets appear on the calendar by themselves.
            </Typography>
            <Button variant="contained" size="large" startIcon={<EventIcon />} disabled={title.trim().length < 2 || !start} onClick={() => void save()} sx={{ borderRadius: "14px", fontWeight: 800, px: 3, bgcolor: t.color, "&:hover": { bgcolor: t.color, filter: "brightness(.95)" } }}>
              Add {t.label.toLowerCase()}
            </Button>
          </Stack>
        </Stack>
      )}
    </GlassDialog>
  );
}
