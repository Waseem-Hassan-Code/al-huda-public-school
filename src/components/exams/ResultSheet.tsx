"use client";

// Result sheet of one class (one exam, or the whole session): marks, percentage,
// grade, pass/fail and positions in the section and the class. Students with the
// same result share a position until a teacher puts them in order.

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from "@mui/material";
import {
  ArrowDownward as DownIcon,
  ArrowUpward as UpIcon,
  EmojiEvents as TrophyIcon,
  Balance as TieIcon,
} from "@mui/icons-material";
import { toast } from "sonner";
import { ordinal } from "@/lib/result-rules-shared";

interface SheetStudent {
  id: string;
  name: string;
  rollNumber: string | null;
  photo: string | null;
  sectionId: string | null;
  sectionName: string | null;
  obtained: number;
  total: number;
  percentage: number;
  grade: string;
  passed: boolean;
  pending: boolean;
  complete: boolean;
  reasons: string[];
  subjects: { subjectId: string; name: string; obtained: number | null; total: number; absent: boolean; passed: boolean | null }[];
  sectionPosition: number | null;
  sectionTied: boolean;
  classPosition: number | null;
  classTied: boolean;
}

interface Tie {
  position: number;
  studentIds: string[];
  decided: boolean;
  level: "SECTION" | "CLASS";
  groupId: string;
  groupName: string;
}

interface Sheet {
  scope: string;
  classId: string;
  className: string;
  students: SheetStudent[];
  ties: Tie[];
  sections: { id: string; name: string }[];
  basis?: string;
}

const MEDAL = ["#f5b301", "#9aa5b1", "#c8773a"];

function Place({ n, tied }: { n: number | null; tied: boolean }) {
  if (n === null) return <Typography color="text.disabled">-</Typography>;
  const medal = !tied && n <= 3;
  return (
    <Stack direction="row" spacing={0.5} alignItems="center">
      {medal && <TrophyIcon sx={{ fontSize: 18, color: MEDAL[n - 1] }} />}
      <Typography fontWeight={medal ? 800 : 600} variant="body2">
        {ordinal(n)}
      </Typography>
      {tied && (
        <Tooltip title="Same result as another student. Decide the order above.">
          <TieIcon sx={{ fontSize: 16, color: "warning.main" }} />
        </Tooltip>
      )}
    </Stack>
  );
}

export default function ResultSheet({ url, session, canDecide }: { url: string; session?: boolean; canDecide: boolean }) {
  const theme = useTheme();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sectionId, setSectionId] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [tie, setTie] = useState<Tie | null>(null);
  const [order, setOrder] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    const res = await fetch(url);
    const d = await res.json();
    if (!res.ok) return setError(d.error || "Could not load the results");
    setSheet(d);
  }, [url]);

  useEffect(() => {
    setSheet(null);
    setSectionId("all");
    load();
  }, [load]);

  const rows = useMemo(() => {
    if (!sheet) return [];
    const q = query.trim().toLowerCase();
    return sheet.students
      .filter((s) => sectionId === "all" || s.sectionId === sectionId)
      .filter((s) => !q || s.name.toLowerCase().includes(q) || (s.rollNumber ?? "").toLowerCase().includes(q))
      .sort((a, b) => {
        const pa = sectionId === "all" ? a.classPosition : a.sectionPosition;
        const pb = sectionId === "all" ? b.classPosition : b.sectionPosition;
        if (pa !== null && pb !== null) return pa - pb || a.name.localeCompare(b.name);
        if (pa !== null) return -1;
        if (pb !== null) return 1;
        return b.percentage - a.percentage || a.name.localeCompare(b.name);
      });
  }, [sheet, sectionId, query]);

  if (error) return <Alert severity="error" sx={{ borderRadius: 3 }}>{error}</Alert>;
  if (!sheet)
    return (
      <Box sx={{ py: 6, textAlign: "center" }}>
        <CircularProgress size={28} />
      </Box>
    );

  const byId = new Map(sheet.students.map((s) => [s.id, s]));
  const open = sheet.ties.filter((t) => !t.decided);
  const withMarks = sheet.students.filter((s) => !s.pending);
  const passed = withMarks.filter((s) => s.passed).length;
  const avg = withMarks.length ? Math.round((withMarks.reduce((n, s) => n + s.percentage, 0) / withMarks.length) * 10) / 10 : 0;
  const top = sheet.students.filter((s) => s.classPosition !== null && s.classPosition <= 3).sort((a, b) => a.classPosition! - b.classPosition!);
  const subjects = sheet.students[0]?.subjects ?? [];

  const openTie = (t: Tie) => {
    setTie(t);
    setOrder(t.studentIds);
  };
  const move = (i: number, d: number) =>
    setOrder((o) => {
      const n = [...o];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });
  const saveTie = async () => {
    if (!tie) return;
    setSaving(true);
    try {
      const res = await fetch("/api/exams/ties", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope: sheet.scope, level: tie.level, groupId: tie.groupId, studentIds: order }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not save");
      toast.success("Positions saved");
      setTie(null);
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box>
      {/* Summary */}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" }, gap: 1.5, mb: 2 }}>
        <Stat label="Students with marks" value={`${withMarks.length} / ${sheet.students.length}`} />
        <Stat label="Passed" value={withMarks.length ? `${passed} (${Math.round((passed / withMarks.length) * 100)}%)` : "-"} color="success.main" />
        <Stat label="Class average" value={withMarks.length ? `${avg}%` : "-"} />
        <Box sx={{ p: 1.75, borderRadius: 3, border: 1, borderColor: "divider", bgcolor: "background.paper" }}>
          <Typography variant="caption" color="text.secondary">
            Top of the class
          </Typography>
          {top.length ? (
            top.map((s) => (
              <Stack key={s.id} direction="row" spacing={0.75} alignItems="center">
                <TrophyIcon sx={{ fontSize: 15, color: MEDAL[s.classPosition! - 1] }} />
                <Typography variant="body2" noWrap fontWeight={600}>
                  {s.name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {s.percentage}%
                </Typography>
              </Stack>
            ))
          ) : (
            <Typography fontWeight={700}>-</Typography>
          )}
        </Box>
      </Box>

      {session && sheet.basis && (
        <Alert severity="info" sx={{ mb: 2, borderRadius: 3 }}>
          Session result worked out from: {sheet.basis}. Change this in Result rules.
        </Alert>
      )}

      {/* Ties to decide */}
      {open.length > 0 && (
        <Box sx={{ mb: 2, p: 2, borderRadius: 3, border: 1, borderColor: "warning.light", bgcolor: alpha(theme.palette.warning.main, 0.06) }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
            <TieIcon color="warning" />
            <Typography fontWeight={700}>Same marks: decide who comes first</Typography>
          </Stack>
          <Stack spacing={1}>
            {open.map((t) => (
              <Stack key={`${t.level}${t.groupId}${t.position}`} direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} justifyContent="space-between">
                <Typography variant="body2">
                  {t.studentIds.map((id) => byId.get(id)?.name).join(", ")} share <b>{ordinal(t.position)}</b> in {t.level === "CLASS" ? "the class" : `section ${t.groupName}`} (
                  {byId.get(t.studentIds[0])?.percentage}%)
                </Typography>
                {canDecide && (
                  <Button size="small" variant="contained" color="warning" onClick={() => openTie(t)} sx={{ borderRadius: 2, flexShrink: 0 }}>
                    Decide order
                  </Button>
                )}
              </Stack>
            ))}
          </Stack>
        </Box>
      )}

      {/* Filters */}
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 1.5 }} alignItems={{ sm: "center" }}>
        {sheet.sections.length > 1 && (
          <ToggleButtonGroup size="small" exclusive value={sectionId} onChange={(_, v) => v && setSectionId(v)}>
            <ToggleButton value="all">Whole class</ToggleButton>
            {sheet.sections.map((s) => (
              <ToggleButton key={s.id} value={s.id}>
                {s.name}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        )}
        <TextField size="small" placeholder="Search student or roll no." value={query} onChange={(e) => setQuery(e.target.value)} sx={{ minWidth: 240 }} />
        <Box sx={{ flex: 1 }} />
        {sheet.ties.some((t) => t.decided) && canDecide && (
          <Button size="small" color="inherit" onClick={() => openTie(sheet.ties.find((t) => t.decided)!)}>
            Change a decided order
          </Button>
        )}
      </Stack>

      <TableContainer sx={{ borderRadius: 3, border: 1, borderColor: "divider", bgcolor: "background.paper", maxHeight: "65vh" }}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 700 }}>{sectionId === "all" ? "Class" : "Section"}</TableCell>
              {sectionId === "all" && sheet.sections.length > 1 && <TableCell sx={{ fontWeight: 700 }}>Section</TableCell>}
              <TableCell sx={{ fontWeight: 700 }}>Student</TableCell>
              {!session && subjects.map((s) => (
                <TableCell key={s.subjectId} align="center" sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>
                  {s.name}
                  <Typography variant="caption" display="block" color="text.secondary">
                    {s.total}
                  </Typography>
                </TableCell>
              ))}
              {session && subjects.map((s) => (
                <TableCell key={s.subjectId} align="center" sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>
                  {s.name} %
                </TableCell>
              ))}
              {!session && <TableCell align="center" sx={{ fontWeight: 700 }}>Total</TableCell>}
              <TableCell align="center" sx={{ fontWeight: 700 }}>%</TableCell>
              <TableCell align="center" sx={{ fontWeight: 700 }}>Grade</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Result</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((s) => (
              <TableRow key={s.id} hover>
                <TableCell>
                  {sectionId === "all" ? <Place n={s.classPosition} tied={s.classTied} /> : <Place n={s.sectionPosition} tied={s.sectionTied} />}
                </TableCell>
                {sectionId === "all" && sheet.sections.length > 1 && (
                  <TableCell>
                    <Stack direction="row" spacing={0.75} alignItems="center">
                      <Chip size="small" label={s.sectionName ?? "-"} variant="outlined" />
                      {s.sectionPosition !== null && (
                        <Typography variant="caption" color="text.secondary">
                          {ordinal(s.sectionPosition)}
                          {s.sectionTied ? "=" : ""}
                        </Typography>
                      )}
                    </Stack>
                  </TableCell>
                )}
                <TableCell>
                  <Stack direction="row" spacing={1.25} alignItems="center">
                    <Avatar src={s.photo ?? undefined} sx={{ width: 30, height: 30, fontSize: 13 }}>
                      {s.name[0]}
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" fontWeight={600} noWrap>
                        {s.name}
                      </Typography>
                      {s.rollNumber && (
                        <Typography variant="caption" color="text.secondary">
                          Roll {s.rollNumber}
                        </Typography>
                      )}
                    </Box>
                  </Stack>
                </TableCell>
                {s.subjects.map((m) => (
                  <TableCell key={m.subjectId} align="center" sx={{ color: m.passed === false ? "error.main" : undefined, fontWeight: m.passed === false ? 700 : 400 }}>
                    {m.absent ? "Abs" : m.obtained === null ? <Typography component="span" color="text.disabled">-</Typography> : m.obtained}
                  </TableCell>
                ))}
                {!session && (
                  <TableCell align="center">
                    {s.pending ? "-" : `${s.obtained}/${s.total}`}
                    {!s.complete && !s.pending && (
                      <Tooltip title="Some papers have no marks yet">
                        <Typography component="span" color="warning.main">
                          {" "}*
                        </Typography>
                      </Tooltip>
                    )}
                  </TableCell>
                )}
                <TableCell align="center" sx={{ fontWeight: 700 }}>
                  {s.pending ? "-" : `${s.percentage}%`}
                </TableCell>
                <TableCell align="center">{s.grade}</TableCell>
                <TableCell>
                  {s.pending ? (
                    <Chip size="small" label="No marks" variant="outlined" />
                  ) : (
                    <Tooltip title={s.reasons.join(". ")}>
                      <Chip size="small" label={s.passed ? "Pass" : "Fail"} color={s.passed ? "success" : "error"} variant={s.passed ? "filled" : "outlined"} />
                    </Tooltip>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={20} align="center" sx={{ py: 5, color: "text.secondary" }}>
                  No students
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Tie order */}
      <Dialog open={!!tie} onClose={() => !saving && setTie(null)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 4 } }}>
        <DialogTitle sx={{ fontWeight: 800 }}>
          Who comes first?
          {tie && (
            <Typography variant="body2" color="text.secondary">
              Same result ({byId.get(tie.studentIds[0])?.percentage}%) for {ordinal(tie.position)} in {tie.level === "CLASS" ? "the class" : `section ${tie.groupName}`}. Put them in order.
            </Typography>
          )}
        </DialogTitle>
        <DialogContent>
          {tie && (
            <Stack direction="row" spacing={1} sx={{ mb: 1.5 }} flexWrap="wrap" useFlexGap>
              {sheet.ties
                .filter((t) => t.studentIds.length > 1)
                .map((t) => (
                  <Chip
                    key={`${t.level}${t.groupId}${t.position}`}
                    size="small"
                    label={`${ordinal(t.position)} ${t.level === "CLASS" ? "class" : t.groupName}`}
                    color={t === tie ? "primary" : t.decided ? "default" : "warning"}
                    onClick={() => openTie(t)}
                  />
                ))}
            </Stack>
          )}
          <Stack spacing={1}>
            {order.map((id, i) => {
              const s = byId.get(id);
              return (
                <Stack key={id} direction="row" alignItems="center" spacing={1.5} sx={{ p: 1.25, borderRadius: 3, border: 1, borderColor: "divider" }}>
                  <Typography fontWeight={800} sx={{ width: 38 }}>
                    {tie ? ordinal(tie.position + i) : ""}
                  </Typography>
                  <Avatar src={s?.photo ?? undefined} sx={{ width: 30, height: 30, fontSize: 13 }}>
                    {s?.name[0]}
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={600} noWrap>
                      {s?.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {s?.sectionName ? `Section ${s.sectionName}` : ""} {s?.rollNumber ? `Roll ${s.rollNumber}` : ""}
                    </Typography>
                  </Box>
                  <IconButton size="small" disabled={i === 0} onClick={() => move(i, -1)}>
                    <UpIcon fontSize="small" />
                  </IconButton>
                  <IconButton size="small" disabled={i === order.length - 1} onClick={() => move(i, 1)}>
                    <DownIcon fontSize="small" />
                  </IconButton>
                </Stack>
              );
            })}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="inherit" onClick={() => setTie(null)} disabled={saving}>
            Cancel
          </Button>
          <Button variant="contained" onClick={saveTie} disabled={saving} sx={{ borderRadius: 2.5 }}>
            Save order
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <Box sx={{ p: 1.75, borderRadius: 3, border: 1, borderColor: "divider", bgcolor: "background.paper" }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h6" fontWeight={800} color={color}>
        {value}
      </Typography>
    </Box>
  );
}
