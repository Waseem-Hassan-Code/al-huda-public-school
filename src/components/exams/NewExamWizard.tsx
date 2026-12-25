"use client";

// Step by step: make one exam (e.g. "Mid Term 2026") for many classes at once,
// with one date sheet (papers only go to the classes that study that subject)
// and the room each class sits in.

import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  IconButton,
  InputAdornment,
  Stack,
  Step,
  StepLabel,
  Stepper,
  TextField,
  Tooltip,
  Typography,
  alpha,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import {
  AutoFixHigh as AutoIcon,
  CheckCircle as CheckIcon,
  Close as CloseIcon,
  MeetingRoom as RoomIcon,
} from "@mui/icons-material";
import { toast } from "sonner";

export const EXAM_TYPES: { value: string; label: string; hint: string }[] = [
  { value: "MID_TERM", label: "Mid term", hint: "Middle of the session" },
  { value: "FINAL_TERM", label: "Final term", hint: "End of the session" },
  { value: "MONTHLY_TEST", label: "Monthly test", hint: "Once a month" },
  { value: "WEEKLY_TEST", label: "Weekly test", hint: "Short weekly test" },
  { value: "SURPRISE_TEST", label: "Surprise test", hint: "Unannounced" },
  { value: "PRACTICAL", label: "Practical", hint: "Lab or practical" },
  { value: "ASSIGNMENT", label: "Assignment", hint: "Marked work" },
  { value: "PROJECT", label: "Project", hint: "Project work" },
];

interface ClassOption {
  id: string;
  name: string;
  sections: { id: string; name: string }[];
  subjects: { id: string; name: string; code?: string }[];
  _count?: { students: number };
}

interface PaperRow {
  subjectId: string;
  name: string;
  include: boolean;
  examDate: string;
  startTime: string;
  endTime: string;
  totalMarks: number;
  passingMarks: number;
}

const STEPS = ["Exam", "Classes", "Date sheet", "Rooms and review"];

const todayYmd = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Date arithmetic on YYYY-MM-DD in UTC, so the computer's time zone never shifts the day */
function addDays(ymd: string, n: number) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const weekday = (ymd: string) => new Date(`${ymd}T00:00:00Z`).getUTCDay();

const nice = (ymd: string) =>
  ymd ? new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) : "";

export default function NewExamWizard({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const theme = useTheme();
  const small = useMediaQuery(theme.breakpoints.down("md"));
  const [step, setStep] = useState(0);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [examType, setExamType] = useState("MID_TERM");
  const [remarks, setRemarks] = useState("");
  const [classIds, setClassIds] = useState<string[]>([]);
  const [papers, setPapers] = useState<PaperRow[]>([]);
  const [venues, setVenues] = useState<Record<string, string>>({});
  const [firstDay, setFirstDay] = useState(todayYmd());
  const [skipSunday, setSkipSunday] = useState(true);

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setName("");
    setExamType("MID_TERM");
    setRemarks("");
    setClassIds([]);
    setPapers([]);
    setVenues({});
    setFirstDay(addDays(todayYmd(), 7));
    setLoadingClasses(true);
    fetch("/api/classes?includeSection=true&limit=100")
      .then((r) => (r.ok ? r.json() : { classes: [] }))
      .then((d) => setClasses(d.classes ?? []))
      .catch(() => setClasses([]))
      .finally(() => setLoadingClasses(false));
  }, [open]);

  // Subjects of the chosen classes, with how many of them study each
  const subjectUse = useMemo(() => {
    const map = new Map<string, { name: string; classes: string[] }>();
    for (const c of classes.filter((x) => classIds.includes(x.id))) {
      for (const s of c.subjects) {
        const cur = map.get(s.id) ?? { name: s.name, classes: [] };
        cur.classes.push(c.name);
        map.set(s.id, cur);
      }
    }
    return map;
  }, [classes, classIds]);

  // Keep the paper rows in step with the subjects of the chosen classes
  useEffect(() => {
    setPapers((old) => {
      const rows: PaperRow[] = [];
      // New subjects (from a class chosen later) continue after the last paper
      const last = old.map((p) => p.examDate).sort().pop();
      let day = last && last >= firstDay ? addDays(last, 1) : firstDay;
      for (const [subjectId, s] of [...subjectUse.entries()].sort((a, b) => b[1].classes.length - a[1].classes.length || a[1].name.localeCompare(b[1].name))) {
        const had = old.find((p) => p.subjectId === subjectId);
        if (had) rows.push(had);
        else {
          while (weekday(day) === 0) day = addDays(day, 1);
          rows.push({ subjectId, name: s.name, include: true, examDate: day, startTime: "09:00", endTime: "12:00", totalMarks: 100, passingMarks: 33 });
          day = addDays(day, 1);
        }
      }
      return rows;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subjectUse]);

  const autoDates = () => {
    let day = firstDay;
    setPapers((rows) =>
      rows.map((p) => {
        if (!p.include) return p;
        while (skipSunday && weekday(day) === 0) day = addDays(day, 1);
        const row = { ...p, examDate: day };
        day = addDays(day, 1);
        return row;
      })
    );
  };

  const setPaper = (id: string, patch: Partial<PaperRow>) => setPapers((rows) => rows.map((p) => (p.subjectId === id ? { ...p, ...patch } : p)));
  const setAll = (patch: Partial<PaperRow>) => setPapers((rows) => rows.map((p) => (p.include ? { ...p, ...patch } : p)));

  const chosen = papers.filter((p) => p.include);
  const clash = useMemo(() => {
    // Two papers of the same class on the same day and time
    const out = new Set<string>();
    for (const c of classIds) {
      const cls = classes.find((x) => x.id === c);
      if (!cls) continue;
      const has = new Set(cls.subjects.map((s) => s.id));
      const mine = chosen.filter((p) => has.has(p.subjectId));
      for (let i = 0; i < mine.length; i++)
        for (let j = i + 1; j < mine.length; j++)
          if (mine[i].examDate === mine[j].examDate && mine[i].startTime < mine[j].endTime && mine[j].startTime < mine[i].endTime) {
            out.add(mine[i].subjectId);
            out.add(mine[j].subjectId);
          }
    }
    return out;
  }, [chosen, classIds, classes]);

  const problems = (s: number): string | null => {
    if (s === 0 && !name.trim()) return "Give the exam a name";
    if (s === 1 && classIds.length === 0) return "Choose at least one class";
    if (s === 2) {
      for (const p of chosen) {
        if (!p.examDate || !p.startTime || !p.endTime) return `${p.name}: choose the date and time`;
        if (p.endTime <= p.startTime) return `${p.name}: the paper must end after it starts`;
        if (!(p.totalMarks > 0)) return `${p.name}: total marks must be more than 0`;
        if (p.passingMarks < 0 || p.passingMarks > p.totalMarks) return `${p.name}: passing marks can't be more than the total`;
      }
    }
    return null;
  };

  const next = () => {
    const p = problems(step);
    if (p) return toast.error(p);
    setStep((s) => s + 1);
  };

  const create = async () => {
    for (let s = 0; s < 3; s++) {
      const p = problems(s);
      if (p) {
        setStep(s);
        return toast.error(p);
      }
    }
    setSaving(true);
    try {
      const res = await fetch("/api/exams/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          examType,
          remarks,
          classIds,
          venues,
          papers: chosen.map(({ subjectId, examDate, startTime, endTime, totalMarks, passingMarks }) => ({ subjectId, examDate, startTime, endTime, totalMarks, passingMarks })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create the exam");
      toast.success(`${name.trim()} created for ${data.exams} class${data.exams === 1 ? "" : "es"}`);
      onCreated();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create the exam");
    } finally {
      setSaving(false);
    }
  };

  const year = new Date().getFullYear();
  const typeLabel = EXAM_TYPES.find((t) => t.value === examType)?.label ?? "";
  const suggestions = [`${typeLabel} ${year}`, `${typeLabel} ${new Date().toLocaleString("en-GB", { month: "long" })} ${year}`];

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} fullScreen={small} maxWidth="lg" fullWidth PaperProps={{ sx: { borderRadius: small ? 0 : 4, minHeight: small ? undefined : "82vh" } }}>
      <Box sx={{ px: { xs: 2, md: 4 }, pt: 3, pb: 2, borderBottom: 1, borderColor: "divider" }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2.5 }}>
          <Box>
            <Typography variant="h5" fontWeight={800}>
              New exam
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Make one exam for as many classes as you like. Each class gets its own copy with its own subjects.
            </Typography>
          </Box>
          <IconButton onClick={onClose} disabled={saving}>
            <CloseIcon />
          </IconButton>
        </Stack>
        <Stepper activeStep={step} alternativeLabel={!small}>
          {STEPS.map((s, i) => (
            <Step key={s} completed={i < step}>
              <StepLabel sx={{ cursor: i < step ? "pointer" : "default" }} onClick={() => i < step && setStep(i)}>
                {s}
              </StepLabel>
            </Step>
          ))}
        </Stepper>
      </Box>

      <DialogContent sx={{ px: { xs: 2, md: 4 }, py: 3, bgcolor: alpha(theme.palette.primary.main, 0.015) }}>
        {/* 1. The exam */}
        {step === 0 && (
          <Stack spacing={3} sx={{ maxWidth: 760, mx: "auto" }}>
            <Box>
              <Typography fontWeight={700} sx={{ mb: 1.5 }}>
                What kind of exam is it?
              </Typography>
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(4, 1fr)" }, gap: 1.5 }}>
                {EXAM_TYPES.map((t) => {
                  const on = t.value === examType;
                  return (
                    <Box
                      key={t.value}
                      onClick={() => setExamType(t.value)}
                      sx={{
                        p: 1.75,
                        borderRadius: 3,
                        cursor: "pointer",
                        border: 2,
                        borderColor: on ? "primary.main" : "divider",
                        bgcolor: on ? alpha(theme.palette.primary.main, 0.06) : "background.paper",
                        transition: "all .15s",
                        "&:hover": { borderColor: "primary.light" },
                      }}
                    >
                      <Typography fontWeight={700} variant="body2">
                        {t.label}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {t.hint}
                      </Typography>
                    </Box>
                  );
                })}
              </Box>
            </Box>
            <Box>
              <TextField fullWidth label="Exam name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Mid Term 2026" autoFocus />
              <Stack direction="row" spacing={1} sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
                {suggestions.map((s) => (
                  <Chip key={s} label={s} size="small" variant="outlined" onClick={() => setName(s)} />
                ))}
              </Stack>
            </Box>
            <TextField fullWidth label="Note for staff (optional)" value={remarks} onChange={(e) => setRemarks(e.target.value)} multiline minRows={2} />
          </Stack>
        )}

        {/* 2. Classes */}
        {step === 1 && (
          <Box sx={{ maxWidth: 900, mx: "auto" }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
              <Typography fontWeight={700}>Which classes sit this exam?</Typography>
              <Stack direction="row" spacing={1}>
                <Button size="small" onClick={() => setClassIds(classes.map((c) => c.id))}>
                  Select all
                </Button>
                <Button size="small" color="inherit" onClick={() => setClassIds([])}>
                  Clear
                </Button>
              </Stack>
            </Stack>
            {loadingClasses ? (
              <Box sx={{ py: 6, textAlign: "center" }}>
                <CircularProgress size={28} />
              </Box>
            ) : (
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(3, 1fr)", md: "repeat(4, 1fr)" }, gap: 1.5 }}>
                {classes.map((c) => {
                  const on = classIds.includes(c.id);
                  return (
                    <Box
                      key={c.id}
                      onClick={() => setClassIds((ids) => (on ? ids.filter((x) => x !== c.id) : [...ids, c.id]))}
                      sx={{
                        p: 1.75,
                        borderRadius: 3,
                        cursor: "pointer",
                        border: 2,
                        borderColor: on ? "primary.main" : "divider",
                        bgcolor: on ? alpha(theme.palette.primary.main, 0.06) : "background.paper",
                        display: "flex",
                        gap: 1,
                        alignItems: "flex-start",
                        transition: "all .15s",
                      }}
                    >
                      <Checkbox checked={on} size="small" sx={{ p: 0, mt: 0.25 }} />
                      <Box sx={{ minWidth: 0 }}>
                        <Typography fontWeight={700} variant="body2" noWrap>
                          {c.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" component="div">
                          {c._count?.students ?? 0} students, {c.subjects.length} subjects
                        </Typography>
                        {c.sections.length > 1 && (
                          <Typography variant="caption" color="text.secondary">
                            Sections {c.sections.map((s) => s.name).join(", ")}
                          </Typography>
                        )}
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            )}
            {classIds.length > 0 && (
              <Alert severity="info" sx={{ mt: 2, borderRadius: 3 }}>
                {classIds.length} class{classIds.length === 1 ? "" : "es"} chosen with {subjectUse.size} different subjects. Next, set one date sheet for all of them.
              </Alert>
            )}
          </Box>
        )}

        {/* 3. Date sheet */}
        {step === 2 && (
          <Box>
            <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} alignItems={{ md: "center" }} sx={{ mb: 2 }}>
              <TextField size="small" type="date" label="First paper on" value={firstDay} onChange={(e) => setFirstDay(e.target.value)} InputLabelProps={{ shrink: true }} />
              <Chip label="Skip Sundays" color={skipSunday ? "primary" : "default"} variant={skipSunday ? "filled" : "outlined"} onClick={() => setSkipSunday((v) => !v)} />
              <Button startIcon={<AutoIcon />} variant="outlined" onClick={autoDates}>
                One paper a day
              </Button>
              <Box sx={{ flex: 1 }} />
              <TextField size="small" type="time" label="All start" InputLabelProps={{ shrink: true }} onChange={(e) => e.target.value && setAll({ startTime: e.target.value })} sx={{ width: 130 }} />
              <TextField size="small" type="time" label="All end" InputLabelProps={{ shrink: true }} onChange={(e) => e.target.value && setAll({ endTime: e.target.value })} sx={{ width: 130 }} />
              <TextField size="small" type="number" label="All total" onChange={(e) => Number(e.target.value) > 0 && setAll({ totalMarks: Number(e.target.value) })} sx={{ width: 110 }} />
            </Stack>
            {papers.length === 0 ? (
              <Alert severity="warning" sx={{ borderRadius: 3 }}>
                The chosen classes have no subjects yet. You can still create the exam and add papers later.
              </Alert>
            ) : (
              <Stack spacing={1}>
                {papers.map((p) => {
                  const use = subjectUse.get(p.subjectId);
                  const bad = clash.has(p.subjectId) && p.include;
                  return (
                    <Box
                      key={p.subjectId}
                      sx={{
                        display: "grid",
                        gridTemplateColumns: { xs: "1fr", md: "minmax(170px, 1.3fr) 165px 135px 135px 90px 90px" },
                        gap: 1.25,
                        alignItems: "center",
                        p: 1.5,
                        borderRadius: 3,
                        border: 1,
                        borderColor: bad ? "warning.main" : "divider",
                        bgcolor: p.include ? "background.paper" : alpha(theme.palette.text.primary, 0.03),
                        opacity: p.include ? 1 : 0.6,
                      }}
                    >
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                        <Checkbox checked={p.include} onChange={(e) => setPaper(p.subjectId, { include: e.target.checked })} size="small" />
                        <Box sx={{ minWidth: 0 }}>
                          <Typography fontWeight={700} variant="body2" noWrap>
                            {p.name}
                          </Typography>
                          <Tooltip title={use?.classes.join(", ") ?? ""}>
                            <Typography variant="caption" color={bad ? "warning.main" : "text.secondary"} noWrap component="div">
                              {bad ? "Same time as another paper" : use && use.classes.length === classIds.length ? "All chosen classes" : `${use?.classes.length ?? 0} of ${classIds.length} classes`}
                            </Typography>
                          </Tooltip>
                        </Box>
                      </Stack>
                      <TextField size="small" type="date" label={nice(p.examDate) || "Date"} value={p.examDate} disabled={!p.include} onChange={(e) => setPaper(p.subjectId, { examDate: e.target.value })} InputLabelProps={{ shrink: true }} />
                      <TextField size="small" type="time" label="Starts" value={p.startTime} disabled={!p.include} onChange={(e) => setPaper(p.subjectId, { startTime: e.target.value })} InputLabelProps={{ shrink: true }} />
                      <TextField size="small" type="time" label="Ends" value={p.endTime} disabled={!p.include} onChange={(e) => setPaper(p.subjectId, { endTime: e.target.value })} InputLabelProps={{ shrink: true }} />
                      <TextField size="small" type="number" label="Total" value={p.totalMarks} disabled={!p.include} onChange={(e) => setPaper(p.subjectId, { totalMarks: Number(e.target.value) })} />
                      <TextField size="small" type="number" label="Pass" value={p.passingMarks} disabled={!p.include} onChange={(e) => setPaper(p.subjectId, { passingMarks: Number(e.target.value) })} />
                    </Box>
                  );
                })}
              </Stack>
            )}
          </Box>
        )}

        {/* 4. Rooms and review */}
        {step === 3 && (
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1.1fr 1fr" }, gap: 3 }}>
            <Box>
              <Typography fontWeight={700} sx={{ mb: 0.5 }}>
                Where does each class sit?
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Students see the room in the app with their paper. Leave empty if they sit in their own classroom. You can set a room per
                section or per paper later.
              </Typography>
              <Stack spacing={1.25}>
                {classes
                  .filter((c) => classIds.includes(c.id))
                  .map((c) => (
                    <TextField
                      key={c.id}
                      size="small"
                      label={c.name}
                      value={venues[c.id] ?? ""}
                      onChange={(e) => setVenues((v) => ({ ...v, [c.id]: e.target.value }))}
                      placeholder="e.g. Hall A, Room 12"
                      InputProps={{ startAdornment: <InputAdornment position="start"><RoomIcon fontSize="small" /></InputAdornment> }}
                    />
                  ))}
              </Stack>
            </Box>
            <Box sx={{ p: 2.5, borderRadius: 4, border: 1, borderColor: "divider", bgcolor: "background.paper", alignSelf: "start" }}>
              <Typography variant="overline" color="text.secondary">
                Summary
              </Typography>
              <Typography variant="h6" fontWeight={800}>
                {name || "Untitled exam"}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {typeLabel}
              </Typography>
              <Stack spacing={1}>
                <Row label="Classes" value={`${classIds.length}`} />
                <Row label="Papers" value={`${chosen.length}`} />
                {chosen.length > 0 && (
                  <Row
                    label="Dates"
                    value={`${nice([...chosen].sort((a, b) => a.examDate.localeCompare(b.examDate))[0].examDate)} to ${nice([...chosen].sort((a, b) => b.examDate.localeCompare(a.examDate))[0].examDate)}`}
                  />
                )}
                <Row label="Marks" value={`${chosen.reduce((n, p) => n + p.totalMarks, 0)} in all (when a class has every paper)`} />
              </Stack>
              <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 2 }}>
                {classes
                  .filter((c) => classIds.includes(c.id))
                  .map((c) => (
                    <Chip key={c.id} size="small" icon={<CheckIcon />} label={c.name} color="primary" variant="outlined" />
                  ))}
              </Stack>
              <Alert severity="info" sx={{ mt: 2, borderRadius: 3 }}>
                Families see the date sheet in the app straight away and get a reminder at 7 pm the evening before each paper.
                Results stay hidden until you publish them.
              </Alert>
            </Box>
          </Box>
        )}
      </DialogContent>

      <DialogActions sx={{ px: { xs: 2, md: 4 }, py: 2, borderTop: 1, borderColor: "divider" }}>
        <Button color="inherit" onClick={() => (step === 0 ? onClose() : setStep((s) => s - 1))} disabled={saving}>
          {step === 0 ? "Cancel" : "Back"}
        </Button>
        <Box sx={{ flex: 1 }} />
        {step < STEPS.length - 1 ? (
          <Button variant="contained" onClick={next} sx={{ px: 4, borderRadius: 2.5 }}>
            Continue
          </Button>
        ) : (
          <Button variant="contained" onClick={create} disabled={saving} sx={{ px: 4, borderRadius: 2.5 }} startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}>
            {saving ? "Creating" : `Create for ${classIds.length} class${classIds.length === 1 ? "" : "es"}`}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <Stack direction="row" justifyContent="space-between" spacing={2}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={600} textAlign="right">
        {value}
      </Typography>
    </Stack>
  );
}
