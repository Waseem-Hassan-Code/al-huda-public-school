"use client";

// Date sheet of one class's exam: papers with date, time, marks and room.
// A room can be set for the whole class or for each section.

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Collapse,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from "@mui/material";
import {
  Add as AddIcon,
  ContentCopy as CopyIcon,
  DeleteOutline as DeleteIcon,
  MeetingRoom as RoomIcon,
  Save as SaveIcon,
} from "@mui/icons-material";
import { toast } from "sonner";

export interface Paper {
  subjectId: string;
  subjectName: string;
  examDate: string;
  startTime: string;
  endTime: string;
  totalMarks: number;
  passingMarks: number;
  venue: string;
  sectionVenues: Record<string, string>;
  marksEntered?: number;
}

interface Sheet {
  exam: { id: string; name: string; isPublished: boolean; classId: string; className: string };
  sections: { id: string; name: string }[];
  subjects: { id: string; name: string; totalMarks: number; passingMarks: number }[];
  papers: Paper[];
}

const nice = (ymd: string) =>
  ymd ? new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) : "";

export default function DateSheetEditor({
  examId,
  otherExamIds,
  canEdit,
  onSaved,
}: {
  examId: string;
  otherExamIds: string[];
  canEdit: boolean;
  onSaved: () => void;
}) {
  const theme = useTheme();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const load = useCallback(async () => {
    setSheet(null);
    const res = await fetch(`/api/exams/${examId}/datesheet`);
    if (!res.ok) return toast.error("Could not load the date sheet");
    const d: Sheet = await res.json();
    setSheet(d);
    setPapers(d.papers);
    setDirty(false);
  }, [examId]);

  useEffect(() => {
    load();
  }, [load]);

  const edit = (id: string, patch: Partial<Paper>) => {
    setPapers((rows) => rows.map((p) => (p.subjectId === id ? { ...p, ...patch } : p)));
    setDirty(true);
  };

  const body = (rows: Paper[]) =>
    JSON.stringify({
      papers: rows.map(({ subjectId, examDate, startTime, endTime, totalMarks, passingMarks, venue, sectionVenues }) => ({
        subjectId,
        examDate,
        startTime,
        endTime,
        totalMarks,
        passingMarks,
        venue,
        sectionVenues,
      })),
    });

  const save = async () => {
    for (const p of papers) {
      if (!p.examDate || !p.startTime || !p.endTime) return toast.error(`${p.subjectName}: choose the date and time`);
      if (p.endTime <= p.startTime) return toast.error(`${p.subjectName}: the paper must end after it starts`);
      if (p.passingMarks > p.totalMarks) return toast.error(`${p.subjectName}: passing marks can't be more than the total`);
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/exams/${examId}/datesheet`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: body(papers) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not save");
      toast.success("Date sheet saved");
      setDirty(false);
      onSaved();
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  // Same dates and times for the same subjects in the other classes of this exam
  const copyToOthers = async () => {
    if (!otherExamIds.length) return;
    setSaving(true);
    let done = 0;
    try {
      for (const id of otherExamIds) {
        const res = await fetch(`/api/exams/${id}/datesheet`);
        if (!res.ok) continue;
        const other: Sheet = await res.json();
        const has = new Set(other.subjects.map((s) => s.id));
        const rows = new Map(other.papers.map((p) => [p.subjectId, p]));
        for (const p of papers) {
          if (!has.has(p.subjectId)) continue;
          const old = rows.get(p.subjectId);
          rows.set(p.subjectId, { ...p, venue: old?.venue ?? "", sectionVenues: old?.sectionVenues ?? {} });
        }
        const put = await fetch(`/api/exams/${id}/datesheet`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: body([...rows.values()]) });
        if (put.ok) done++;
      }
      toast.success(`Dates copied to ${done} other class${done === 1 ? "" : "es"} (their rooms are kept)`);
      onSaved();
    } finally {
      setSaving(false);
    }
  };

  if (!sheet)
    return (
      <Box sx={{ py: 6, textAlign: "center" }}>
        <CircularProgress size={28} />
      </Box>
    );

  const missing = sheet.subjects.filter((s) => !papers.some((p) => p.subjectId === s.id));
  const sorted = [...papers].sort((a, b) => a.examDate.localeCompare(b.examDate) || a.startTime.localeCompare(b.startTime));

  return (
    <Box>
      {!canEdit && (
        <Alert severity="info" sx={{ mb: 2, borderRadius: 3 }}>
          You can view the date sheet. Ask the office to change it.
        </Alert>
      )}
      {papers.length === 0 && (
        <Alert severity="warning" sx={{ mb: 2, borderRadius: 3 }}>
          No papers yet. Add the subjects below.
        </Alert>
      )}
      <Stack spacing={1}>
        {sorted.map((p) => {
          const sectionRooms = Object.values(p.sectionVenues).filter(Boolean).length;
          return (
            <Box key={p.subjectId} sx={{ borderRadius: 3, border: 1, borderColor: "divider", bgcolor: "background.paper", overflow: "hidden" }}>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr 1fr", md: "minmax(150px,1.2fr) 165px 135px 135px 80px 80px minmax(130px,1fr) 72px" },
                  gap: 1.25,
                  p: 1.5,
                  alignItems: "center",
                }}
              >
                <Box sx={{ gridColumn: { xs: "1 / -1", md: "auto" }, minWidth: 0 }}>
                  <Typography fontWeight={700} variant="body2" noWrap>
                    {p.subjectName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {nice(p.examDate)}
                    {p.marksEntered ? `, ${p.marksEntered} marked` : ""}
                  </Typography>
                </Box>
                <TextField size="small" type="date" label="Date" value={p.examDate} disabled={!canEdit} onChange={(e) => edit(p.subjectId, { examDate: e.target.value })} InputLabelProps={{ shrink: true }} />
                <TextField size="small" type="time" label="Starts" value={p.startTime} disabled={!canEdit} onChange={(e) => edit(p.subjectId, { startTime: e.target.value })} InputLabelProps={{ shrink: true }} />
                <TextField size="small" type="time" label="Ends" value={p.endTime} disabled={!canEdit} onChange={(e) => edit(p.subjectId, { endTime: e.target.value })} InputLabelProps={{ shrink: true }} />
                <TextField size="small" type="number" label="Total" value={p.totalMarks} disabled={!canEdit || !!p.marksEntered} onChange={(e) => edit(p.subjectId, { totalMarks: Number(e.target.value) })} />
                <TextField size="small" type="number" label="Pass" value={p.passingMarks} disabled={!canEdit} onChange={(e) => edit(p.subjectId, { passingMarks: Number(e.target.value) })} />
                <TextField size="small" label="Room" value={p.venue} disabled={!canEdit} onChange={(e) => edit(p.subjectId, { venue: e.target.value })} placeholder="Own classroom" />
                <Stack direction="row" justifyContent="flex-end">
                  {sheet.sections.length > 1 && (
                    <Tooltip title="A different room for each section">
                      <IconButton size="small" color={sectionRooms ? "primary" : "default"} onClick={() => setOpen(open === p.subjectId ? null : p.subjectId)}>
                        <RoomIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  {canEdit && (
                    <Tooltip title={p.marksEntered ? "Marks are entered for this paper" : "Remove paper"}>
                      <span>
                        <IconButton
                          size="small"
                          disabled={!!p.marksEntered}
                          onClick={() => {
                            setPapers((rows) => rows.filter((x) => x.subjectId !== p.subjectId));
                            setDirty(true);
                          }}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  )}
                </Stack>
              </Box>
              <Collapse in={open === p.subjectId}>
                <Box sx={{ px: 1.5, pb: 1.5, pt: 0.5, bgcolor: alpha(theme.palette.primary.main, 0.03), display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" }, gap: 1.25 }}>
                  {sheet.sections.map((s) => (
                    <TextField
                      key={s.id}
                      size="small"
                      label={`Section ${s.name}`}
                      value={p.sectionVenues[s.id] ?? ""}
                      disabled={!canEdit}
                      placeholder={p.venue || "Same as class"}
                      onChange={(e) => edit(p.subjectId, { sectionVenues: { ...p.sectionVenues, [s.id]: e.target.value } })}
                    />
                  ))}
                </Box>
              </Collapse>
            </Box>
          );
        })}
      </Stack>

      {canEdit && missing.length > 0 && (
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 2 }}>
          <TextField
            select
            size="small"
            label="Add a paper"
            value=""
            sx={{ minWidth: 220 }}
            onChange={(e) => {
              const s = sheet.subjects.find((x) => x.id === e.target.value);
              if (!s) return;
              const last = sorted[sorted.length - 1];
              setPapers((rows) => [
                ...rows,
                {
                  subjectId: s.id,
                  subjectName: s.name,
                  examDate: last?.examDate ?? new Date().toISOString().slice(0, 10),
                  startTime: last?.startTime ?? "09:00",
                  endTime: last?.endTime ?? "12:00",
                  totalMarks: s.totalMarks || 100,
                  passingMarks: s.passingMarks || 33,
                  venue: last?.venue ?? "",
                  sectionVenues: {},
                },
              ]);
              setDirty(true);
            }}
          >
            {missing.map((s) => (
              <MenuItem key={s.id} value={s.id}>
                {s.name}
              </MenuItem>
            ))}
          </TextField>
          <AddIcon color="action" />
        </Stack>
      )}

      {canEdit && (
        <Stack direction="row" spacing={1.5} justifyContent="flex-end" sx={{ mt: 2.5 }}>
          {otherExamIds.length > 0 && (
            <Button startIcon={<CopyIcon />} onClick={copyToOthers} disabled={saving || dirty}>
              Copy dates to the other {otherExamIds.length} class{otherExamIds.length === 1 ? "" : "es"}
            </Button>
          )}
          <Button variant="contained" startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />} onClick={save} disabled={saving || !dirty} sx={{ borderRadius: 2.5 }}>
            Save date sheet
          </Button>
        </Stack>
      )}
    </Box>
  );
}
