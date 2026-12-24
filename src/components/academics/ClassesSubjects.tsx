"use client";
// Classes, sections and subjects in one place (Classes page and Subjects page).
// A subject can be for the whole class or for some sections only, e.g. in Class 11
// section A studies Biology and section B Computer Science.
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Autocomplete,
  Avatar,
  AvatarGroup,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  Grid,
  IconButton,
  InputAdornment,
  LinearProgress,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Skeleton,
  Stack,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
  Add,
  Class as ClassIcon,
  Delete,
  Edit,
  Groups,
  MenuBook,
  MoreVert,
  PersonOff,
  Search,
  School,
  ViewModule,
  WarningAmber,
  AutoStories,
  Tune,
  HowToReg,
} from "@mui/icons-material";
import { toast } from "sonner";
import { BRAND, HERO_BG, PremiumDialog, Stat, colorFor, initials, unlockPage } from "./ui";

interface Person {
  id: string;
  firstName: string;
  lastName: string;
}
interface SectionData {
  id: string;
  name: string;
  capacity: number;
  classTeacherId: string | null;
  classTeacher?: Person | null;
  _count?: { students: number };
}
interface SubjectData {
  id: string;
  name: string;
  code: string;
  nameUrdu?: string | null;
  description?: string | null;
  isActive?: boolean;
  classes?: { id: string; name: string; displayOrder?: number }[];
  teachers?: Person[];
}
interface ClassData {
  id: string;
  name: string;
  grade?: number;
  displayOrder?: number;
  description?: string | null;
  sections: SectionData[];
  subjects: SubjectData[];
  subjectLinks?: { subjectId: string; sectionId: string | null; isOptional: boolean }[];
  subjectTeachers?: { subjectId: string; teacher: Person }[];
  _count?: { students: number };
}
interface PlanRow {
  subjectId: string;
  sectionIds: string[] | null;
  isOptional: boolean;
  teacherId: string | null;
}

const nameOf = (p?: Person | null) => (p ? `${p.firstName} ${p.lastName}`.trim() : "");
const cardSx = {
  borderRadius: "16px",
  border: 1,
  borderColor: "divider",
  boxShadow: "0 1px 2px rgba(16,24,40,.04)",
  transition: "box-shadow .2s, border-color .2s",
  "&:hover": { boxShadow: "0 10px 30px rgba(13,42,92,.10)", borderColor: alpha(BRAND.blue, 0.25) },
} as const;

async function send(url: string, method: string, body?: unknown) {
  const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || d.message || "Something went wrong");
  return d;
}

export default function ClassesSubjects({ initialTab = "classes" }: { initialTab?: "classes" | "subjects" }) {
  const [tab, setTab] = useState<"classes" | "subjects">(initialTab);
  const [classes, setClasses] = useState<ClassData[] | null>(null);
  const [subjects, setSubjects] = useState<SubjectData[] | null>(null);
  const [teachers, setTeachers] = useState<Person[]>([]);
  const [search, setSearch] = useState("");

  // Dialogs
  const [classDlg, setClassDlg] = useState<{ cls?: ClassData } | null>(null);
  const [sectionDlg, setSectionDlg] = useState<{ cls: ClassData; section?: SectionData } | null>(null);
  const [subjectDlg, setSubjectDlg] = useState<{ subject?: SubjectData } | null>(null);
  const [planDlg, setPlanDlg] = useState<ClassData | null>(null);
  const [leadDlg, setLeadDlg] = useState<ClassData | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; text: string; run: () => Promise<void> } | null>(null);

  const load = useCallback(async () => {
    const [c, s] = await Promise.all([fetch("/api/classes"), fetch("/api/subjects?limit=500")]);
    if (c.ok) setClasses((await c.json()).classes ?? []);
    else setClasses([]);
    if (s.ok) setSubjects((await s.json()).subjects ?? []);
    else setSubjects([]);
  }, []);
  useEffect(() => {
    // A popup left open on another page must not keep this page from scrolling
    unlockPage();
    load();
    fetch("/api/teachers?limit=500&status=active")
      .then((r) => (r.ok ? r.json() : { teachers: [] }))
      .then((d) => setTeachers(d.teachers ?? []))
      .catch(() => {});
  }, [load]);

  const q = search.trim().toLowerCase();
  const shownClasses = useMemo(
    () => (classes ?? []).filter((c) => !q || c.name.toLowerCase().includes(q) || c.sections.some((s) => `${c.name} ${s.name}`.toLowerCase().includes(q))),
    [classes, q]
  );
  const shownSubjects = useMemo(
    () => (subjects ?? []).filter((s) => !q || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q) || (s.nameUrdu ?? "").includes(search.trim())),
    [subjects, q, search]
  );

  const totals = {
    classes: classes?.length ?? 0,
    sections: (classes ?? []).reduce((n, c) => n + c.sections.length, 0),
    students: (classes ?? []).reduce((n, c) => n + (c._count?.students ?? 0), 0),
    subjects: subjects?.length ?? 0,
  };
  const noTeacher = (classes ?? []).reduce((n, c) => n + c.sections.filter((s) => !s.classTeacherId).length, 0);

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {/* Header */}
      <Paper elevation={0} sx={{ p: { xs: 2.5, md: 3 }, mb: 3, borderRadius: "16px", color: "white", background: HERO_BG, position: "relative", overflow: "hidden" }}>
        <Box sx={{ position: "absolute", right: -60, top: -60, width: 220, height: 220, borderRadius: "50%", bgcolor: "rgba(255,255,255,.06)" }} />
        <Box sx={{ display: "flex", alignItems: { md: "center" }, justifyContent: "space-between", gap: 2, flexDirection: { xs: "column", md: "row" }, position: "relative" }}>
          <Box>
            <Typography variant="h4" fontWeight={800}>
              Classes & subjects
            </Typography>
            <Typography sx={{ opacity: 0.85 }}>Classes, their sections and class teachers, and what each section studies</Typography>
          </Box>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            <Button
              variant="outlined"
              startIcon={<MenuBook />}
              onClick={() => setSubjectDlg({})}
              sx={{ color: "white", borderColor: "rgba(255,255,255,0.6)", borderRadius: "10px", "&:hover": { borderColor: "white", bgcolor: "rgba(255,255,255,.08)" } }}
            >
              New subject
            </Button>
            <Button
              variant="contained"
              startIcon={<Add />}
              onClick={() => setClassDlg({})}
              sx={{ bgcolor: "white", color: BRAND.navy, borderRadius: "10px", fontWeight: 700, boxShadow: "none", "&:hover": { bgcolor: "#e8eefb" } }}
            >
              New class
            </Button>
          </Box>
        </Box>
      </Paper>

      {/* Totals */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {[
          { label: "Classes", value: totals.classes, icon: <ClassIcon />, color: "#1565c0" },
          { label: "Sections", value: totals.sections, icon: <ViewModule />, color: "#6a1b9a" },
          { label: "Students", value: totals.students, icon: <Groups />, color: "#2e7d32" },
          { label: "Subjects", value: totals.subjects, icon: <MenuBook />, color: "#ef6c00" },
        ].map((c) => (
          <Grid key={c.label} size={{ xs: 6, md: 3 }}>
            <Paper elevation={0} sx={{ ...cardSx, p: 2, display: "flex", alignItems: "center", gap: 1.5, "&:hover": undefined }}>
              <Avatar sx={{ bgcolor: alpha(c.color, 0.12), color: c.color, width: 46, height: 46, borderRadius: "12px" }}>{c.icon}</Avatar>
              <Stat label={c.label} value={classes ? c.value.toLocaleString() : "-"} />
            </Paper>
          </Grid>
        ))}
      </Grid>

      {/* Tabs and search */}
      <Box sx={{ display: "flex", gap: 2, alignItems: "center", mb: 2.5, flexWrap: "wrap" }}>
        <ToggleButtonGroup
          exclusive
          value={tab}
          onChange={(_, v) => v && setTab(v)}
          size="small"
          sx={{
            bgcolor: (t) => alpha(t.palette.text.primary, 0.04),
            p: 0.5,
            borderRadius: "12px",
            "& .MuiToggleButton-root": { border: 0, borderRadius: "10px !important", px: 2, textTransform: "none", fontWeight: 700, gap: 1 },
            "& .Mui-selected": { bgcolor: "background.paper !important", boxShadow: "0 1px 3px rgba(0,0,0,.12)", color: `${BRAND.blue} !important` },
          }}
        >
          <ToggleButton value="classes">
            <ClassIcon fontSize="small" /> Classes
          </ToggleButton>
          <ToggleButton value="subjects">
            <MenuBook fontSize="small" /> Subjects
          </ToggleButton>
        </ToggleButtonGroup>
        <TextField
          size="small"
          placeholder={tab === "classes" ? "Search classes or sections" : "Search subjects by name or code"}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ flex: 1, minWidth: 240, maxWidth: 420, "& .MuiOutlinedInput-root": { borderRadius: "12px", bgcolor: "background.paper" } }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> } }}
        />
        {tab === "classes" && noTeacher > 0 && (
          <Chip icon={<PersonOff />} color="warning" variant="outlined" label={`${noTeacher} section${noTeacher > 1 ? "s" : ""} without a class teacher`} sx={{ fontWeight: 600 }} />
        )}
      </Box>

      {tab === "classes" ? (
        <ClassesGrid
          classes={classes}
          shown={shownClasses}
          subjects={subjects ?? []}
          onEditClass={(cls) => setClassDlg({ cls })}
          onDeleteClass={(cls) =>
            setConfirm({
              title: `Delete ${cls.name}?`,
              text: "Its sections and subject list are deleted too. A class with students cannot be deleted.",
              run: async () => {
                await send(`/api/classes?id=${cls.id}`, "DELETE");
                toast.success(`${cls.name} deleted`);
              },
            })
          }
          onAddSection={(cls) => setSectionDlg({ cls })}
          onEditSection={(cls, section) => setSectionDlg({ cls, section })}
          onDeleteSection={(cls, s) =>
            setConfirm({
              title: `Delete ${cls.name} - ${s.name}?`,
              text: "A section with students cannot be deleted. Subjects set only for this section are removed.",
              run: async () => {
                await send(`/api/sections?id=${s.id}`, "DELETE");
                toast.success("Section deleted");
              },
            })
          }
          onPlan={(cls) => setPlanDlg(cls)}
          onClassTeachers={(cls) => setLeadDlg(cls)}
          onNewClass={() => setClassDlg({})}
        />
      ) : (
        <SubjectsGrid
          subjects={subjects}
          shown={shownSubjects}
          onEdit={(subject) => setSubjectDlg({ subject })}
          onDelete={(s) =>
            setConfirm({
              title: `Delete ${s.name}?`,
              text: "It is removed from every class. Marks already entered stay in past results.",
              run: async () => {
                await send(`/api/subjects?id=${s.id}`, "DELETE");
                toast.success(`${s.name} deleted`);
              },
            })
          }
          onNew={() => setSubjectDlg({})}
        />
      )}

      {classDlg && <ClassDialog cls={classDlg.cls} onClose={() => setClassDlg(null)} onSaved={load} />}
      {sectionDlg && <SectionDialog cls={sectionDlg.cls} section={sectionDlg.section} teachers={teachers} classes={classes ?? []} onClose={() => setSectionDlg(null)} onSaved={load} />}
      {subjectDlg && <SubjectDialog subject={subjectDlg.subject} classes={classes ?? []} onClose={() => setSubjectDlg(null)} onSaved={load} />}
      {leadDlg && <ClassTeachersDialog cls={leadDlg} teachers={teachers} classes={classes ?? []} onClose={() => setLeadDlg(null)} onSaved={load} />}
      {planDlg && <PlanDialog cls={planDlg} subjects={subjects ?? []} teachers={teachers} onClose={() => setPlanDlg(null)} onSaved={load} onNewSubject={() => setSubjectDlg({})} />}
      {confirm && <ConfirmDialog {...confirm} onClose={() => setConfirm(null)} onDone={load} />}
    </Box>
  );
}

// ---------------------------------------------------------------- classes

function ClassesGrid(props: {
  classes: ClassData[] | null;
  shown: ClassData[];
  subjects: SubjectData[];
  onEditClass: (c: ClassData) => void;
  onDeleteClass: (c: ClassData) => void;
  onAddSection: (c: ClassData) => void;
  onEditSection: (c: ClassData, s: SectionData) => void;
  onDeleteSection: (c: ClassData, s: SectionData) => void;
  onPlan: (c: ClassData) => void;
  onClassTeachers: (c: ClassData) => void;
  onNewClass: () => void;
}) {
  if (!props.classes) {
    return (
      <Grid container spacing={2.5}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Grid key={i} size={{ xs: 12, md: 6, xl: 4 }}>
            <Skeleton variant="rounded" height={260} sx={{ borderRadius: "16px" }} />
          </Grid>
        ))}
      </Grid>
    );
  }
  if (props.classes.length === 0) {
    return (
      <Empty
        icon={<School />}
        title="No classes yet"
        text="Add your first class. Section A is created with it, and you can add more sections and subjects."
        action={<Button variant="contained" startIcon={<Add />} onClick={props.onNewClass} sx={{ borderRadius: "10px" }}>New class</Button>}
      />
    );
  }
  if (props.shown.length === 0) return <Empty icon={<Search />} title="Nothing found" text="No class or section matches your search." />;
  return (
    <Grid container spacing={2.5}>
      {props.shown.map((c) => (
        <Grid key={c.id} size={{ xs: 12, md: 6, xl: 4 }}>
          <ClassCard {...props} cls={c} />
        </Grid>
      ))}
    </Grid>
  );
}

function ClassCard(props: {
  cls: ClassData;
  subjects: SubjectData[];
  onEditClass: (c: ClassData) => void;
  onDeleteClass: (c: ClassData) => void;
  onAddSection: (c: ClassData) => void;
  onEditSection: (c: ClassData, s: SectionData) => void;
  onDeleteSection: (c: ClassData, s: SectionData) => void;
  onPlan: (c: ClassData) => void;
  onClassTeachers: (c: ClassData) => void;
}) {
  const { cls } = props;
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const grade = cls.grade ?? cls.displayOrder ?? 0;
  const students = cls._count?.students ?? 0;
  const links = cls.subjectLinks ?? [];
  const sectionName = (id: string) => cls.sections.find((s) => s.id === id)?.name ?? "?";
  // One chip per subject: whole class, or the sections that study it
  const subjectChips = cls.subjects.map((s) => {
    const mine = links.filter((l) => l.subjectId === s.id);
    const whole = mine.length === 0 || mine.some((l) => l.sectionId === null);
    const secs = whole ? [] : mine.map((l) => sectionName(l.sectionId!)).sort();
    const teacher = cls.subjectTeachers?.find((t) => t.subjectId === s.id)?.teacher ?? null;
    return { s, whole, secs, optional: mine.some((l) => l.isOptional), teacher };
  });
  const withoutTeacher = subjectChips.filter((c) => !c.teacher).length;

  return (
    <Card elevation={0} sx={{ ...cardSx, height: "100%", display: "flex", flexDirection: "column" }}>
      {/* Title */}
      <Box sx={{ p: 2.25, display: "flex", alignItems: "center", gap: 1.5 }}>
        <Avatar
          variant="rounded"
          sx={{ width: 52, height: 52, borderRadius: "12px", fontWeight: 800, fontSize: 20, color: "white", background: `linear-gradient(135deg, ${BRAND.blue}, ${BRAND.sky})` }}
        >
          {grade > 0 ? grade : initials(cls.name) || "?"}
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h6" fontWeight={800} noWrap>
            {cls.name}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {students} student{students === 1 ? "" : "s"} · {cls.sections.length} section{cls.sections.length === 1 ? "" : "s"} · {cls.subjects.length} subject
            {cls.subjects.length === 1 ? "" : "s"}
          </Typography>
        </Box>
        <IconButton onClick={(e) => setMenu(e.currentTarget)} size="small">
          <MoreVert />
        </IconButton>
        <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)} slotProps={{ paper: { sx: { borderRadius: "12px", minWidth: 190 } } }}>
          <MenuItem onClick={() => (setMenu(null), props.onEditClass(cls))}>
            <ListItemIcon><Edit fontSize="small" /></ListItemIcon>
            <ListItemText>Edit class</ListItemText>
          </MenuItem>
          <MenuItem onClick={() => (setMenu(null), props.onClassTeachers(cls))}>
            <ListItemIcon><HowToReg fontSize="small" /></ListItemIcon>
            <ListItemText>Class teachers</ListItemText>
          </MenuItem>
          <MenuItem onClick={() => (setMenu(null), props.onPlan(cls))}>
            <ListItemIcon><Tune fontSize="small" /></ListItemIcon>
            <ListItemText>Subjects and teachers</ListItemText>
          </MenuItem>
          <MenuItem onClick={() => (setMenu(null), props.onAddSection(cls))}>
            <ListItemIcon><Add fontSize="small" /></ListItemIcon>
            <ListItemText>Add section</ListItemText>
          </MenuItem>
          <Divider />
          <MenuItem onClick={() => (setMenu(null), props.onDeleteClass(cls))} sx={{ color: "error.main" }}>
            <ListItemIcon><Delete fontSize="small" color="error" /></ListItemIcon>
            <ListItemText>Delete class</ListItemText>
          </MenuItem>
        </Menu>
      </Box>

      {/* Sections */}
      <Box sx={{ px: 2.25 }}>
        <Box sx={{ display: "flex", alignItems: "center" }}>
          <Typography variant="overline" color="text.secondary" fontWeight={700} sx={{ letterSpacing: 0.8, flex: 1 }}>
            Sections and class teachers
          </Typography>
          <Button size="small" startIcon={<HowToReg />} onClick={() => props.onClassTeachers(cls)} sx={{ borderRadius: "10px" }}>
            Class teachers
          </Button>
        </Box>
        <Stack spacing={1} sx={{ mt: 0.5 }}>
          {cls.sections.map((s) => {
            const n = s._count?.students ?? 0;
            const full = s.capacity > 0 ? Math.min(100, (n / s.capacity) * 100) : 0;
            return (
              <Box
                key={s.id}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.25,
                  p: 1,
                  pr: 0.5,
                  borderRadius: "12px",
                  bgcolor: (t) => alpha(t.palette.text.primary, 0.025),
                  "&:hover .row-actions": { opacity: 1 },
                }}
              >
                <Avatar sx={{ width: 34, height: 34, borderRadius: "10px", bgcolor: alpha(BRAND.blue, 0.12), color: BRAND.blue, fontWeight: 800, fontSize: 15 }}>{s.name}</Avatar>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  {s.classTeacher ? (
                    <Tooltip title="Class teacher: click to change">
                      <Typography
                        component="button"
                        onClick={() => props.onClassTeachers(cls)}
                        variant="body2"
                        sx={{ display: "block", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", border: 0, p: 0, bgcolor: "transparent", fontFamily: "inherit", fontSize: "0.875rem", lineHeight: 1.43, fontWeight: 700, color: "text.primary", cursor: "pointer", textAlign: "left", "&:hover": { color: BRAND.blue } }}
                      >
                        {nameOf(s.classTeacher)}
                      </Typography>
                    </Tooltip>
                  ) : (
                    <Typography
                      component="button"
                      onClick={() => props.onClassTeachers(cls)}
                      variant="body2"
                      fontWeight={700}
                      color="warning.main"
                      sx={{ display: "flex", alignItems: "center", gap: 0.5, border: 0, p: 0, bgcolor: "transparent", fontFamily: "inherit", fontSize: "0.875rem", lineHeight: 1.43, cursor: "pointer", fontWeight: 700, "&:hover": { textDecoration: "underline" } }}
                      noWrap
                    >
                      <WarningAmber sx={{ fontSize: 16 }} /> Set class teacher
                    </Typography>
                  )}
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <LinearProgress
                      variant="determinate"
                      value={full}
                      color={full >= 100 ? "error" : full >= 85 ? "warning" : "primary"}
                      sx={{ flex: 1, height: 5, borderRadius: "12px", bgcolor: (t) => alpha(t.palette.text.primary, 0.08) }}
                    />
                    <Typography variant="caption" color="text.secondary" sx={{ minWidth: 52, textAlign: "right" }}>
                      {n}/{s.capacity}
                    </Typography>
                  </Box>
                </Box>
                <Box className="row-actions" sx={{ display: "flex", opacity: { xs: 1, md: 0.35 }, transition: "opacity .15s" }}>
                  <Tooltip title="Edit section">
                    <IconButton size="small" onClick={() => props.onEditSection(cls, s)}>
                      <Edit fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Delete section">
                    <IconButton size="small" onClick={() => props.onDeleteSection(cls, s)}>
                      <Delete fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Box>
              </Box>
            );
          })}
          <Button size="small" startIcon={<Add />} onClick={() => props.onAddSection(cls)} sx={{ alignSelf: "flex-start", borderRadius: "10px" }}>
            Add section
          </Button>
        </Stack>
      </Box>

      {/* Subjects */}
      <Box sx={{ px: 2.25, pt: 1, pb: 2.25, mt: "auto" }}>
        <Divider sx={{ mb: 1.25 }} />
        <Box sx={{ display: "flex", alignItems: "center", mb: 0.75 }}>
          <Typography variant="overline" color="text.secondary" fontWeight={700} sx={{ letterSpacing: 0.8, flex: 1 }}>
            Subjects
          </Typography>
          <Button size="small" startIcon={<Tune />} onClick={() => props.onPlan(cls)} sx={{ borderRadius: "10px" }}>
            Subjects and teachers
          </Button>
        </Box>
        {subjectChips.length > 0 && withoutTeacher > 0 && (
          <Typography variant="caption" color="warning.main" fontWeight={600} sx={{ display: "block", mb: 0.75 }}>
            {withoutTeacher} subject{withoutTeacher === 1 ? " has" : "s have"} no teacher yet
          </Typography>
        )}
        {subjectChips.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No subjects yet. Use Subjects and teachers to choose them.
          </Typography>
        ) : (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
            {subjectChips.map(({ s, whole, secs, optional, teacher }) => {
              const col = colorFor(s.name);
              const who = teacher ? `Taught by ${nameOf(teacher)}` : "No teacher yet";
              return (
                <Tooltip
                  key={s.id}
                  title={`${s.name}: ${whole ? "whole class" : `section ${secs.join(", ")} only`}${optional ? ", optional" : ""}. ${who}`}
                >
                  <Chip
                    size="small"
                    avatar={
                      teacher ? (
                        <Avatar sx={{ bgcolor: `${colorFor(nameOf(teacher))} !important`, color: "white !important", fontSize: "10px !important", fontWeight: 700 }}>
                          {initials(nameOf(teacher))}
                        </Avatar>
                      ) : undefined
                    }
                    label={
                      <span>
                        {s.name}
                        {!whole && <b style={{ marginLeft: 4, opacity: 0.8 }}>· {secs.join(", ")}</b>}
                        {optional && <span style={{ marginLeft: 4, opacity: 0.7 }}>(opt)</span>}
                      </span>
                    }
                    sx={{
                      bgcolor: alpha(col, 0.1),
                      color: col,
                      fontWeight: 600,
                      border: whole ? "1px solid transparent" : `1px dashed ${alpha(col, 0.6)}`,
                    }}
                  />
                </Tooltip>
              );
            })}
          </Box>
        )}
      </Box>
    </Card>
  );
}

// ---------------------------------------------------------------- subjects

function SubjectsGrid(props: {
  subjects: SubjectData[] | null;
  shown: SubjectData[];
  onEdit: (s: SubjectData) => void;
  onDelete: (s: SubjectData) => void;
  onNew: () => void;
}) {
  if (!props.subjects) {
    return (
      <Grid container spacing={2.5}>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <Grid key={i} size={{ xs: 12, sm: 6, lg: 4, xl: 3 }}>
            <Skeleton variant="rounded" height={170} sx={{ borderRadius: "16px" }} />
          </Grid>
        ))}
      </Grid>
    );
  }
  if (props.subjects.length === 0) {
    return (
      <Empty
        icon={<AutoStories />}
        title="No subjects yet"
        text="Add the subjects your school teaches, then choose them for each class."
        action={<Button variant="contained" startIcon={<Add />} onClick={props.onNew} sx={{ borderRadius: "10px" }}>New subject</Button>}
      />
    );
  }
  if (props.shown.length === 0) return <Empty icon={<Search />} title="Nothing found" text="No subject matches your search." />;
  return (
    <Grid container spacing={2.5}>
      {props.shown.map((s) => {
        const col = colorFor(s.name);
        const cls = [...(s.classes ?? [])].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
        return (
          <Grid key={s.id} size={{ xs: 12, sm: 6, lg: 4, xl: 3 }}>
            <Card elevation={0} sx={{ ...cardSx, height: "100%", p: 2.25, display: "flex", flexDirection: "column", gap: 1.5, "&:hover .row-actions": { opacity: 1 } }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                <Avatar variant="rounded" sx={{ width: 48, height: 48, borderRadius: "12px", bgcolor: alpha(col, 0.12), color: col, fontWeight: 800 }}>
                  {initials(s.name)}
                </Avatar>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography fontWeight={800} noWrap>
                    {s.name}
                  </Typography>
                  <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                    <Chip size="small" label={s.code} sx={{ height: 20, fontSize: 11, fontWeight: 700, bgcolor: alpha(col, 0.1), color: col }} />
                    {s.nameUrdu && (
                      <Typography variant="body2" color="text.secondary" noWrap sx={{ fontFamily: "'Noto Nastaliq Urdu', serif" }} dir="rtl">
                        {s.nameUrdu}
                      </Typography>
                    )}
                  </Box>
                </Box>
                <Box className="row-actions" sx={{ display: "flex", opacity: { xs: 1, md: 0.35 }, transition: "opacity .15s" }}>
                  <Tooltip title="Edit">
                    <IconButton size="small" onClick={() => props.onEdit(s)}>
                      <Edit fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Delete">
                    <IconButton size="small" onClick={() => props.onDelete(s)}>
                      <Delete fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Box>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  {cls.length ? `Taught in ${cls.length} class${cls.length === 1 ? "" : "es"}` : "Not in any class yet"}
                </Typography>
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 0.5 }}>
                  {cls.slice(0, 8).map((c) => (
                    <Chip key={c.id} size="small" variant="outlined" label={c.name} sx={{ height: 22, fontSize: 12 }} />
                  ))}
                  {cls.length > 8 && <Chip size="small" label={`+${cls.length - 8}`} sx={{ height: 22, fontSize: 12 }} />}
                </Box>
              </Box>
              <Box sx={{ mt: "auto", display: "flex", alignItems: "center", gap: 1 }}>
                {s.teachers?.length ? (
                  <>
                    <AvatarGroup max={4} sx={{ "& .MuiAvatar-root": { width: 26, height: 26, fontSize: 11, fontWeight: 700 } }}>
                      {s.teachers.map((t) => (
                        <Tooltip key={t.id} title={nameOf(t)}>
                          <Avatar sx={{ bgcolor: colorFor(nameOf(t)) }}>{initials(nameOf(t))}</Avatar>
                        </Tooltip>
                      ))}
                    </AvatarGroup>
                    <Typography variant="caption" color="text.secondary">
                      {s.teachers.length} teacher{s.teachers.length === 1 ? "" : "s"}
                    </Typography>
                  </>
                ) : (
                  <Typography variant="caption" color="text.secondary">
                    No teacher yet (Teachers page)
                  </Typography>
                )}
              </Box>
            </Card>
          </Grid>
        );
      })}
    </Grid>
  );
}

function Empty({ icon, title, text, action }: { icon: React.ReactNode; title: string; text: string; action?: React.ReactNode }) {
  return (
    <Paper elevation={0} sx={{ ...cardSx, p: 6, textAlign: "center", "&:hover": undefined }}>
      <Avatar sx={{ mx: "auto", mb: 2, width: 64, height: 64, borderRadius: "16px", bgcolor: alpha(BRAND.blue, 0.1), color: BRAND.blue }}>{icon}</Avatar>
      <Typography variant="h6" fontWeight={800}>
        {title}
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 0.5, mb: action ? 2.5 : 0, maxWidth: 420, mx: "auto" }}>
        {text}
      </Typography>
      {action}
    </Paper>
  );
}

// ---------------------------------------------------------------- popups

function ClassDialog({ cls, onClose, onSaved }: { cls?: ClassData; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(cls?.name ?? "");
  const [grade, setGrade] = useState(String(cls?.grade ?? cls?.displayOrder ?? ""));
  const [description, setDescription] = useState(cls?.description ?? "");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const save = async () => {
    if (!name.trim()) return toast.error("Enter the class name");
    setBusy(true);
    try {
      const body = { name: name.trim(), grade: grade === "" ? 0 : Number(grade), description: description.trim() || null };
      if (cls) await send(`/api/classes?id=${cls.id}`, "PUT", body);
      else await send("/api/classes", "POST", body);
      toast.success(cls ? "Class saved" : `${body.name} added with section A`);
      onSaved();
      setDone(true);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <PremiumDialog
      open={!done}
      onClose={onClose}
      icon={<School />}
      title={cls ? `Edit ${cls.name}` : "New class"}
      subtitle={cls ? "Name, grade and notes" : "Section A is created with the class; add more sections after"}
      primary={{ label: cls ? "Save" : "Add class", onClick: save, busy }}
    >
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 8 }}>
          <TextField autoFocus fullWidth label="Class name" placeholder="e.g. Class 5, Nursery" value={name} onChange={(e) => setName(e.target.value)} />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField
            fullWidth
            label="Grade"
            type="number"
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            helperText="Sets the order in lists"
            slotProps={{ htmlInput: { min: 0, max: 20 } }}
          />
        </Grid>
        <Grid size={12}>
          <TextField fullWidth multiline minRows={2} label="Notes (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
        </Grid>
      </Grid>
    </PremiumDialog>
  );
}

function SectionDialog({
  cls,
  section,
  teachers,
  classes,
  onClose,
  onSaved,
}: {
  cls: ClassData;
  section?: SectionData;
  teachers: Person[];
  classes: ClassData[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const used = new Set(cls.sections.filter((s) => s.id !== section?.id).map((s) => s.name.toUpperCase()));
  const nextName = "ABCDEFGHIJ".split("").find((l) => !used.has(l)) ?? "";
  const [name, setName] = useState(section?.name ?? nextName);
  const [capacity, setCapacity] = useState(String(section?.capacity ?? 40));
  const [teacher, setTeacher] = useState<Person | null>(teachers.find((t) => t.id === section?.classTeacherId) ?? section?.classTeacher ?? null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  // Which section each teacher already leads (one class each)
  const leads = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of classes) for (const s of c.sections) if (s.classTeacherId && s.id !== section?.id) m.set(s.classTeacherId, `${c.name} - ${s.name}`);
    return m;
  }, [classes, section]);
  const save = async () => {
    if (!name.trim()) return toast.error("Enter the section name");
    if (used.has(name.trim().toUpperCase())) return toast.error(`${cls.name} already has section ${name.trim()}`);
    setBusy(true);
    try {
      const body = { name: name.trim(), capacity: Number(capacity) || 40, classTeacherId: teacher?.id ?? null, classId: cls.id };
      if (section) await send(`/api/sections?id=${section.id}`, "PUT", body);
      else await send("/api/sections", "POST", body);
      toast.success(section ? "Section saved" : `Section ${body.name} added`);
      onSaved();
      setDone(true);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <PremiumDialog
      open={!done}
      onClose={onClose}
      icon={<ViewModule />}
      color="#6a1b9a"
      title={section ? `${cls.name} - ${section.name}` : `New section in ${cls.name}`}
      subtitle="The class teacher marks this section's attendance"
      primary={{ label: section ? "Save" : "Add section", onClick: save, busy }}
    >
      <Grid container spacing={2}>
        <Grid size={{ xs: 6 }}>
          <TextField autoFocus fullWidth label="Section" placeholder="A" value={name} onChange={(e) => setName(e.target.value.toUpperCase().slice(0, 20))} />
        </Grid>
        <Grid size={{ xs: 6 }}>
          <TextField fullWidth label="Seats" type="number" value={capacity} onChange={(e) => setCapacity(e.target.value)} slotProps={{ htmlInput: { min: 1, max: 200 } }} />
        </Grid>
        <Grid size={12}>
          <Autocomplete
            options={teachers}
            value={teacher}
            onChange={(_, v) => setTeacher(v)}
            getOptionLabel={nameOf}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            getOptionDisabled={(t) => leads.has(t.id)}
            renderOption={(p, t) => (
              <li {...p} key={t.id}>
                <Avatar sx={{ width: 28, height: 28, mr: 1.25, fontSize: 12, bgcolor: colorFor(nameOf(t)) }}>{initials(nameOf(t))}</Avatar>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="body2" fontWeight={600}>
                    {nameOf(t)}
                  </Typography>
                  {leads.has(t.id) && (
                    <Typography variant="caption" color="text.secondary">
                      Class teacher of {leads.get(t.id)}
                    </Typography>
                  )}
                </Box>
              </li>
            )}
            renderInput={(p) => <TextField {...p} label="Class teacher" placeholder="Choose a teacher" helperText="A teacher can be class teacher of one section" />}
          />
        </Grid>
      </Grid>
    </PremiumDialog>
  );
}

function SubjectDialog({ subject, classes, onClose, onSaved }: { subject?: SubjectData; classes: ClassData[]; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(subject?.name ?? "");
  const [code, setCode] = useState(subject?.code ?? "");
  const [codeTouched, setCodeTouched] = useState(!!subject);
  const [nameUrdu, setNameUrdu] = useState(subject?.nameUrdu ?? "");
  const [description, setDescription] = useState(subject?.description ?? "");
  const [inClasses, setInClasses] = useState<ClassData[]>(classes.filter((c) => subject?.classes?.some((x) => x.id === c.id)));
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const suggest = (n: string) =>
    n
      .trim()
      .split(/\s+/)
      .map((w, i, a) => (a.length > 1 ? w.slice(0, 3) : w.slice(0, 4)))
      .join("")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 8);
  const save = async () => {
    if (!name.trim() || !code.trim()) return toast.error("Enter the subject name and code");
    setBusy(true);
    try {
      const body = { name: name.trim(), code: code.trim().toUpperCase(), nameUrdu: nameUrdu.trim() || null, description: description.trim() || null, classIds: inClasses.map((c) => c.id) };
      if (subject) await send(`/api/subjects?id=${subject.id}`, "PUT", body);
      else await send("/api/subjects", "POST", body);
      toast.success(subject ? "Subject saved" : `${body.name} added`);
      onSaved();
      setDone(true);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const col = colorFor(name || "Subject");
  return (
    <PremiumDialog
      open={!done}
      onClose={onClose}
      icon={<MenuBook />}
      color={col}
      title={subject ? `Edit ${subject.name}` : "New subject"}
      subtitle="Choose the classes here, or per section from a class's Subjects"
      primary={{ label: subject ? "Save" : "Add subject", onClick: save, busy }}
      maxWidth="sm"
    >
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 8 }}>
          <TextField
            autoFocus
            fullWidth
            label="Subject name"
            placeholder="e.g. Computer Science"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!codeTouched) setCode(suggest(e.target.value));
            }}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField
            fullWidth
            label="Code"
            value={code}
            onChange={(e) => {
              setCodeTouched(true);
              setCode(e.target.value.toUpperCase());
            }}
            helperText="Short and unique"
          />
        </Grid>
        <Grid size={12}>
          <TextField fullWidth label="Urdu name (optional)" value={nameUrdu} onChange={(e) => setNameUrdu(e.target.value)} slotProps={{ htmlInput: { dir: "rtl" } }} />
        </Grid>
        <Grid size={12}>
          <Autocomplete
            multiple
            options={classes}
            value={inClasses}
            onChange={(_, v) => setInClasses(v)}
            getOptionLabel={(c) => c.name}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            disableCloseOnSelect
            renderInput={(p) => <TextField {...p} label="Taught in" placeholder="Classes (whole class)" />}
          />
        </Grid>
        <Grid size={12}>
          <TextField fullWidth multiline minRows={2} label="Notes (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
        </Grid>
      </Grid>
    </PremiumDialog>
  );
}

/** What a class studies: each subject for the whole class or for chosen sections. */
function PlanDialog({
  cls,
  subjects,
  teachers,
  onClose,
  onSaved,
  onNewSubject,
}: {
  cls: ClassData;
  subjects: SubjectData[];
  teachers: Person[];
  onClose: () => void;
  onSaved: () => void;
  onNewSubject: () => void;
}) {
  const [rows, setRows] = useState<PlanRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const sections = [...cls.sections].sort((a, b) => a.name.localeCompare(b.name));
  const byId = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  useEffect(() => {
    fetch(`/api/class-subjects/plan?classId=${cls.id}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setRows((d.data ?? []).map((r: PlanRow) => ({ ...r, teacherId: r.teacherId ?? null }))))
      .catch(() => {
        toast.error("Could not load this class's subjects");
        setRows([]);
      });
  }, [cls.id]);

  const update = (id: string, patch: Partial<PlanRow>) => setRows((r) => (r ?? []).map((x) => (x.subjectId === id ? { ...x, ...patch } : x)));
  const toggleSection = (row: PlanRow, sid: string) => {
    const cur = row.sectionIds ?? [];
    const next = cur.includes(sid) ? cur.filter((x) => x !== sid) : [...cur, sid];
    // All sections picked is the same as the whole class
    update(row.subjectId, { sectionIds: next.length === 0 || next.length === sections.length ? null : next });
  };
  const missing = subjects.filter((s) => !(rows ?? []).some((r) => r.subjectId === s.id));
  const sorted = [...(rows ?? [])].sort((a, b) => (byId.get(a.subjectId)?.name ?? "").localeCompare(byId.get(b.subjectId)?.name ?? ""));
  const split = (rows ?? []).filter((r) => r.sectionIds).length;

  const save = async () => {
    setBusy(true);
    try {
      await send("/api/class-subjects/plan", "PUT", { classId: cls.id, items: rows ?? [] });
      toast.success(`Subjects of ${cls.name} saved`);
      onSaved();
      setDone(true);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PremiumDialog
      open={!done}
      onClose={onClose}
      icon={<Tune />}
      color="#ef6c00"
      title={`Subjects and teachers of ${cls.name}`}
      subtitle={sections.length > 1 ? "Each subject: its teacher, and whether the whole class or only some sections study it" : "Each subject this class studies and who teaches it"}
      maxWidth="lg"
      primary={{ label: "Save subjects", onClick: save, busy, disabled: !rows }}
      footerStart={
        rows && (
          <Typography variant="body2" color="text.secondary">
            {rows.length} subject{rows.length === 1 ? "" : "s"}
            {split ? ` · ${split} for some sections only` : ""}
            {rows.some((r) => !r.teacherId) ? ` · ${rows.filter((r) => !r.teacherId).length} without a teacher` : ""}
          </Typography>
        )
      }
    >
      {sections.length > 1 && (
        <Alert severity="info" icon={<ViewModule />} sx={{ mb: 2, borderRadius: "12px" }}>
          Example: in Class 11, pick <b>A</b> for Biology and <b>B</b> for Computer Science. Students then see, and are marked in, only their section&apos;s subjects.
        </Alert>
      )}

      <Autocomplete
        options={missing}
        value={null}
        onChange={(_, s) => s && setRows((r) => [...(r ?? []), { subjectId: s.id, sectionIds: null, isOptional: false, teacherId: null }])}
        getOptionLabel={(s) => `${s.name} (${s.code})`}
        blurOnSelect
        clearOnBlur
        noOptionsText={
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            All subjects are added.
            <Button size="small" onClick={onNewSubject}>
              New subject
            </Button>
          </Box>
        }
        renderOption={(p, s) => (
          <li {...p} key={s.id}>
            <Avatar variant="rounded" sx={{ width: 28, height: 28, mr: 1.25, borderRadius: "8px", fontSize: 12, fontWeight: 800, bgcolor: alpha(colorFor(s.name), 0.14), color: colorFor(s.name) }}>
              {initials(s.name)}
            </Avatar>
            {s.name}
            <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>
              {s.code}
            </Typography>
          </li>
        )}
        renderInput={(p) => <TextField {...p} placeholder="Add a subject to this class" size="small" />}
        sx={{ mb: 2 }}
      />

      {!rows ? (
        <Stack spacing={1}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} variant="rounded" height={56} sx={{ borderRadius: "12px" }} />
          ))}
        </Stack>
      ) : rows.length === 0 ? (
        <Typography color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
          No subjects yet. Add them above.
        </Typography>
      ) : (
        <Stack spacing={1}>
          {sorted.map((row) => {
            const s = byId.get(row.subjectId);
            const col = colorFor(s?.name ?? "?");
            return (
              <Box
                key={row.subjectId}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.5,
                  flexWrap: { xs: "wrap", sm: "nowrap" },
                  p: 1.25,
                  borderRadius: "12px",
                  border: 1,
                  borderColor: row.sectionIds ? alpha(col, 0.45) : "divider",
                  borderStyle: row.sectionIds ? "dashed" : "solid",
                  bgcolor: row.sectionIds ? alpha(col, 0.03) : "background.paper",
                }}
              >
                <Avatar variant="rounded" sx={{ width: 38, height: 38, borderRadius: "10px", fontSize: 13, fontWeight: 800, bgcolor: alpha(col, 0.14), color: col }}>
                  {initials(s?.name ?? "?")}
                </Avatar>
                <Box sx={{ flex: 1, minWidth: 140 }}>
                  <Typography fontWeight={700} noWrap>
                    {s?.name ?? "Removed subject"}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {row.sectionIds ? `Section ${sections.filter((x) => row.sectionIds!.includes(x.id)).map((x) => x.name).join(", ")} only` : "Whole class"}
                  </Typography>
                </Box>
                <Autocomplete
                  size="small"
                  options={teachers}
                  value={teachers.find((t) => t.id === row.teacherId) ?? null}
                  onChange={(_, t) => update(row.subjectId, { teacherId: t?.id ?? null })}
                  getOptionLabel={nameOf}
                  isOptionEqualToValue={(a, b) => a.id === b.id}
                  sx={{ width: 220, flexShrink: 0 }}
                  renderOption={(p, t) => (
                    <li {...p} key={t.id}>
                      <Avatar sx={{ width: 24, height: 24, mr: 1, fontSize: 11, bgcolor: colorFor(nameOf(t)) }}>{initials(nameOf(t))}</Avatar>
                      {nameOf(t)}
                    </li>
                  )}
                  renderInput={(p) => <TextField {...p} placeholder="Subject teacher" />}
                />
                {sections.length > 1 && (
                  <ToggleButtonGroup
                    size="small"
                    sx={{
                      "& .MuiToggleButton-root": { px: 1.25, py: 0.4, textTransform: "none", fontWeight: 700 },
                      "& .MuiToggleButton-root.Mui-selected": { bgcolor: alpha(BRAND.blue, 0.12), color: BRAND.blue, borderColor: alpha(BRAND.blue, 0.35) },
                    }}
                  >
                    <ToggleButton value="all" selected={!row.sectionIds} onClick={() => update(row.subjectId, { sectionIds: null })}>
                      Whole class
                    </ToggleButton>
                    {sections.map((sec) => (
                      <ToggleButton key={sec.id} value={sec.id} selected={!!row.sectionIds?.includes(sec.id)} onClick={() => toggleSection(row, sec.id)}>
                        {sec.name}
                      </ToggleButton>
                    ))}
                  </ToggleButtonGroup>
                )}
                <Tooltip title="Optional: students choose whether to take it">
                  <Box sx={{ display: "flex", alignItems: "center" }}>
                    <Switch size="small" checked={row.isOptional} onChange={(e) => update(row.subjectId, { isOptional: e.target.checked })} />
                    <Typography variant="caption" color="text.secondary" sx={{ mr: 0.5 }}>
                      Optional
                    </Typography>
                  </Box>
                </Tooltip>
                <Tooltip title="Remove from this class">
                  <IconButton size="small" onClick={() => setRows((r) => (r ?? []).filter((x) => x.subjectId !== row.subjectId))}>
                    <Delete fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>
            );
          })}
        </Stack>
      )}
    </PremiumDialog>
  );
}

function ConfirmDialog({ title, text, run, onClose, onDone }: { title: string; text: string; run: () => Promise<void>; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <PremiumDialog
      open={!done}
      onClose={onClose}
      icon={<Delete />}
      color="#d32f2f"
      title={title}
      maxWidth="xs"
      primary={{
        label: "Delete",
        color: "error",
        busy,
        onClick: async () => {
          setBusy(true);
          try {
            await run();
            onDone();
            setDone(true);
          } catch (e) {
            toast.error((e as Error).message);
          } finally {
            setBusy(false);
          }
        },
      }}
    >
      <Typography color="text.secondary">{text}</Typography>
    </PremiumDialog>
  );
}


/** One place to set the class teacher of every section of a class. */
function ClassTeachersDialog({
  cls,
  teachers,
  classes,
  onClose,
  onSaved,
}: {
  cls: ClassData;
  teachers: Person[];
  classes: ClassData[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const sections = [...cls.sections].sort((a, b) => a.name.localeCompare(b.name));
  const [pick, setPick] = useState<Record<string, string | null>>(() => Object.fromEntries(sections.map((s) => [s.id, s.classTeacherId])));
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  // Teachers already leading a section of another class (one section each)
  const elsewhere = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of classes) if (c.id !== cls.id) for (const s of c.sections) if (s.classTeacherId) m.set(s.classTeacherId, `${c.name} - ${s.name}`);
    return m;
  }, [classes, cls.id]);
  const changed = sections.filter((s) => (pick[s.id] ?? null) !== (s.classTeacherId ?? null));

  const save = async () => {
    setBusy(true);
    try {
      // Free the changed sections first, so two teachers can swap sections
      for (const s of changed) if (s.classTeacherId) await send(`/api/sections?id=${s.id}`, "PUT", { classTeacherId: null });
      for (const s of changed) if (pick[s.id]) await send(`/api/sections?id=${s.id}`, "PUT", { classTeacherId: pick[s.id] });
      toast.success(changed.length === 1 ? "Class teacher saved" : `${changed.length} class teachers saved`);
      onSaved();
      setDone(true);
    } catch (e) {
      toast.error((e as Error).message);
      onSaved();
    } finally {
      setBusy(false);
    }
  };

  return (
    <PremiumDialog
      open={!done}
      onClose={onClose}
      icon={<HowToReg />}
      color="#00897b"
      title={`Class teachers of ${cls.name}`}
      subtitle="The class teacher marks attendance and looks after the section. A teacher leads one section."
      primary={{ label: "Save", onClick: save, busy, disabled: changed.length === 0 }}
      footerStart={
        <Typography variant="body2" color="text.secondary">
          {changed.length ? `${changed.length} change${changed.length === 1 ? "" : "s"}` : "No changes yet"}
        </Typography>
      }
    >
      <Stack spacing={1.25}>
        {sections.map((s) => {
          const takenHere = new Set(Object.entries(pick).filter(([sid, t]) => sid !== s.id && t).map(([, t]) => t as string));
          const value = teachers.find((t) => t.id === pick[s.id]) ?? (s.classTeacher && s.classTeacher.id === pick[s.id] ? s.classTeacher : null);
          return (
            <Box key={s.id} sx={{ display: "flex", alignItems: "center", gap: 1.5, p: 1.25, borderRadius: "12px", border: 1, borderColor: "divider" }}>
              <Avatar sx={{ width: 40, height: 40, borderRadius: "10px", bgcolor: alpha(BRAND.blue, 0.12), color: BRAND.blue, fontWeight: 800 }}>{s.name}</Avatar>
              <Box sx={{ width: 110 }}>
                <Typography fontWeight={700}>Section {s.name}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {s._count?.students ?? 0} students
                </Typography>
              </Box>
              <Autocomplete
                size="small"
                sx={{ flex: 1 }}
                options={teachers}
                value={value}
                onChange={(_, t) => setPick((p) => ({ ...p, [s.id]: t?.id ?? null }))}
                getOptionLabel={nameOf}
                isOptionEqualToValue={(a, b) => a.id === b.id}
                getOptionDisabled={(t) => elsewhere.has(t.id) || takenHere.has(t.id)}
                renderOption={(p, t) => (
                  <li {...p} key={t.id}>
                    <Avatar sx={{ width: 28, height: 28, mr: 1.25, fontSize: 12, bgcolor: colorFor(nameOf(t)) }}>{initials(nameOf(t))}</Avatar>
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="body2" fontWeight={600}>
                        {nameOf(t)}
                      </Typography>
                      {(elsewhere.has(t.id) || takenHere.has(t.id)) && (
                        <Typography variant="caption" color="text.secondary">
                          {elsewhere.has(t.id) ? `Class teacher of ${elsewhere.get(t.id)}` : "Chosen for another section here"}
                        </Typography>
                      )}
                    </Box>
                  </li>
                )}
                renderInput={(p) => <TextField {...p} placeholder="Choose the class teacher" />}
              />
            </Box>
          );
        })}
      </Stack>
    </PremiumDialog>
  );
}
