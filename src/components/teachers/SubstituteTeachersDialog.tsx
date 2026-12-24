"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { Delete, SwapHoriz } from "@mui/icons-material";
import { toast } from "sonner";

interface SectionOption {
  id: string;
  name: string;
  class: { id: string; name: string; displayOrder?: number };
  classTeacher?: { id: string; firstName: string; lastName: string } | null;
}
interface TeacherOption {
  id: string;
  firstName: string;
  lastName: string;
  employeeId?: string;
}
interface Substitute {
  id: string;
  date: string;
  reason: string | null;
  section: { id: string; name: string; class: { id: string; name: string } };
  teacher: { id: string; firstName: string; lastName: string };
  absentTeacher: { id: string; firstName: string; lastName: string } | null;
}

const pkToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
const nameOf = (t?: { firstName: string; lastName: string } | null) => (t ? `${t.firstName} ${t.lastName}`.trim() : "");
const label = (s: SectionOption) => `${s.class.name} - ${s.name}`;
const showDate = (d: string) =>
  new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

/**
 * When a class teacher is absent, the office picks another teacher for that class
 * and day. On that day the substitute can mark the class's attendance (web app,
 * desktop app and the teacher's mobile app).
 */
export default function SubstituteTeachersDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [list, setList] = useState<Substitute[]>([]);
  const [date, setDate] = useState(pkToday());
  const [section, setSection] = useState<SectionOption | null>(null);
  const [teacher, setTeacher] = useState<TeacherOption | null>(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const loadList = useCallback(async () => {
    const r = await fetch("/api/substitutes");
    if (r.ok) setList((await r.json()).data ?? []);
  }, []);

  useEffect(() => {
    if (!open) return;
    setDate(pkToday());
    setSection(null);
    setTeacher(null);
    setReason("");
    (async () => {
      const [s, t] = await Promise.all([fetch("/api/sections"), fetch("/api/teachers?limit=500&status=active")]);
      if (s.ok) setSections(((await s.json()).sections ?? []).filter((x: SectionOption) => x.classTeacher));
      if (t.ok) setTeachers((await t.json()).teachers ?? []);
    })();
    loadList();
  }, [open, loadList]);

  // Not the class teacher of the chosen section
  const teacherOptions = useMemo(
    () => teachers.filter((t) => t.id !== section?.classTeacher?.id),
    [teachers, section]
  );
  const existing = list.find((x) => x.section.id === section?.id && x.date.slice(0, 10) === date);

  const save = async () => {
    if (!section || !teacher || !date) {
      toast.error("Choose the date, the class and the substitute teacher");
      return;
    }
    setSaving(true);
    try {
      const r = await fetch("/api/substitutes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sectionId: section.id, teacherId: teacher.id, date, reason }),
      });
      const d = await r.json();
      if (!r.ok) {
        toast.error(d.error || "Could not save the substitute teacher");
        return;
      }
      toast.success(`${nameOf(teacher)} will take ${label(section)} on ${showDate(date)}`);
      setSection(null);
      setTeacher(null);
      setReason("");
      loadList();
    } finally {
      setSaving(false);
    }
  };

  const remove = async (s: Substitute) => {
    const r = await fetch(`/api/substitutes?id=${encodeURIComponent(s.id)}`, { method: "DELETE" });
    if (r.ok) {
      toast.success("Substitute cancelled");
      loadList();
    } else toast.error("Could not cancel the substitute");
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <SwapHoriz color="primary" /> Substitute teachers
      </DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          When a class teacher is absent, choose another teacher for that class and day. On that day only, the substitute
          can mark the class&apos;s attendance in the app.
        </Typography>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 3 }}>
            <TextField
              type="date"
              label="Day"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              fullWidth
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: pkToday() } }}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4.5 }}>
            <Autocomplete
              options={sections}
              value={section}
              onChange={(_, v) => {
                setSection(v);
                if (v && teacher?.id === v.classTeacher?.id) setTeacher(null);
              }}
              getOptionLabel={label}
              isOptionEqualToValue={(a, b) => a.id === b.id}
              renderOption={(props, o) => (
                <li {...props} key={o.id}>
                  <Box>
                    <Typography variant="body2" fontWeight={600}>{label(o)}</Typography>
                    <Typography variant="caption" color="text.secondary">Class teacher: {nameOf(o.classTeacher)}</Typography>
                  </Box>
                </li>
              )}
              renderInput={(p) => <TextField {...p} label="Class" placeholder="Class whose teacher is absent" />}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4.5 }}>
            <Autocomplete
              options={teacherOptions}
              value={teacher}
              onChange={(_, v) => setTeacher(v)}
              getOptionLabel={(t) => nameOf(t)}
              isOptionEqualToValue={(a, b) => a.id === b.id}
              disabled={!section}
              renderInput={(p) => <TextField {...p} label="Substitute teacher" placeholder={section ? "Who will take the class" : "Choose the class first"} />}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 9 }}>
            <TextField label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} fullWidth placeholder="e.g. On sick leave" />
          </Grid>
          <Grid size={{ xs: 12, sm: 3 }} sx={{ display: "flex" }}>
            <Button variant="contained" onClick={save} disabled={saving || !section || !teacher} fullWidth>
              {existing ? "Change substitute" : "Set substitute"}
            </Button>
          </Grid>
        </Grid>
        {section && (
          <Alert severity="info" sx={{ mt: 2 }}>
            {nameOf(section.classTeacher)} is the class teacher of {label(section)}.
            {existing ? ` ${nameOf(existing.teacher)} is already set for this day; saving replaces them.` : ""}
          </Alert>
        )}
        {sections.length === 0 && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            No class has a class teacher yet. Set class teachers on the Sections page first.
          </Alert>
        )}

        <Typography variant="subtitle2" fontWeight={700} sx={{ mt: 3, mb: 1 }}>
          Today and coming days
        </Typography>
        {list.length === 0 ? (
          <Typography variant="body2" color="text.secondary">No substitute teachers set.</Typography>
        ) : (
          <Stack spacing={1}>
            {list.map((s) => (
              <Box
                key={s.id}
                sx={{ display: "flex", alignItems: "center", gap: 1.5, p: 1.25, border: 1, borderColor: "divider", borderRadius: 2 }}
              >
                <Chip size="small" label={showDate(s.date)} color={s.date.slice(0, 10) === pkToday() ? "primary" : "default"} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" fontWeight={600}>
                    {s.section.class.name} - {s.section.name}: {nameOf(s.teacher)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {s.absentTeacher ? `In place of ${nameOf(s.absentTeacher)}` : ""}
                    {s.reason ? ` · ${s.reason}` : ""}
                  </Typography>
                </Box>
                <Tooltip title="Cancel">
                  <IconButton size="small" onClick={() => remove(s)}>
                    <Delete fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>
            ))}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
