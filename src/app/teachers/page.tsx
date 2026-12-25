"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Box,
  Paper,
  Typography,
  Button,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Avatar,
  Chip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  InputAdornment,
  CircularProgress,
  Tooltip,
  Card,
  CardContent,
  Autocomplete,
  Divider,
  Menu,
  ListItemIcon,
  Pagination,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  alpha,
} from "@mui/material";
import {
  Add,
  Edit,
  Delete,
  Search,
  Phone,
  Person,
  School,
  Refresh,
  Close,
  Visibility,
  Groups,
  CheckCircle,
  ExitToApp,
  Payments,
  GridView,
  ViewList,
  MoreVert,
  Event,
  ChevronRight,
  SwapHoriz,
} from "@mui/icons-material";
import { useRouter } from "next/navigation";
import MainLayout from "@/components/layout/MainLayout";
import ImageUpload from "@/components/common/ImageUpload";
import SubstituteTeachersDialog from "@/components/teachers/SubstituteTeachersDialog";
import {
  formatDate,
  maskCNIC,
  maskPhone,
  isValidCNIC,
  isValidEmail,
} from "@/lib/utils";
import { toast } from "sonner";

// Interface for section
interface Section {
  id: string;
  name: string;
  capacity?: number;
  isActive?: boolean;
}

// Interface for class-subject assignment
interface ClassSubjectAssignment {
  classId: string;
  className: string;
  sectionId?: string;
  sectionName?: string;
  subjectId: string;
  subjectName: string;
}

interface Teacher {
  id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  cnic: string;
  gender: string;
  dateOfBirth: string;
  joiningDate: string;
  qualification: string;
  specialization: string | null;
  address: string;
  basicSalary: number;
  isActive: boolean;
  status?: string;
  designation?: string;
  fatherName?: string | null;
  photo?: string | null;
  subjects: {
    id: string;
    subject: { id: string; name: string; code: string };
    classId?: string;
    class?: { id: string; name: string } | null;
  }[];
  classes: { id: string; name: string }[];
}

interface Subject {
  id: string;
  name: string;
  code: string;
}

interface Class {
  id: string;
  name: string;
  displayOrder?: number;
  sections?: Section[];
  subjects?: Subject[];
}

const STATUS_META: Record<string, { label: string; color: string; dim?: boolean }> = {
  ACTIVE: { label: "Active", color: "#2e7d32" },
  ON_LEAVE: { label: "On leave", color: "#ef6c00" },
  INACTIVE: { label: "Inactive", color: "#757575", dim: true },
  RESIGNED: { label: "Left", color: "#c62828", dim: true },
  TERMINATED: { label: "Terminated", color: "#6a1b9a", dim: true },
};

function yearsOfService(joined: string): string {
  const months = Math.max(
    0,
    (new Date().getFullYear() - new Date(joined).getFullYear()) * 12 + new Date().getMonth() - new Date(joined).getMonth()
  );
  if (months < 1) return "new";
  if (months < 12) return `${months} mo`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m ? `${y} yr ${m} mo` : `${y} yr`;
}

interface TeacherStats {
  total: number;
  active: number;
  left: number;
  inactive: number;
  monthlyPayroll: number;
}

export default function TeachersPage() {
  const router = useRouter();
  const [stats, setStats] = useState<TeacherStats | null>(null);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [menu, setMenu] = useState<{ anchor: HTMLElement; teacher: Teacher } | null>(null);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedTeacher, setSelectedTeacher] = useState<Teacher | null>(null);
  const [saving, setSaving] = useState(false);
  const [classSubjectAssignments, setClassSubjectAssignments] = useState<
    ClassSubjectAssignment[]
  >([]);
  const [selectedClass, setSelectedClass] = useState<Class | null>(null);
  const [substitutesOpen, setSubstitutesOpen] = useState(false);
  // Which teacher already teaches each subject of each class ("classId|subjectId")
  const [taken, setTaken] = useState<Map<string, { teacherId: string; teacherName: string }>>(new Map());
  const [selectedSection, setSelectedSection] = useState<Section | null>(null);
  const [availableSections, setAvailableSections] = useState<Section[]>([]);
  const [availableSubjectsForClass, setAvailableSubjectsForClass] = useState<
    Subject[]
  >([]);
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    cnic: "",
    gender: "MALE",
    dateOfBirth: "",
    joiningDate: new Date().toISOString().split("T")[0],
    qualification: "",
    specialization: "",
    address: "",
    basicSalary: 0,
    photo: "",
    fatherName: "",
    designation: "Teacher",
  });

  // Get available subjects for selected class
  const getSubjectsForClass = useCallback((cls: Class | null): Subject[] => {
    if (!cls || !cls.subjects || !Array.isArray(cls.subjects)) {
      return [];
    }
    // Return subjects directly since API already transforms them
    return cls.subjects;
  }, []);

  // Update available sections when class changes
  useEffect(() => {
    if (selectedClass) {
      setAvailableSections(selectedClass.sections || []);
      setSelectedSection(null); // Reset section when class changes
      setAvailableSubjectsForClass(getSubjectsForClass(selectedClass));
    } else {
      setAvailableSections([]);
      setSelectedSection(null);
      setAvailableSubjectsForClass([]);
    }
  }, [selectedClass, getSubjectsForClass]);

  // Set mounted state for smooth transition
  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchTeachers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "12",
        ...(search && { search }),
        ...(statusFilter !== "all" && { status: statusFilter }),
      });

      const res = await fetch(`/api/teachers?${params}`);
      const data = await res.json();

      if (res.ok) {
        setTeachers(data.teachers);
        setTotalPages(data.pagination.totalPages);
        if (data.stats) setStats(data.stats);
      } else {
        toast.error(data.error || "Failed to fetch teachers");
      }
    } catch (error) {
      toast.error("Failed to fetch teachers");
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  const fetchSubjectsAndClasses = async () => {
    try {
      const [subjectsRes, classesRes] = await Promise.all([
        fetch("/api/subjects"),
        fetch("/api/classes"),
      ]);

      if (subjectsRes.ok) {
        const subjectsData = await subjectsRes.json();
        setSubjects(subjectsData.subjects || []);
      }

      if (classesRes.ok) {
        const classesData = await classesRes.json();
        setClasses(classesData.classes || []);
      }
    } catch (error) {
      console.error("Failed to fetch subjects/classes", error);
    }
  };

  // Small delay so typing in the search box doesn't fire a request per key
  useEffect(() => {
    const t = setTimeout(fetchTeachers, 250);
    return () => clearTimeout(t);
  }, [fetchTeachers]);

  // Back to page 1 when the search changes
  useEffect(() => {
    setPage(1);
  }, [search]);

  useEffect(() => {
    fetchSubjectsAndClasses();
  }, []);

  const loadTaken = async () => {
    try {
      const r = await fetch("/api/teachers/assignments");
      if (!r.ok) return;
      const rows: { classId: string; subjectId: string; teacherId: string; teacherName: string }[] = (await r.json()).data ?? [];
      setTaken(new Map(rows.map((x) => [`${x.classId}|${x.subjectId}`, { teacherId: x.teacherId, teacherName: x.teacherName }])));
    } catch {
      /* the server still checks */
    }
  };
  /** Another teacher already teaching this subject in the selected class */
  const takenBy = (subjectId: string) => {
    if (!selectedClass) return null;
    const t = taken.get(`${selectedClass.id}|${subjectId}`);
    return t && t.teacherId !== selectedTeacher?.id ? t : null;
  };

  const handleOpenDialog = (teacher?: Teacher) => {
    loadTaken();
    if (teacher) {
      setSelectedTeacher(teacher);
      setFormData({
        firstName: teacher.firstName,
        lastName: teacher.lastName,
        email: teacher.email,
        phone: teacher.phone,
        cnic: teacher.cnic,
        gender: teacher.gender,
        dateOfBirth: teacher.dateOfBirth?.split("T")[0] || "",
        joiningDate: teacher.joiningDate?.split("T")[0] || "",
        qualification: teacher.qualification,
        specialization: teacher.specialization || "",
        address: teacher.address,
        basicSalary: teacher.basicSalary || 0,
        photo: teacher.photo || "",
        fatherName: teacher.fatherName || "",
        designation: teacher.designation || "Teacher",
      });
      // Extract class-subject assignments from teacher data
      const assignments: ClassSubjectAssignment[] = [];
      if (teacher.subjects) {
        teacher.subjects.forEach((ts) => {
          if (ts.classId && ts.subject) {
            // Use included class data or fall back to looking up in classes list
            const className =
              ts.class?.name ||
              classes.find((c) => c.id === ts.classId)?.name ||
              "Unknown Class";
            assignments.push({
              classId: ts.classId,
              className,
              subjectId: ts.subject.id,
              subjectName: ts.subject.name,
            });
          }
        });
      }
      setClassSubjectAssignments(assignments);
    } else {
      setSelectedTeacher(null);
      setFormData({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        cnic: "",
        gender: "MALE",
        dateOfBirth: "",
        joiningDate: new Date().toISOString().split("T")[0],
        qualification: "",
        specialization: "",
        address: "",
        basicSalary: 0,
        photo: "",
        fatherName: "",
        designation: "Teacher",
      });
      setClassSubjectAssignments([]);
    }
    setSelectedClass(null);
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setSelectedTeacher(null);
    setClassSubjectAssignments([]);
    setSelectedClass(null);
    setSelectedSection(null);
  };

  // Add a class-subject assignment
  const handleAddAssignment = (subject: Subject) => {
    if (!selectedClass) return;

    // Check if this assignment already exists (same class, section, subject)
    const exists = classSubjectAssignments.some(
      (a) =>
        a.classId === selectedClass.id &&
        a.subjectId === subject.id &&
        a.sectionId === (selectedSection?.id || undefined)
    );

    if (exists) {
      toast.error("This subject is already assigned for this class/section");
      return;
    }

    const other = takenBy(subject.id);
    if (other) {
      toast.error(`${subject.name} in ${selectedClass.name} is already taught by ${other.teacherName}`);
      return;
    }

    setClassSubjectAssignments([
      ...classSubjectAssignments,
      {
        classId: selectedClass.id,
        className: selectedClass.name,
        sectionId: selectedSection?.id,
        sectionName: selectedSection?.name,
        subjectId: subject.id,
        subjectName: subject.name,
      },
    ]);
  };

  // Remove a class-subject assignment
  const handleRemoveAssignment = (
    classId: string,
    subjectId: string,
    sectionId?: string
  ) => {
    setClassSubjectAssignments(
      classSubjectAssignments.filter(
        (a) =>
          !(
            a.classId === classId &&
            a.subjectId === subjectId &&
            a.sectionId === sectionId
          )
      )
    );
  };

  const handleSave = async () => {
    if (
      !formData.firstName ||
      !formData.lastName ||
      !formData.email ||
      !formData.cnic
    ) {
      toast.error("Please fill all required fields");
      return;
    }

    setSaving(true);
    try {
      const url = selectedTeacher
        ? `/api/teachers?id=${selectedTeacher.id}`
        : "/api/teachers";
      const method = selectedTeacher ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          classSubjectAssignments,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        toast.success(
          selectedTeacher
            ? "Teacher updated successfully"
            : "Teacher added successfully"
        );
        handleCloseDialog();
        fetchTeachers();
      } else {
        toast.error(data.error || "Failed to save teacher");
      }
    } catch (error) {
      toast.error("Failed to save teacher");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedTeacher) return;

    setSaving(true);
    try {
      const res = await fetch(`/api/teachers?id=${selectedTeacher.id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        toast.success("Teacher deleted successfully");
        setDeleteDialogOpen(false);
        setSelectedTeacher(null);
        fetchTeachers();
      } else {
        const data = await res.json();
        toast.error(data.error || "Failed to delete teacher");
      }
    } catch (error) {
      toast.error("Failed to delete teacher");
    } finally {
      setSaving(false);
    }
  };

  // Opened from a teacher's profile with ?edit=<id>: open the edit dialog
  const [editHandled, setEditHandled] = useState(false);
  useEffect(() => {
    if (editHandled || classes.length === 0) return;
    const editId = new URLSearchParams(window.location.search).get("edit");
    setEditHandled(true);
    if (!editId) return;
    fetch(`/api/teachers/${editId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((t) => t && handleOpenDialog(t))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classes, editHandled]);

  const statusMeta = (t: Teacher) => STATUS_META[t.status || (t.isActive ? "ACTIVE" : "INACTIVE")] ?? STATUS_META.ACTIVE;
  const subjectLabel = (ts: Teacher["subjects"][number]) =>
    ts.class ? `${ts.subject?.name || "Subject"} · ${ts.class.name}` : ts.subject?.name || "Subject";
  const openMenu = (e: React.MouseEvent<HTMLElement>, t: Teacher) => {
    e.stopPropagation();
    setMenu({ anchor: e.currentTarget, teacher: t });
  };

  const statCards = [
    { label: "Total staff", value: stats ? String(stats.total) : "-", icon: <Groups />, color: "#1565c0" },
    { label: "Active", value: stats ? String(stats.active) : "-", icon: <CheckCircle />, color: "#2e7d32" },
    { label: "Left (resigned)", value: stats ? String(stats.left) : "-", icon: <ExitToApp />, color: "#c62828" },
    {
      label: "Monthly payroll",
      value: stats ? `Rs. ${Math.round(stats.monthlyPayroll).toLocaleString()}` : "-",
      icon: <Payments />,
      color: "#ef6c00",
    },
  ];

  const FILTERS: { key: string; label: string; count?: number }[] = [
    { key: "all", label: "All", count: stats?.total },
    { key: "active", label: "Active", count: stats?.active },
    { key: "left", label: "Left", count: stats?.left },
    { key: "inactive", label: "Inactive / on leave", count: stats?.inactive },
  ];

  return (
    <MainLayout>
      <Box
        sx={{
          p: { xs: 2, md: 3 },
          opacity: mounted ? 1 : 0,
          transition: "opacity 0.2s ease-in-out",
        }}
      >
        {/* Header */}
        <Paper
          elevation={0}
          sx={{
            p: { xs: 2.5, md: 3 },
            mb: 3,
            borderRadius: 3,
            color: "white",
            background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 60%, var(--hero-to) 100%)",
            display: "flex",
            alignItems: { xs: "flex-start", md: "center" },
            justifyContent: "space-between",
            flexDirection: { xs: "column", md: "row" },
            gap: 2,
          }}
        >
          <Box>
            <Typography variant="h4" fontWeight={800}>
              Teachers
            </Typography>
            <Typography sx={{ opacity: 0.85 }}>
              Staff directory, subjects, salaries and experience letters
            </Typography>
          </Box>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            <Button
              variant="outlined"
              startIcon={<Payments />}
              onClick={() => router.push("/salary")}
              sx={{ color: "white", borderColor: "rgba(255,255,255,0.6)", "&:hover": { borderColor: "white" } }}
            >
              Salaries
            </Button>
            <Button
              variant="outlined"
              startIcon={<SwapHoriz />}
              onClick={() => setSubstitutesOpen(true)}
              sx={{ color: "white", borderColor: "rgba(255,255,255,0.6)", "&:hover": { borderColor: "white" } }}
            >
              Substitute teachers
            </Button>
            <Button
              variant="contained"
              startIcon={<Add />}
              onClick={() => handleOpenDialog()}
              sx={{ bgcolor: "white", color: "#0d2a5c", "&:hover": { bgcolor: "#e8eefb" } }}
            >
              Add Teacher
            </Button>
          </Box>
        </Paper>

        {/* Stats */}
        <Grid container spacing={2} sx={{ mb: 3 }}>
          {statCards.map((c) => (
            <Grid key={c.label} size={{ xs: 6, md: 3 }}>
              <Paper sx={{ p: 2, borderRadius: 3, display: "flex", alignItems: "center", gap: 1.5 }}>
                <Avatar sx={{ bgcolor: alpha(c.color, 0.12), color: c.color, width: 44, height: 44 }}>{c.icon}</Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={600}>
                    {c.label}
                  </Typography>
                  <Typography variant="h6" fontWeight={800} noWrap>
                    {c.value}
                  </Typography>
                </Box>
              </Paper>
            </Grid>
          ))}
        </Grid>

        {/* Toolbar */}
        <Paper sx={{ p: 1.5, mb: 3, borderRadius: 3, display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap" }}>
          <TextField
            size="small"
            placeholder="Search name, employee ID, CNIC or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ flex: 1, minWidth: 240 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
          <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
            {FILTERS.map((f) => (
              <Chip
                key={f.key}
                label={f.count !== undefined ? `${f.label} (${f.count})` : f.label}
                color={statusFilter === f.key ? "primary" : "default"}
                variant={statusFilter === f.key ? "filled" : "outlined"}
                onClick={() => {
                  setStatusFilter(f.key);
                  setPage(1);
                }}
                sx={{ fontWeight: 600 }}
              />
            ))}
          </Box>
          <Box sx={{ display: "flex", gap: 0.5, ml: "auto" }}>
            <ToggleButtonGroup size="small" exclusive value={view} onChange={(_, v) => v && setView(v)}>
              <ToggleButton value="grid" aria-label="Cards">
                <GridView fontSize="small" />
              </ToggleButton>
              <ToggleButton value="list" aria-label="Table">
                <ViewList fontSize="small" />
              </ToggleButton>
            </ToggleButtonGroup>
            <Tooltip title="Refresh">
              <IconButton onClick={() => fetchTeachers()}>
                <Refresh />
              </IconButton>
            </Tooltip>
          </Box>
        </Paper>

        {/* List */}
        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
            <CircularProgress />
          </Box>
        ) : teachers.length === 0 ? (
          <Paper sx={{ p: 6, textAlign: "center", borderRadius: 3 }}>
            <Person sx={{ fontSize: 48, color: "text.disabled" }} />
            <Typography color="text.secondary" sx={{ mt: 1 }}>
              {search || statusFilter !== "all" ? "No teachers match these filters." : "No teachers yet."}
            </Typography>
            {!search && statusFilter === "all" && (
              <Button startIcon={<Add />} sx={{ mt: 1 }} onClick={() => handleOpenDialog()}>
                Add the first teacher
              </Button>
            )}
          </Paper>
        ) : view === "grid" ? (
          <Grid container spacing={2.5}>
            {teachers.map((teacher) => {
              const st = statusMeta(teacher);
              return (
                <Grid size={{ xs: 12, sm: 6, md: 4, xl: 3 }} key={teacher.id}>
                  <Card
                    onClick={() => router.push(`/teachers/${teacher.id}`)}
                    sx={{
                      height: "100%",
                      borderRadius: 3,
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      borderTop: `4px solid ${st.color}`,
                      transition: "box-shadow .2s, transform .2s",
                      "&:hover": { transform: "translateY(-2px)", boxShadow: "0 10px 30px rgba(13,42,92,0.12)" },
                    }}
                  >
                    <CardContent sx={{ flex: 1, pb: 1 }}>
                      <Box sx={{ display: "flex", gap: 1.5, alignItems: "flex-start" }}>
                        <Avatar
                          src={teacher.photo || undefined}
                          sx={{ width: 56, height: 56, bgcolor: "var(--hero-mid)", fontWeight: 700, opacity: st.dim ? 0.6 : 1 }}
                        >
                          {teacher.firstName?.[0]}
                          {teacher.lastName?.[0]}
                        </Avatar>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography fontWeight={700} noWrap>
                            {teacher.firstName} {teacher.lastName}
                          </Typography>
                          <Typography variant="body2" color="text.secondary" noWrap>
                            {teacher.designation || "Teacher"}
                          </Typography>
                          <Box sx={{ display: "flex", gap: 0.75, mt: 0.5, alignItems: "center" }}>
                            <Chip
                              size="small"
                              label={st.label}
                              sx={{ height: 20, fontSize: 11, fontWeight: 700, bgcolor: alpha(st.color, 0.12), color: st.color }}
                            />
                            <Typography variant="caption" color="text.secondary">
                              {teacher.employeeId}
                            </Typography>
                          </Box>
                        </Box>
                        <IconButton size="small" onClick={(e) => openMenu(e, teacher)}>
                          <MoreVert fontSize="small" />
                        </IconButton>
                      </Box>

                      <Stack spacing={0.75} sx={{ mt: 2, color: "text.secondary" }}>
                        <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                          <Phone sx={{ fontSize: 16 }} />
                          <Typography variant="body2">{teacher.phone || "-"}</Typography>
                        </Box>
                        <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                          <School sx={{ fontSize: 16 }} />
                          <Typography variant="body2" noWrap>
                            {teacher.qualification || "-"}
                          </Typography>
                        </Box>
                        <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                          <Event sx={{ fontSize: 16 }} />
                          <Typography variant="body2" noWrap>
                            Joined {teacher.joiningDate ? formatDate(teacher.joiningDate) : "-"}
                            {teacher.joiningDate ? ` · ${yearsOfService(teacher.joiningDate)}` : ""}
                          </Typography>
                        </Box>
                      </Stack>

                      {teacher.subjects?.length > 0 && (
                        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 1.5 }}>
                          {teacher.subjects.slice(0, 3).map((ts) => (
                            <Chip key={ts.id} size="small" variant="outlined" label={subjectLabel(ts)} sx={{ fontSize: 11 }} />
                          ))}
                          {teacher.subjects.length > 3 && (
                            <Chip size="small" label={`+${teacher.subjects.length - 3}`} sx={{ fontSize: 11 }} />
                          )}
                        </Box>
                      )}
                    </CardContent>
                    <Divider />
                    <Box sx={{ px: 2, py: 1, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <Typography variant="body2" fontWeight={700} color="#0d2a5c">
                        Rs. {(teacher.basicSalary || 0).toLocaleString()}
                        <Typography component="span" variant="caption" color="text.secondary">
                          {" "}
                          / month
                        </Typography>
                      </Typography>
                      <Button size="small" endIcon={<ChevronRight />}>
                        Profile
                      </Button>
                    </Box>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        ) : (
          <TableContainer component={Paper} sx={{ borderRadius: 3 }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ "& th": { fontWeight: 700, bgcolor: "#f3f6fb" } }}>
                  <TableCell>Teacher</TableCell>
                  <TableCell>Employee ID</TableCell>
                  <TableCell>Subjects</TableCell>
                  <TableCell>Phone</TableCell>
                  <TableCell>Joined</TableCell>
                  <TableCell align="right">Basic salary</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right" />
                </TableRow>
              </TableHead>
              <TableBody>
                {teachers.map((teacher) => {
                  const st = statusMeta(teacher);
                  return (
                    <TableRow
                      key={teacher.id}
                      hover
                      sx={{ cursor: "pointer" }}
                      onClick={() => router.push(`/teachers/${teacher.id}`)}
                    >
                      <TableCell>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                          <Avatar src={teacher.photo || undefined} sx={{ width: 34, height: 34, bgcolor: "var(--hero-mid)", fontSize: 14 }}>
                            {teacher.firstName?.[0]}
                          </Avatar>
                          <Box>
                            <Typography variant="body2" fontWeight={700}>
                              {teacher.firstName} {teacher.lastName}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {teacher.designation || "Teacher"}
                            </Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell>{teacher.employeeId}</TableCell>
                      <TableCell sx={{ maxWidth: 260 }}>
                        <Typography variant="body2" noWrap title={teacher.subjects?.map(subjectLabel).join(", ")}>
                          {teacher.subjects?.length ? teacher.subjects.map((s) => s.subject?.name).join(", ") : "-"}
                        </Typography>
                      </TableCell>
                      <TableCell>{teacher.phone}</TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>{teacher.joiningDate ? formatDate(teacher.joiningDate) : "-"}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        Rs. {(teacher.basicSalary || 0).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={st.label}
                          sx={{ fontWeight: 700, bgcolor: alpha(st.color, 0.12), color: st.color }}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <IconButton size="small" onClick={(e) => openMenu(e, teacher)}>
                          <MoreVert fontSize="small" />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        {/* Actions menu */}
        <Menu anchorEl={menu?.anchor} open={!!menu} onClose={() => setMenu(null)} onClick={(e) => e.stopPropagation()}>
          <MenuItem
            onClick={() => {
              router.push(`/teachers/${menu!.teacher.id}`);
              setMenu(null);
            }}
          >
            <ListItemIcon>
              <Visibility fontSize="small" />
            </ListItemIcon>
            View profile
          </MenuItem>
          <MenuItem
            onClick={() => {
              router.push(`/teachers/${menu!.teacher.id}/edit`);
              setMenu(null);
            }}
          >
            <ListItemIcon>
              <Edit fontSize="small" />
            </ListItemIcon>
            Edit details
          </MenuItem>
          <MenuItem
            onClick={() => {
              router.push(`/teachers/${menu!.teacher.id}/experience-letter`);
              setMenu(null);
            }}
          >
            <ListItemIcon>
              <ExitToApp fontSize="small" />
            </ListItemIcon>
            Teacher leaving / experience letter
          </MenuItem>
          <Divider />
          <MenuItem
            onClick={() => {
              setSelectedTeacher(menu!.teacher);
              setDeleteDialogOpen(true);
              setMenu(null);
            }}
            sx={{ color: "error.main" }}
          >
            <ListItemIcon>
              <Delete fontSize="small" color="error" />
            </ListItemIcon>
            Delete
          </MenuItem>
        </Menu>

        {/* Pagination */}
        {totalPages > 1 && (
          <Box sx={{ display: "flex", justifyContent: "center", mt: 3 }}>
            <Pagination count={totalPages} page={page} onChange={(_, p) => setPage(p)} color="primary" shape="rounded" />
          </Box>
        )}

        {/* Add/Edit Dialog */}
        <Dialog
          open={dialogOpen}
          onClose={handleCloseDialog}
          maxWidth="md"
          fullWidth
        >
          <DialogTitle>
            <Box sx={{ display: "flex", justifyContent: "space-between" }}>
              {selectedTeacher ? "Edit Teacher" : "Add New Teacher"}
              <IconButton onClick={handleCloseDialog}>
                <Close />
              </IconButton>
            </Box>
          </DialogTitle>
          <DialogContent dividers>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid
                size={{ xs: 12 }}
                sx={{ display: "flex", justifyContent: "center", mb: 2 }}
              >
                <ImageUpload
                  value={formData.photo}
                  onChange={(path) =>
                    setFormData({ ...formData, photo: path || "" })
                  }
                  type="teacher"
                  size={120}
                  name={`${formData.firstName} ${formData.lastName}`.trim()}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  label="First Name"
                  value={formData.firstName}
                  onChange={(e) =>
                    setFormData({ ...formData, firstName: e.target.value })
                  }
                  required
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  label="Last Name"
                  value={formData.lastName}
                  onChange={(e) =>
                    setFormData({ ...formData, lastName: e.target.value })
                  }
                  required
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  label="Father's Name"
                  value={formData.fatherName}
                  onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Autocomplete
                  freeSolo
                  options={["Teacher", "Senior Teacher", "Subject Specialist", "Lecturer", "Head of Department", "Vice Principal", "Principal"]}
                  value={formData.designation}
                  onInputChange={(_, v) => setFormData({ ...formData, designation: v })}
                  renderInput={(params) => <TextField {...params} label="Designation" />}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  label="Email"
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      email: e.target.value.toLowerCase(),
                    })
                  }
                  required
                  error={
                    formData.email.length > 0 && !isValidEmail(formData.email)
                  }
                  helperText={
                    formData.email.length > 0 && !isValidEmail(formData.email)
                      ? "Invalid email format"
                      : ""
                  }
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  label="Phone"
                  value={formData.phone}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      phone: maskPhone(e.target.value),
                    })
                  }
                  placeholder="03XX-XXXXXXX"
                  helperText="Format: 03XX-XXXXXXX or +92-3XX-XXXXXXX"
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  label="CNIC"
                  value={formData.cnic}
                  onChange={(e) =>
                    setFormData({ ...formData, cnic: maskCNIC(e.target.value) })
                  }
                  required
                  placeholder="XXXXX-XXXXXXX-X"
                  helperText="Format: XXXXX-XXXXXXX-X"
                  error={
                    formData.cnic.length > 0 && !isValidCNIC(formData.cnic)
                  }
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth>
                  <InputLabel>Gender</InputLabel>
                  <Select
                    value={formData.gender}
                    label="Gender"
                    onChange={(e) =>
                      setFormData({ ...formData, gender: e.target.value })
                    }
                  >
                    <MenuItem value="MALE">Male</MenuItem>
                    <MenuItem value="FEMALE">Female</MenuItem>
                    <MenuItem value="OTHER">Other</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  label="Date of Birth"
                  type="date"
                  value={formData.dateOfBirth}
                  onChange={(e) =>
                    setFormData({ ...formData, dateOfBirth: e.target.value })
                  }
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  label="Joining Date"
                  type="date"
                  value={formData.joiningDate}
                  onChange={(e) =>
                    setFormData({ ...formData, joiningDate: e.target.value })
                  }
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  label="Qualification"
                  value={formData.qualification}
                  onChange={(e) =>
                    setFormData({ ...formData, qualification: e.target.value })
                  }
                  placeholder="e.g., M.Sc, B.Ed"
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  label="Specialization"
                  value={formData.specialization}
                  onChange={(e) =>
                    setFormData({ ...formData, specialization: e.target.value })
                  }
                  placeholder="e.g., Mathematics"
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  label="Basic Salary"
                  type="number"
                  value={formData.basicSalary}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      basicSalary: parseFloat(e.target.value) || 0,
                    })
                  }
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">PKR</InputAdornment>
                    ),
                  }}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  fullWidth
                  label="Address"
                  multiline
                  rows={2}
                  value={formData.address}
                  onChange={(e) =>
                    setFormData({ ...formData, address: e.target.value })
                  }
                />
              </Grid>

              {/* Class-Subject Assignments Section */}
              <Grid size={{ xs: 12 }}>
                <Divider sx={{ my: 2 }} />
                <Typography variant="subtitle1" gutterBottom fontWeight="bold">
                  Class & Subject Assignments
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mb: 2 }}
                >
                  Select a class, optionally a section, then add subjects that
                  this teacher will teach.
                </Typography>
              </Grid>

              <Grid size={{ xs: 12, sm: 4 }}>
                <Autocomplete
                  options={classes}
                  getOptionLabel={(option) => option?.name || ""}
                  value={selectedClass}
                  onChange={(_, newValue) => setSelectedClass(newValue)}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Select Class"
                      placeholder="Search classes..."
                    />
                  )}
                  renderOption={(props, option) =>
                    option ? (
                      <li {...props} key={option.id}>
                        {option.name}
                      </li>
                    ) : null
                  }
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 4 }}>
                <Autocomplete
                  options={availableSections}
                  getOptionLabel={(option) => option?.name || ""}
                  value={selectedSection}
                  disabled={!selectedClass}
                  onChange={(_, newValue) => setSelectedSection(newValue)}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Select Section (Optional)"
                      placeholder={
                        selectedClass
                          ? "Search sections..."
                          : "Select a class first"
                      }
                    />
                  )}
                  renderOption={(props, option) =>
                    option ? (
                      <li {...props} key={option.id}>
                        {option.name}
                      </li>
                    ) : null
                  }
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 4 }}>
                <Autocomplete
                  options={availableSubjectsForClass}
                  getOptionLabel={(option) =>
                    option ? `${option.name} (${option.code || ""})` : ""
                  }
                  disabled={!selectedClass}
                  getOptionDisabled={(option) => !!option && !!takenBy(option.id)}
                  onChange={(_, newValue) => {
                    if (newValue) {
                      handleAddAssignment(newValue);
                    }
                  }}
                  value={null}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Add Subject"
                      placeholder={
                        selectedClass
                          ? "Search subjects..."
                          : "Select a class first"
                      }
                    />
                  )}
                  renderOption={(props, option) =>
                    option ? (
                      <li {...props} key={option.id}>
                        {option.name} ({option.code || ""})
                        {takenBy(option.id) && (
                          <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                            taught by {takenBy(option.id)!.teacherName}
                          </Typography>
                        )}
                      </li>
                    ) : null
                  }
                />
              </Grid>

              <Grid size={{ xs: 12 }}>
                <Paper variant="outlined" sx={{ p: 2, minHeight: 100 }}>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mb: 1 }}
                  >
                    Assigned Classes & Subjects:
                  </Typography>
                  {classSubjectAssignments.length === 0 ? (
                    <Typography
                      variant="body2"
                      color="text.disabled"
                      sx={{ textAlign: "center", py: 2 }}
                    >
                      No assignments yet. Select a class and add subjects above.
                    </Typography>
                  ) : (
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                      {classSubjectAssignments.map((assignment) => (
                        <Chip
                          key={`${assignment.classId}-${
                            assignment.sectionId || "all"
                          }-${assignment.subjectId}`}
                          label={`${assignment.className}${
                            assignment.sectionName
                              ? ` (${assignment.sectionName})`
                              : ""
                          } - ${assignment.subjectName}`}
                          onDelete={() =>
                            handleRemoveAssignment(
                              assignment.classId,
                              assignment.subjectId,
                              assignment.sectionId
                            )
                          }
                          color="primary"
                          variant="outlined"
                        />
                      ))}
                    </Box>
                  )}
                </Paper>
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleCloseDialog}>Cancel</Button>
            <Button variant="contained" onClick={handleSave} disabled={saving}>
              {saving ? <CircularProgress size={24} /> : "Save"}
            </Button>
          </DialogActions>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <Dialog
          open={deleteDialogOpen}
          onClose={() => setDeleteDialogOpen(false)}
        >
          <DialogTitle>Confirm Delete</DialogTitle>
          <DialogContent>
            <Typography>
              Are you sure you want to delete teacher{" "}
              <strong>
                {selectedTeacher?.firstName} {selectedTeacher?.lastName}
              </strong>
              ? This action cannot be undone.
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
            <Button
              variant="contained"
              color="error"
              onClick={handleDelete}
              disabled={saving}
            >
              {saving ? <CircularProgress size={24} /> : "Delete"}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
      <SubstituteTeachersDialog open={substitutesOpen} onClose={() => setSubstitutesOpen(false)} />
    </MainLayout>
  );
}
