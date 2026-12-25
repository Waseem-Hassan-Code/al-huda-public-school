"use client";

// Result & promotion rules: how each class's year result is worked out, who
// passes, grades and attendance. One school default, plus optional per-class
// rules. Used by results, result cards and promotions alike.

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Autocomplete,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  InputAdornment,
  Paper,
  Radio,
  RadioGroup,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  alpha,
} from "@mui/material";
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Gavel as RulesIcon,
  Replay as ResetIcon,
} from "@mui/icons-material";
import { toast } from "sonner";
import MainLayout from "@/components/layout/MainLayout";
import { usePermissions } from "@/hooks/usePermissions";
import { Permission } from "@/lib/permissions";
import { DEFAULT_GRADES, describeRule, EXAM_TYPE_LABELS, RuleConfig } from "@/lib/result-rules-shared";

interface ClassRow {
  id: string;
  name: string;
  rule: RuleConfig | null;
}

function RuleEditor({
  open,
  title,
  initial,
  onClose,
  onSave,
}: {
  open: boolean;
  title: string;
  initial: RuleConfig;
  onClose: () => void;
  onSave: (r: RuleConfig) => Promise<void>;
}) {
  const [r, setR] = useState<RuleConfig>(initial);
  const [useAttendance, setUseAttendance] = useState(initial.minAttendancePercent !== null);
  const [saving, setSaving] = useState(false);
  const [examOptions, setExamOptions] = useState<{ key: string; name: string; when: string }[]>([]);
  useEffect(() => {
    if (!open) return;
    fetch("/api/exams/groups")
      .then((res) => (res.ok ? res.json() : { groups: [] }))
      .then((d) =>
        setExamOptions(
          (d.groups ?? []).map((g: any) => ({
            key: g.key.startsWith("single:") ? g.key.slice(7) : g.key,
            name: g.key.startsWith("single:") && g.exams[0] ? `${g.name} (${g.exams[0].className})` : g.name,
            when: g.firstPaper ?? g.startDate ?? "",
          }))
        )
      )
      .catch(() => setExamOptions([]));
  }, [open]);
  useEffect(() => {
    if (open) {
      setR(initial);
      setUseAttendance(initial.minAttendancePercent !== null);
    }
  }, [open, initial]);
  const set = (p: Partial<RuleConfig>) => setR((x) => ({ ...x, ...p }));
  const num = (v: string) => (v === "" ? 0 : Math.max(0, Number(v)));
  const weightTotal = Object.values(r.weights).reduce((a, b) => a + (Number(b) || 0), 0);
  const effective: RuleConfig = { ...r, minAttendancePercent: useAttendance ? r.minAttendancePercent ?? 75 : null };

  const save = async () => {
    setSaving(true);
    try {
      await onSave(effective);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} maxWidth="md" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={3}>
          {/* 1. Year result */}
          <Box>
            <Typography variant="subtitle1" fontWeight={700}>
              1. How the year&apos;s result is worked out
            </Typography>
            <RadioGroup value={r.calculation} onChange={(e) => set({ calculation: e.target.value as RuleConfig["calculation"] })}>
              <FormControlLabel value="FINAL_ONLY" control={<Radio />} label="Final-term exam decides the year (other exams are for progress only)" />
              <FormControlLabel value="WEIGHTED" control={<Radio />} label="Weighted average of all the year's exams" />
              <FormControlLabel value="EACH_EXAM" control={<Radio />} label="Every exam is judged on its own; the latest exam decides the year" />
              <FormControlLabel value="SELECTED" control={<Radio />} label="Average of exams I choose (e.g. Mid term 40% + Final term 60%)" />
            </RadioGroup>
            {r.calculation === "SELECTED" && (
              <Paper variant="outlined" sx={{ p: 2, mt: 1, borderRadius: 2 }}>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                  Pick the exams that make the session result and give each a weight. Each subject is averaged over the chosen
                  exams that have its marks, so students always see their running session score.
                </Typography>
                <Autocomplete
                  multiple
                  size="small"
                  options={examOptions}
                  getOptionLabel={(o) => o.name}
                  isOptionEqualToValue={(a, b) => a.key === b.key}
                  value={r.selectedExams.map((s) => examOptions.find((o) => o.key === s.key) ?? { key: s.key, name: "Exam from another session", when: "" })}
                  onChange={(_, list) =>
                    set({ selectedExams: list.map((o) => ({ key: o.key, weight: r.selectedExams.find((s) => s.key === o.key)?.weight ?? 50 })) })
                  }
                  renderOption={(props, o) => (
                    <li {...props} key={o.key}>
                      <Box>
                        <Typography variant="body2" fontWeight={600}>{o.name}</Typography>
                        {o.when && <Typography variant="caption" color="text.secondary">{new Date(o.when).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</Typography>}
                      </Box>
                    </li>
                  )}
                  renderInput={(params) => <TextField {...params} label="Exams in the session result" placeholder={r.selectedExams.length ? "" : "Choose exams"} />}
                />
                {r.selectedExams.length > 0 && (
                  <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1.5, mt: 2 }}>
                    {r.selectedExams.map((s) => (
                      <TextField
                        key={s.key}
                        size="small"
                        type="number"
                        label={examOptions.find((o) => o.key === s.key)?.name ?? "Exam"}
                        value={s.weight}
                        onChange={(e) => set({ selectedExams: r.selectedExams.map((x) => (x.key === s.key ? { ...x, weight: num(e.target.value) } : x)) })}
                        InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }}
                      />
                    ))}
                  </Box>
                )}
                {r.selectedExams.length > 0 && (
                  <Typography variant="body2" sx={{ mt: 1.5 }} color="text.secondary">
                    {r.selectedExams.length === 1
                      ? "One exam decides the session result."
                      : `Total ${r.selectedExams.reduce((n, s) => n + s.weight, 0)}% (weights are scaled to 100%). Equal weights give a plain average.`}
                  </Typography>
                )}
              </Paper>
            )}
            <FormControlLabel
              sx={{ mt: 1.5 }}
              control={<Switch checked={r.positionsPassedOnly} onChange={(e) => set({ positionsPassedOnly: e.target.checked })} />}
              label="Give positions (1st, 2nd, 3rd...) only to students who passed"
            />
            {r.calculation === "WEIGHTED" && (
              <Paper variant="outlined" sx={{ p: 2, mt: 1, borderRadius: 2 }}>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                  Weight of each exam type. Several exams of one type (e.g. monthly tests) are averaged first. Types with no exams in
                  the year are skipped and the rest are scaled up.
                </Typography>
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(4, 1fr)" }, gap: 1.5 }}>
                  {Object.entries(EXAM_TYPE_LABELS).map(([t, label]) => (
                    <TextField
                      key={t}
                      size="small"
                      type="number"
                      label={label}
                      value={r.weights[t] ?? 0}
                      onChange={(e) => set({ weights: { ...r.weights, [t]: num(e.target.value) } })}
                      InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }}
                    />
                  ))}
                </Box>
                <Typography variant="body2" sx={{ mt: 1.5 }} color={weightTotal === 100 ? "success.main" : "warning.main"}>
                  Total: {weightTotal}%{weightTotal !== 100 ? " (weights are scaled to 100%)" : ""}
                </Typography>
              </Paper>
            )}
          </Box>

          <Divider />

          {/* 2. Passing */}
          <Box>
            <Typography variant="subtitle1" fontWeight={700} gutterBottom>
              2. Passing
            </Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr 1fr" }, gap: 2 }}>
              <TextField
                size="small"
                type="number"
                label="Overall pass percentage"
                value={r.overallPassPercent}
                onChange={(e) => set({ overallPassPercent: num(e.target.value) })}
                InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }}
              />
              <TextField
                size="small"
                type="number"
                label="Pass percentage per subject"
                value={r.subjectPassPercent}
                onChange={(e) => set({ subjectPassPercent: num(e.target.value) })}
                InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }}
              />
              <TextField
                size="small"
                type="number"
                label="Grace marks per subject"
                value={r.graceMarks}
                onChange={(e) => set({ graceMarks: num(e.target.value) })}
                helperText="Added only to reach the pass mark"
              />
            </Box>
            <RadioGroup
              sx={{ mt: 1 }}
              value={r.subjectRule}
              onChange={(e) => set({ subjectRule: e.target.value as RuleConfig["subjectRule"] })}
            >
              <FormControlLabel value="ALL" control={<Radio />} label="Must pass every subject" />
              <FormControlLabel
                value="ALLOW_SOME"
                control={<Radio />}
                label={
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    May fail up to
                    <TextField
                      size="small"
                      type="number"
                      value={r.allowedFailedSubjects}
                      onChange={(e) => set({ allowedFailedSubjects: Math.round(num(e.target.value)), subjectRule: "ALLOW_SOME" })}
                      sx={{ width: 70 }}
                      inputProps={{ min: 0 }}
                    />
                    subject(s)
                  </Box>
                }
              />
              <FormControlLabel value="OVERALL_ONLY" control={<Radio />} label="Only the overall percentage counts" />
            </RadioGroup>
            <FormControlLabel
              control={<Switch checked={r.absentAsZero} onChange={(e) => set({ absentAsZero: e.target.checked })} />}
              label="Absent in a subject counts as zero (off: that subject is left out)"
            />
          </Box>

          <Divider />

          {/* 3. Promotion */}
          <Box>
            <Typography variant="subtitle1" fontWeight={700} gutterBottom>
              3. Promotion
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Students who pass the year are promoted. Others are kept in the same class (you can still change any student on the
              Promotions page).
            </Typography>
            <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
              <FormControlLabel
                control={<Switch checked={useAttendance} onChange={(e) => setUseAttendance(e.target.checked)} />}
                label="Also require minimum attendance"
              />
              {useAttendance && (
                <TextField
                  size="small"
                  type="number"
                  label="Minimum attendance"
                  value={r.minAttendancePercent ?? 75}
                  onChange={(e) => set({ minAttendancePercent: num(e.target.value) })}
                  InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }}
                  sx={{ width: 190 }}
                />
              )}
            </Box>
          </Box>

          <Divider />

          {/* 4. Grades */}
          <Box>
            <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
              <Typography variant="subtitle1" fontWeight={700} sx={{ flex: 1 }}>
                4. Grades
              </Typography>
              <Button size="small" startIcon={<ResetIcon />} onClick={() => set({ gradeScale: DEFAULT_GRADES })}>
                Standard scale
              </Button>
              <Button size="small" startIcon={<AddIcon />} onClick={() => set({ gradeScale: [...r.gradeScale, { min: 0, grade: "" }] })}>
                Add grade
              </Button>
            </Box>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
              {r.gradeScale.map((g, i) => (
                <Paper key={i} variant="outlined" sx={{ p: 1, display: "flex", alignItems: "center", gap: 0.75, borderRadius: 2 }}>
                  <TextField
                    size="small"
                    label="Grade"
                    value={g.grade}
                    onChange={(e) => set({ gradeScale: r.gradeScale.map((x, j) => (j === i ? { ...x, grade: e.target.value } : x)) })}
                    sx={{ width: 70 }}
                  />
                  <TextField
                    size="small"
                    type="number"
                    label="From %"
                    value={g.min}
                    onChange={(e) => set({ gradeScale: r.gradeScale.map((x, j) => (j === i ? { ...x, min: num(e.target.value) } : x)) })}
                    sx={{ width: 85 }}
                  />
                  <IconButton size="small" onClick={() => set({ gradeScale: r.gradeScale.filter((_, j) => j !== i) })}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Paper>
              ))}
            </Box>
            <Typography variant="caption" color="text.secondary">
              Below the lowest grade, or if the student fails, the grade is F.
            </Typography>
          </Box>

          <Alert severity="info" icon={<RulesIcon />}>
            {describeRule(effective)}
          </Alert>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={save}
          disabled={saving || (r.calculation === "WEIGHTED" && weightTotal <= 0) || (r.calculation === "SELECTED" && !r.selectedExams.some((s) => s.weight > 0))}
          startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          Save rules
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function ResultRulesPage() {
  const { can } = usePermissions();
  const canEdit = can(Permission.UPDATE_EXAM) || can(Permission.GENERATE_RESULTS);
  const [loading, setLoading] = useState(true);
  const [def, setDef] = useState<RuleConfig | null>(null);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [editing, setEditing] = useState<{ classId: string | null; title: string; rule: RuleConfig } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/result-rules");
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed to load rules");
      setDef(d.default);
      setClasses(d.classes);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (classId: string | null, rule: RuleConfig) => {
    const res = await fetch("/api/result-rules", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...rule, classId }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(d.error || "Failed to save");
      return;
    }
    toast.success("Rules saved");
    setEditing(null);
    void load();
  };

  const reset = async (c: ClassRow) => {
    if (!window.confirm(`${c.name} will use the school default rules again. Continue?`)) return;
    const res = await fetch(`/api/result-rules?classId=${c.id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success(`${c.name} now uses the school default`);
      void load();
    } else toast.error("Failed to reset");
  };

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Paper
          elevation={0}
          sx={{
            p: { xs: 2.5, md: 3 },
            mb: 3,
            borderRadius: 3,
            color: "white",
            background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 60%, var(--hero-to) 100%)",
            display: "flex",
            alignItems: "center",
            gap: 2,
          }}
        >
          <Avatar sx={{ width: 52, height: 52, bgcolor: "rgba(255,255,255,0.15)" }}>
            <RulesIcon />
          </Avatar>
          <Box>
            <Typography variant="h4" fontWeight={800}>
              Result &amp; Promotion Rules
            </Typography>
            <Typography sx={{ opacity: 0.85 }}>
              Pass marks, subject rules, exam weightage, grades and attendance. Results, result cards and promotions all use these
              rules.
            </Typography>
          </Box>
        </Paper>

        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
            <CircularProgress />
          </Box>
        ) : (
          def && (
            <>
              <Paper sx={{ p: 2.5, mb: 3, borderRadius: 3, borderLeft: "5px solid #1a4a9c" }}>
                <Box sx={{ display: "flex", alignItems: "flex-start", gap: 2, flexWrap: "wrap" }}>
                  <Box sx={{ flex: 1, minWidth: 260 }}>
                    <Typography variant="h6" fontWeight={800}>
                      School default (all classes)
                    </Typography>
                    <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                      {describeRule(def)}
                    </Typography>
                    <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap", mt: 1 }}>
                      {def.gradeScale.map((g) => (
                        <Chip key={g.grade + g.min} size="small" label={`${g.grade} ≥ ${g.min}%`} sx={{ bgcolor: alpha("#1a4a9c", 0.08) }} />
                      ))}
                    </Box>
                  </Box>
                  {canEdit && (
                    <Button variant="contained" startIcon={<EditIcon />} onClick={() => setEditing({ classId: null, title: "School default rules", rule: def })}>
                      Edit default
                    </Button>
                  )}
                </Box>
              </Paper>

              <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
                Class rules
              </Typography>
              <TableContainer component={Paper} sx={{ borderRadius: 3 }}>
                <Table>
                  <TableHead>
                    <TableRow sx={{ "& th": { fontWeight: 700, bgcolor: "#f3f6fb" } }}>
                      <TableCell>Class</TableCell>
                      <TableCell>Rules in use</TableCell>
                      <TableCell align="right" />
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {classes.map((c) => (
                      <TableRow key={c.id} hover>
                        <TableCell sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>{c.name}</TableCell>
                        <TableCell>
                          {c.rule ? (
                            <>
                              <Chip size="small" color="primary" label="Own rules" sx={{ mr: 1 }} />
                              <Typography variant="body2" component="span">
                                {describeRule(c.rule)}
                              </Typography>
                            </>
                          ) : (
                            <Typography variant="body2" color="text.secondary">
                              Uses the school default
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          {canEdit && (
                            <>
                              <Button
                                size="small"
                                startIcon={<EditIcon />}
                                onClick={() => setEditing({ classId: c.id, title: `Rules for ${c.name}`, rule: c.rule ?? def })}
                              >
                                {c.rule ? "Edit" : "Set own rules"}
                              </Button>
                              {c.rule && (
                                <Tooltip title="Use the school default again">
                                  <IconButton size="small" onClick={() => reset(c)}>
                                    <ResetIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              )}
                            </>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </>
          )
        )}

        {editing && (
          <RuleEditor
            open={!!editing}
            title={editing.title}
            initial={editing.rule}
            onClose={() => setEditing(null)}
            onSave={(r) => save(editing.classId, r)}
          />
        )}
      </Box>
    </MainLayout>
  );
}
