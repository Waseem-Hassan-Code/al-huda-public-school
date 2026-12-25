"use client";

// Examinations: every exam of the session (one card per exam, made for many
// classes at once), its date sheet with rooms, marks progress, results with
// positions, and publishing. Session results use the Result rules.

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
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
  LinearProgress,
  Menu,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from "@mui/material";
import {
  Add as AddIcon,
  ArrowBack as BackIcon,
  CalendarMonth as CalendarIcon,
  CheckCircle as DoneIcon,
  EditNote as MarksIcon,
  Gavel as RulesIcon,
  MoreVert as MoreIcon,
  Public as PublishIcon,
  PublicOff as UnpublishIcon,
  Search as SearchIcon,
  Schedule as ClockIcon,
  School as ClassIcon,
} from "@mui/icons-material";
import { toast } from "sonner";
import MainLayout from "@/components/layout/MainLayout";
import { usePermissions } from "@/hooks/usePermissions";
import { Permission } from "@/lib/permissions";
import NewExamWizard, { EXAM_TYPES } from "@/components/exams/NewExamWizard";
import DateSheetEditor from "@/components/exams/DateSheetEditor";
import ResultSheet from "@/components/exams/ResultSheet";

interface GroupExam {
  id: string;
  classId: string;
  className: string;
  sectionId: string | null;
  sectionName: string | null;
  papers: number;
  students: number;
  entered: number;
  expected: number;
  isPublished: boolean;
  firstPaper: string | null;
  lastPaper: string | null;
}

interface Group {
  key: string;
  name: string;
  examType: string;
  startDate: string | null;
  endDate: string | null;
  firstPaper: string | null;
  lastPaper: string | null;
  status: "UPCOMING" | "IN_PROGRESS" | "MARKED" | "PARTLY_PUBLISHED" | "PUBLISHED";
  progress: number;
  exams: GroupExam[];
}

const STATUS: Record<Group["status"], { label: string; color: "default" | "info" | "warning" | "success" | "primary" }> = {
  UPCOMING: { label: "Upcoming", color: "info" },
  IN_PROGRESS: { label: "Marking", color: "warning" },
  MARKED: { label: "Ready to publish", color: "primary" },
  PARTLY_PUBLISHED: { label: "Partly published", color: "primary" },
  PUBLISHED: { label: "Published", color: "success" },
};

const typeLabel = (t: string) => EXAM_TYPES.find((x) => x.value === t)?.label ?? t;
const day = (ymd: string | null) => (ymd ? new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "");
const range = (a: string | null, b: string | null) => (!a ? "No date sheet yet" : a === b || !b ? day(a) : `${day(a)} to ${day(b)}`);

export default function ExamsPage() {
  const theme = useTheme();
  const { can } = usePermissions();
  const canCreate = can(Permission.CREATE_EXAM);
  const canEdit = can(Permission.UPDATE_EXAM);
  const canDelete = can(Permission.DELETE_EXAM);
  const canPublish = can(Permission.PUBLISH_RESULTS);
  const canMark = can(Permission.ENTER_MARKS);
  const canDecide = canMark || can(Permission.GENERATE_RESULTS) || canPublish;

  const [mode, setMode] = useState<"exams" | "session">("exams");
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [wizard, setWizard] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [tab, setTab] = useState(0);
  const [classExamId, setClassExamId] = useState<string | null>(null);
  const [menu, setMenu] = useState<null | HTMLElement>(null);
  const [rename, setRename] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<null | { title: string; text: string; action: () => Promise<void> }>(null);
  const [busy, setBusy] = useState(false);

  // Session results
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);
  const [sessionClass, setSessionClass] = useState<string>("");

  const load = useCallback(async () => {
    const res = await fetch("/api/exams/groups");
    const d = await res.json();
    if (res.ok) setGroups(d.groups ?? []);
    else toast.error(d.error || "Could not load exams");
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (mode !== "session" || classes.length) return;
    fetch("/api/classes?limit=100")
      .then((r) => r.json())
      .then((d) => {
        const list = (d.classes ?? []).map((c: any) => ({ id: c.id, name: c.name }));
        setClasses(list);
        if (list[0]) setSessionClass(list[0].id);
      })
      .catch(() => undefined);
  }, [mode, classes.length]);

  const group = groups.find((g) => g.key === openKey) ?? null;
  useEffect(() => {
    if (group && !group.exams.some((e) => e.id === classExamId)) setClassExamId(group.exams[0]?.id ?? null);
  }, [group, classExamId]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groups.filter(
      (g) =>
        (filter === "all" || g.status === filter || (filter === "MARKED" && g.status === "PARTLY_PUBLISHED")) &&
        (!q || g.name.toLowerCase().includes(q) || g.exams.some((e) => e.className.toLowerCase().includes(q)))
    );
  }, [groups, filter, query]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { UPCOMING: 0, IN_PROGRESS: 0, MARKED: 0, PUBLISHED: 0 };
    for (const g of groups) c[g.status === "PARTLY_PUBLISHED" ? "MARKED" : g.status]++;
    return c;
  }, [groups]);

  const publish = async (g: Group, on: boolean, examIds?: string[]) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/exams/groups/${encodeURIComponent(g.key)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publish: on, examIds }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not change");
      toast.success(on ? "Results published. Students and parents can see them in the app." : "Results hidden again");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not change");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (g: Group) => {
    const res = await fetch(`/api/exams/groups/${encodeURIComponent(g.key)}`, { method: "DELETE" });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || "Could not delete");
    toast.success(`${g.name} deleted`);
    setOpenKey(null);
    await load();
  };

  const saveName = async () => {
    if (!group || !rename?.trim()) return;
    const res = await fetch(`/api/exams/groups/${encodeURIComponent(group.key)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: rename.trim() }),
    });
    if (res.ok) {
      toast.success("Renamed");
      setRename(null);
      load();
    } else toast.error("Could not rename");
  };

  const classExam = group?.exams.find((e) => e.id === classExamId) ?? null;

  return (
    <MainLayout>
      <Box sx={{ maxWidth: 1400, mx: "auto" }}>
        {/* Header */}
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ md: "center" }} justifyContent="space-between" sx={{ mb: 3 }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            {group && (
              <IconButton onClick={() => setOpenKey(null)} sx={{ border: 1, borderColor: "divider" }}>
                <BackIcon />
              </IconButton>
            )}
            <Box>
              <Typography variant="h4" fontWeight={800} sx={{ letterSpacing: -0.5 }}>
                {group ? group.name : "Examinations"}
              </Typography>
              <Typography color="text.secondary" variant="body2">
                {group
                  ? `${typeLabel(group.examType)}, ${group.exams.length} class${group.exams.length === 1 ? "" : "es"}, ${range(group.firstPaper, group.lastPaper)}`
                  : "Create exams for many classes at once, share the date sheet, collect marks and publish results."}
              </Typography>
            </Box>
          </Stack>
          <Stack direction="row" spacing={1.25} alignItems="center">
            {!group && (
              <ToggleButtonGroup size="small" exclusive value={mode} onChange={(_, v) => v && setMode(v)}>
                <ToggleButton value="exams">Exams</ToggleButton>
                <ToggleButton value="session">Session results</ToggleButton>
              </ToggleButtonGroup>
            )}
            <Button component={Link} href="/exams/rules" startIcon={<RulesIcon />} color="inherit" sx={{ borderRadius: 2.5 }}>
              Result rules
            </Button>
            {group && (canEdit || canDelete) && (
              <IconButton onClick={(e) => setMenu(e.currentTarget)} sx={{ border: 1, borderColor: "divider" }}>
                <MoreIcon />
              </IconButton>
            )}
            {!group && canCreate && mode === "exams" && (
              <Button variant="contained" startIcon={<AddIcon />} onClick={() => setWizard(true)} sx={{ borderRadius: 2.5, px: 2.5 }}>
                New exam
              </Button>
            )}
          </Stack>
        </Stack>

        {/* ===== List of exams ===== */}
        {!group && mode === "exams" && (
          <>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" }, gap: 1.5, mb: 2.5 }}>
              {(
                [
                  ["UPCOMING", "Upcoming", <CalendarIcon key="a" />, theme.palette.info.main],
                  ["IN_PROGRESS", "Marking", <MarksIcon key="b" />, theme.palette.warning.main],
                  ["MARKED", "Ready to publish", <DoneIcon key="c" />, theme.palette.primary.main],
                  ["PUBLISHED", "Published", <PublishIcon key="d" />, theme.palette.success.main],
                ] as const
              ).map(([k, label, icon, color]) => (
                <Box
                  key={k}
                  onClick={() => setFilter(filter === k ? "all" : k)}
                  sx={{
                    p: 2,
                    borderRadius: 3.5,
                    cursor: "pointer",
                    border: 1.5,
                    borderColor: filter === k ? color : "divider",
                    bgcolor: filter === k ? alpha(color, 0.06) : "background.paper",
                    display: "flex",
                    alignItems: "center",
                    gap: 1.5,
                    transition: "all .15s",
                  }}
                >
                  <Box sx={{ width: 42, height: 42, borderRadius: 2.5, display: "grid", placeItems: "center", bgcolor: alpha(color, 0.12), color }}>{icon}</Box>
                  <Box>
                    <Typography variant="h5" fontWeight={800} lineHeight={1.1}>
                      {counts[k]}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {label}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </Box>

            <TextField
              size="small"
              placeholder="Search exam or class"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              sx={{ mb: 2, width: { xs: "100%", sm: 320 } }}
              InputProps={{ startAdornment: <SearchIcon fontSize="small" sx={{ mr: 1, color: "text.secondary" }} /> }}
            />

            {loading ? (
              <Box sx={{ py: 8, textAlign: "center" }}>
                <CircularProgress />
              </Box>
            ) : shown.length === 0 ? (
              <Box sx={{ py: 8, textAlign: "center", borderRadius: 4, border: "1.5px dashed", borderColor: "divider" }}>
                <Typography variant="h6" fontWeight={700}>
                  {groups.length ? "No exams match" : "No exams this session yet"}
                </Typography>
                <Typography color="text.secondary" sx={{ mb: 2 }}>
                  Make one exam for all your classes in a few steps.
                </Typography>
                {canCreate && (
                  <Button variant="contained" startIcon={<AddIcon />} onClick={() => setWizard(true)} sx={{ borderRadius: 2.5 }}>
                    New exam
                  </Button>
                )}
              </Box>
            ) : (
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr", xl: "1fr 1fr 1fr" }, gap: 2 }}>
                {shown.map((g) => {
                  const st = STATUS[g.status];
                  return (
                    <Box
                      key={g.key}
                      onClick={() => {
                        setOpenKey(g.key);
                        setTab(0);
                      }}
                      sx={{
                        p: 2.25,
                        borderRadius: 4,
                        border: 1,
                        borderColor: "divider",
                        bgcolor: "background.paper",
                        cursor: "pointer",
                        transition: "all .18s",
                        "&:hover": { borderColor: "primary.light", boxShadow: `0 8px 24px ${alpha(theme.palette.primary.main, 0.08)}`, transform: "translateY(-2px)" },
                      }}
                    >
                      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="overline" color="text.secondary" lineHeight={1.4}>
                            {typeLabel(g.examType)}
                          </Typography>
                          <Typography variant="h6" fontWeight={800} noWrap>
                            {g.name}
                          </Typography>
                        </Box>
                        <Chip size="small" label={st.label} color={st.color} variant={g.status === "PUBLISHED" ? "filled" : "outlined"} />
                      </Stack>
                      <Stack direction="row" spacing={2} sx={{ mt: 1, color: "text.secondary" }}>
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <ClockIcon sx={{ fontSize: 16 }} />
                          <Typography variant="body2">{range(g.firstPaper, g.lastPaper)}</Typography>
                        </Stack>
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <ClassIcon sx={{ fontSize: 16 }} />
                          <Typography variant="body2">
                            {g.exams.length} class{g.exams.length === 1 ? "" : "es"}
                          </Typography>
                        </Stack>
                      </Stack>
                      <Stack direction="row" flexWrap="wrap" gap={0.5} sx={{ mt: 1.5, minHeight: 26 }}>
                        {g.exams.slice(0, 8).map((e) => (
                          <Chip key={e.id} size="small" label={e.sectionName ? `${e.className} ${e.sectionName}` : e.className} sx={{ bgcolor: alpha(theme.palette.text.primary, 0.05) }} />
                        ))}
                        {g.exams.length > 8 && <Chip size="small" label={`+${g.exams.length - 8}`} />}
                      </Stack>
                      <Box sx={{ mt: 2 }}>
                        <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                          <Typography variant="caption" color="text.secondary">
                            Marks entered
                          </Typography>
                          <Typography variant="caption" fontWeight={700}>
                            {g.progress}%
                          </Typography>
                        </Stack>
                        <LinearProgress variant="determinate" value={g.progress} sx={{ height: 6, borderRadius: 3 }} color={g.progress >= 100 ? "success" : "primary"} />
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            )}
          </>
        )}

        {/* ===== Session results ===== */}
        {!group && mode === "session" && (
          <Box>
            <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 2 }}>
              {classes.map((c) => (
                <Chip key={c.id} label={c.name} color={c.id === sessionClass ? "primary" : "default"} variant={c.id === sessionClass ? "filled" : "outlined"} onClick={() => setSessionClass(c.id)} />
              ))}
            </Stack>
            {sessionClass ? (
              <ResultSheet url={`/api/exams/session-results?classId=${sessionClass}`} session canDecide={canDecide} />
            ) : (
              <Alert severity="info" sx={{ borderRadius: 3 }}>
                Choose a class.
              </Alert>
            )}
          </Box>
        )}

        {/* ===== One exam ===== */}
        {group && (
          <Box>
            <Box sx={{ borderBottom: 1, borderColor: "divider", mb: 2.5 }}>
              <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable">
                <Tab label="Overview" />
                <Tab label="Date sheet" />
                <Tab label="Results" />
              </Tabs>
            </Box>

            {tab !== 0 && (
              <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 2 }}>
                {group.exams.map((e) => (
                  <Chip
                    key={e.id}
                    label={e.sectionName ? `${e.className} ${e.sectionName}` : e.className}
                    color={e.id === classExamId ? "primary" : "default"}
                    variant={e.id === classExamId ? "filled" : "outlined"}
                    onClick={() => setClassExamId(e.id)}
                    icon={e.isPublished ? <PublishIcon /> : undefined}
                  />
                ))}
              </Stack>
            )}

            {tab === 0 && (
              <Box>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 2 }} alignItems={{ sm: "center" }}>
                  <Typography color="text.secondary" sx={{ flex: 1 }}>
                    {group.status === "PUBLISHED"
                      ? "Results are published. Students and parents see their marks and positions in the app."
                      : "Teachers enter marks here or in the mobile app. Publish when every class is marked."}
                  </Typography>
                  {canPublish && group.status !== "PUBLISHED" && (
                    <Button
                      variant="contained"
                      color="success"
                      startIcon={<PublishIcon />}
                      disabled={busy}
                      sx={{ borderRadius: 2.5 }}
                      onClick={() =>
                        setConfirm({
                          title: `Publish ${group.name}?`,
                          text:
                            group.progress < 100
                              ? `Marks are ${group.progress}% complete. Students without marks will show as pending. Teachers can't change marks after publishing.`
                              : "Students and parents will see marks, grades and positions in the app. Teachers can't change marks after publishing.",
                          action: () => publish(group, true),
                        })
                      }
                    >
                      Publish all results
                    </Button>
                  )}
                  {canPublish && group.status !== "UPCOMING" && group.exams.some((e) => e.isPublished) && (
                    <Button color="inherit" startIcon={<UnpublishIcon />} disabled={busy} onClick={() => publish(group, false)}>
                      Hide all
                    </Button>
                  )}
                </Stack>
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr", xl: "1fr 1fr 1fr" }, gap: 1.5 }}>
                  {group.exams.map((e) => {
                    const pct = e.expected ? Math.min(100, Math.round((e.entered / e.expected) * 100)) : 0;
                    return (
                      <Box key={e.id} sx={{ p: 2, borderRadius: 3.5, border: 1, borderColor: "divider", bgcolor: "background.paper" }}>
                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                          <Typography fontWeight={800}>{e.sectionName ? `${e.className} ${e.sectionName}` : e.className}</Typography>
                          {e.isPublished ? <Chip size="small" color="success" label="Published" /> : <Chip size="small" variant="outlined" label={pct >= 100 ? "Marked" : `${pct}% marked`} />}
                        </Stack>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                          {e.papers} paper{e.papers === 1 ? "" : "s"}, {e.students} students, {range(e.firstPaper, e.lastPaper)}
                        </Typography>
                        <LinearProgress variant="determinate" value={pct} sx={{ height: 5, borderRadius: 3, my: 1.5 }} color={pct >= 100 ? "success" : "primary"} />
                        <Stack direction="row" spacing={1}>
                          {canMark && !e.isPublished && (
                            <Button size="small" variant="outlined" startIcon={<MarksIcon />} component={Link} href={`/exams/marks?examId=${e.id}&classId=${e.classId}`} sx={{ borderRadius: 2 }}>
                              Enter marks
                            </Button>
                          )}
                          <Button
                            size="small"
                            onClick={() => {
                              setClassExamId(e.id);
                              setTab(2);
                            }}
                          >
                            Results
                          </Button>
                          <Box sx={{ flex: 1 }} />
                          {canPublish && (
                            <Tooltip title={e.isPublished ? "Hide this class's results" : "Publish this class only"}>
                              <IconButton size="small" disabled={busy} onClick={() => publish(group, !e.isPublished, [e.id])}>
                                {e.isPublished ? <UnpublishIcon fontSize="small" /> : <PublishIcon fontSize="small" color="success" />}
                              </IconButton>
                            </Tooltip>
                          )}
                        </Stack>
                      </Box>
                    );
                  })}
                </Box>
              </Box>
            )}

            {tab === 1 && classExam && (
              <DateSheetEditor
                key={classExam.id}
                examId={classExam.id}
                otherExamIds={group.exams.filter((e) => e.id !== classExam.id && !e.isPublished).map((e) => e.id)}
                canEdit={canEdit && !classExam.isPublished}
                onSaved={load}
              />
            )}

            {tab === 2 && classExam && (
              <Box>
                {!classExam.isPublished && (
                  <Alert severity="info" sx={{ mb: 2, borderRadius: 3 }}>
                    Not published yet: students and parents can&apos;t see these results.
                  </Alert>
                )}
                <ResultSheet key={classExam.id} url={`/api/exams/${classExam.id}/results`} canDecide={canDecide} />
              </Box>
            )}
          </Box>
        )}
      </Box>

      <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)}>
        {canEdit && (
          <MenuItem
            onClick={() => {
              setMenu(null);
              setRename(group?.name ?? "");
            }}
          >
            Rename
          </MenuItem>
        )}
        {canDelete && group && (
          <MenuItem
            sx={{ color: "error.main" }}
            onClick={() => {
              setMenu(null);
              setConfirm({
                title: `Delete ${group.name}?`,
                text: `This removes the exam and its date sheet from all ${group.exams.length} classes. It can only be deleted while no marks are entered.`,
                action: () => remove(group),
              });
            }}
          >
            Delete exam
          </MenuItem>
        )}
      </Menu>

      <Dialog open={rename !== null} onClose={() => setRename(null)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 4 } }}>
        <DialogTitle fontWeight={800}>Rename exam</DialogTitle>
        <DialogContent>
          <TextField autoFocus fullWidth sx={{ mt: 1 }} value={rename ?? ""} onChange={(e) => setRename(e.target.value)} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="inherit" onClick={() => setRename(null)}>
            Cancel
          </Button>
          <Button variant="contained" onClick={saveName}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!confirm} onClose={() => !busy && setConfirm(null)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 4 } }}>
        <DialogTitle fontWeight={800}>{confirm?.title}</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">{confirm?.text}</Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="inherit" onClick={() => setConfirm(null)} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={busy}
            onClick={async () => {
              if (!confirm) return;
              setBusy(true);
              try {
                await confirm.action();
                setConfirm(null);
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Something went wrong");
              } finally {
                setBusy(false);
              }
            }}
          >
            Yes, go ahead
          </Button>
        </DialogActions>
      </Dialog>

      <NewExamWizard open={wizard} onClose={() => setWizard(false)} onCreated={load} />
    </MainLayout>
  );
}
