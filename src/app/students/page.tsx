"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Box,
  Typography,
  Button,
  Paper,
  TextField,
  InputAdornment,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  IconButton,
  Chip,
  Avatar,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Card,
  CardContent,
  CircularProgress,
  Divider,
  Grid,
  Pagination,
  ToggleButton,
  ToggleButtonGroup,
  alpha,
} from "@mui/material";
import {
  Add as AddIcon,
  Search as SearchIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
  Archive as ArchiveIcon,
  Unarchive as UnarchiveIcon,
  FilterList as FilterIcon,
  Download as DownloadIcon,
  Phone as PhoneIcon,
  School as SchoolIcon,
  ViewList as ViewListIcon,
  GridView as GridViewIcon,
  UploadFile as UploadIcon,
} from "@mui/icons-material";
import MainLayout from "@/components/layout/MainLayout";
import SimpleTable, { SimpleColumn } from "@/components/common/SimpleTable";
import StatusBadge from "@/components/common/StatusBadge";
import { debounce, formatName } from "@/lib/utils";
import { toast } from "sonner";
import { usePermissions } from "@/hooks/usePermissions";
import { Permission } from "@/lib/permissions";
import { useAcademicSession } from "@/components/providers/AcademicSessionProvider";
import StudentLifecycleDialog, { LifecycleMode } from "@/components/students/StudentLifecycleDialog";

interface Student {
  id: string;
  studentId: string;
  registrationNo: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  photo?: string;
  dateOfBirth: string;
  gender: string;
  status: string;
  class: { id: string; name: string };
  section: { id: string; name: string };
  guardianName: string;
  guardianRelation: string;
  guardianPhone: string;
  address?: string;
  createdAt: string;
  feeVouchers?: Array<{
    month: number;
    year: number;
    balanceDue: number;
    status: string;
  }>;
}

// Key details that may have been skipped at admission (all fields are optional)
function missingDetails(s: Student): string[] {
  const missing: string[] = [];
  if (!s.lastName) missing.push("Last name");
  if (!s.dateOfBirth) missing.push("Date of birth");
  if (!s.gender) missing.push("Gender");
  if (!s.class) missing.push("Class");
  if (!s.section) missing.push("Section");
  if (!s.address) missing.push("Address");
  if (!s.guardianName) missing.push("Guardian name");
  if (!s.guardianPhone) missing.push("Guardian phone");
  return missing;
}

interface ClassOption {
  id: string;
  name: string;
  sections: { id: string; name: string }[];
}

export default function StudentsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { can } = usePermissions();
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<Student[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [sectionFilter, setSectionFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [incompleteFilter, setIncompleteFilter] = useState(false);
  const { selectedSession } = useAcademicSession();
  const sessionId = selectedSession?.id ?? "";
  const [classes, setClasses] = useState<ClassOption[]>([]);
  // Archive / restore / permanent delete
  const [lifecycle, setLifecycle] = useState<{ mode: LifecycleMode; student: Student } | null>(null);
  // Table by default; the choice is remembered on this computer
  const [view, setView] = useState<"table" | "cards">("table");
  useEffect(() => {
    try {
      if (localStorage.getItem("students.view") === "cards") setView("cards");
    } catch {
      // storage unavailable: keep the default
    }
  }, []);
  const changeView = (v: "table" | "cards") => {
    setView(v);
    try {
      localStorage.setItem("students.view", v);
    } catch {
      // ignore
    }
  };

  // Permission checks
  const canCreateStudent = can(Permission.CREATE_STUDENT);
  const canUpdateStudent = can(Permission.UPDATE_STUDENT);
  const canDeleteStudent = can(Permission.DELETE_STUDENT);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  // Fetch classes for filter
  useEffect(() => {
    const fetchClasses = async () => {
      try {
        const response = await fetch("/api/classes");
        if (response.ok) {
          const data = await response.json();
          setClasses(data.classes || data.data || []);
        }
      } catch (error) {
        console.error("Failed to fetch classes:", error);
      }
    };

    if (status === "authenticated") {
      fetchClasses();
    }
  }, [status]);

  // Fetch students
  const fetchStudents = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
      });

      if (search) params.append("search", search);
      if (classFilter) params.append("classId", classFilter);
      if (sectionFilter) params.append("sectionId", sectionFilter);
      if (statusFilter) params.append("status", statusFilter);
      if (sessionId) params.append("academicYearId", sessionId);
      if (incompleteFilter) params.append("incomplete", "1");

      const response = await fetch(`/api/students?${params.toString()}`);
      if (response.ok) {
        const data = await response.json();
        setStudents(data.data || []);
        setTotal(data.pagination?.total || 0);
      }
    } catch (error) {
      console.error("Failed to fetch students:", error);
      toast.error("Failed to load students");
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, classFilter, sectionFilter, statusFilter, sessionId, incompleteFilter]);

  useEffect(() => {
    if (status === "authenticated") {
      fetchStudents();
    }
  }, [status, fetchStudents]);

  // Debounced search
  const debouncedSearch = useCallback(
    debounce((value: string) => {
      setSearch(value);
      setPage(1);
    }, 500),
    []
  );


  // Check if student is a defaulter (has unpaid fees older than 2 months)
  const isDefaulter = (student: Student): boolean => {
    if (!student.feeVouchers || student.feeVouchers.length === 0) {
      return false;
    }

    const today = new Date();
    const twoMonthsAgo = new Date(
      today.getFullYear(),
      today.getMonth() - 2,
      today.getDate()
    );

    return student.feeVouchers.some((voucher) => {
      if (voucher.balanceDue <= 0) return false;

      // Session fees are payable all session: overdue only after their due date
      if (voucher.month === 13) {
        const due = (voucher as { dueDate?: string }).dueDate;
        return !!due && new Date(due) < today;
      }

      // Create date from voucher month and year
      const voucherDate = new Date(voucher.year, voucher.month - 1, 1);

      // Check if voucher is older than 2 months
      return voucherDate < twoMonthsAgo;
    });
  };

  const initials = (s: Student) => `${s.firstName?.[0] ?? ""}${s.lastName?.[0] ?? ""}`.toUpperCase() || "?";
  const duesOf = (s: Student) => (s.feeVouchers ?? []).reduce((n, v) => n + (v.balanceDue || 0), 0);
  const avatarColor = (s: Student) => (s.gender === "FEMALE" ? "#ad1457" : "#1a4a9c");

  const Badges = ({ row }: { row: Student }) => (
    <>
      {missingDetails(row).length > 0 && (
        <Tooltip title={`Missing: ${missingDetails(row).join(", ")}`}>
          <Chip
            label="Incomplete"
            size="small"
            color="warning"
            variant="outlined"
            onClick={(e) => {
              e.stopPropagation();
              router.push(`/students/${row.id}/edit`);
            }}
            sx={{ height: 20, fontSize: "0.65rem", fontWeight: 700 }}
          />
        </Tooltip>
      )}
      {isDefaulter(row) && <Chip label="Defaulter" size="small" color="error" sx={{ height: 20, fontSize: "0.65rem", fontWeight: 700 }} />}
    </>
  );

  const DuesChip = ({ row }: { row: Student }) => {
    const dues = duesOf(row);
    return dues > 0 ? (
      <Chip
        size="small"
        label={`Rs. ${Math.round(dues).toLocaleString()}`}
        sx={{ fontWeight: 700, bgcolor: alpha("#d32f2f", 0.1), color: "#c62828" }}
      />
    ) : (
      <Chip size="small" label="Clear" sx={{ fontWeight: 700, bgcolor: alpha("#2e7d32", 0.1), color: "#2e7d32" }} />
    );
  };

  const Actions = ({ row }: { row: Student }) => (
    <Box sx={{ display: "flex", gap: 0.25 }} onClick={(e) => e.stopPropagation()}>
      <Tooltip title="View profile">
        <IconButton size="small" onClick={() => router.push(`/students/${row.id}`)}>
          <ViewIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      {canUpdateStudent && (
        <Tooltip title="Edit">
          <IconButton size="small" onClick={() => router.push(`/students/${row.id}/edit`)}>
            <EditIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
      {canUpdateStudent &&
        (row.status === "INACTIVE" ? (
          <Tooltip title="Restore (make active)">
            <IconButton size="small" color="success" onClick={() => setLifecycle({ mode: "restore", student: row })}>
              <UnarchiveIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        ) : (
          <Tooltip title="Archive (deactivate, keep records)">
            <IconButton size="small" color="warning" onClick={() => setLifecycle({ mode: "archive", student: row })}>
              <ArchiveIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        ))}
      {canDeleteStudent && (
        <Tooltip title="Delete permanently">
          <IconButton size="small" color="error" onClick={() => setLifecycle({ mode: "delete", student: row })}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
    </Box>
  );

  const columns: SimpleColumn<Student>[] = [
    {
      id: "name",
      label: "Student",
      minWidth: 240,
      renderCell: (row: Student) => (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <Avatar
            src={row.photo || undefined}
            sx={{ width: 40, height: 40, fontSize: 15, fontWeight: 700, bgcolor: avatarColor(row) }}
          >
            {initials(row)}
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
              <Typography variant="body2" fontWeight={700}>
                {formatName(row.firstName, row.lastName)}
              </Typography>
              <Badges row={row} />
            </Box>
            <Typography variant="caption" color="text.secondary">
              {row.registrationNo}
            </Typography>
          </Box>
        </Box>
      ),
    },
    {
      id: "class",
      label: "Class",
      minWidth: 120,
      renderCell: (row: Student) =>
        row.class ? (
          <Chip
            label={`${row.class.name}${row.section ? ` · ${row.section.name}` : ""}`}
            size="small"
            sx={{ fontWeight: 600, bgcolor: alpha("#1a4a9c", 0.08), color: "#1a4a9c" }}
          />
        ) : (
          <Typography variant="body2" color="text.disabled">
            Not assigned
          </Typography>
        ),
    },
    {
      id: "guardian",
      label: "Guardian",
      minWidth: 190,
      renderCell: (row: Student) => (
        <Box>
          <Typography variant="body2" fontWeight={500}>
            {row.guardianName || "-"}
            {row.guardianName && row.guardianRelation ? (
              <Typography component="span" variant="caption" color="text.secondary">
                {" "}
                ({row.guardianRelation.toLowerCase()})
              </Typography>
            ) : null}
          </Typography>
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, color: "text.secondary" }}>
            <PhoneIcon sx={{ fontSize: 13 }} />
            <Typography variant="caption">{row.guardianPhone || row.phone || "-"}</Typography>
          </Box>
        </Box>
      ),
    },
    {
      id: "dues",
      label: "Dues",
      minWidth: 110,
      renderCell: (row: Student) => <DuesChip row={row} />,
    },
    {
      id: "status",
      label: "Status",
      minWidth: 100,
      renderCell: (row: Student) => <StatusBadge status={row.status} />,
    },
    {
      id: "actions",
      label: "",
      minWidth: 150,
      align: "right",
      renderCell: (row: Student) => <Actions row={row} />,
    },
  ];

  const selectedClass = classes.find((c) => c.id === classFilter);
  const sections = selectedClass?.sections || [];
  const filtersOn = !!(classFilter || sectionFilter || statusFilter || incompleteFilter);

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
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
          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            <Avatar sx={{ width: 52, height: 52, bgcolor: "rgba(255,255,255,0.15)" }}>
              <SchoolIcon />
            </Avatar>
            <Box>
              <Typography variant="h4" fontWeight={800}>
                Students
              </Typography>
              <Typography sx={{ opacity: 0.85 }}>
                {selectedSession ? `Session ${selectedSession.name}` : "All sessions"}
                {!loading ? ` · ${total.toLocaleString()} student${total === 1 ? "" : "s"}${filtersOn || search ? " match" : ""}` : ""}
              </Typography>
            </Box>
          </Box>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={() => toast.info("Export feature coming soon")}
              sx={{ color: "white", borderColor: "rgba(255,255,255,0.6)", "&:hover": { borderColor: "white" } }}
            >
              Export
            </Button>
            {canCreateStudent && (
              <Button
                variant="outlined"
                startIcon={<UploadIcon />}
                onClick={() => router.push("/students/import")}
                sx={{ color: "white", borderColor: "rgba(255,255,255,0.6)", "&:hover": { borderColor: "white" } }}
              >
                Bulk Import
              </Button>
            )}
            {canCreateStudent && (
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => router.push("/students/admission")}
                sx={{ bgcolor: "white", color: "#0d2a5c", "&:hover": { bgcolor: "#e8eefb" } }}
              >
                New Admission
              </Button>
            )}
          </Box>
        </Paper>

        {/* Search and filters */}
        <Paper
          elevation={0}
          sx={{
            mb: 3,
            borderRadius: 4,
            border: 1,
            borderColor: "divider",
            overflow: "hidden",
            boxShadow: "0 8px 30px rgba(13,42,92,0.05)",
            "& .filter-row .MuiOutlinedInput-root": { borderRadius: 2.5, bgcolor: "#fff" },
            "& .MuiOutlinedInput-root.Mui-focused": { bgcolor: "#fff", boxShadow: "0 0 0 4px rgba(26,74,156,0.12)" },
          }}
        >
          <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", p: 1.5, flexWrap: "wrap" }}>
            <TextField
              placeholder="Search students by name, registration no, roll no, guardian or phone"
              sx={{ flex: 1, minWidth: 260, "& .MuiOutlinedInput-root": { borderRadius: 999, height: 46, bgcolor: "#f5f7fc", px: 1 } }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" color="action" />
                  </InputAdornment>
                ),
              }}
              onChange={(e) => debouncedSearch(e.target.value)}
            />
            <ToggleButtonGroup
              size="small"
              exclusive
              value={view}
              onChange={(_, v) => v && changeView(v)}
              sx={{ "& .MuiToggleButton-root": { px: 1.5, borderRadius: 2.5 }, "& .Mui-selected": { bgcolor: "#1a4a9c !important", color: "white !important" } }}
            >
              <ToggleButton value="table" aria-label="Table view">
                <Tooltip title="Table">
                  <ViewListIcon fontSize="small" />
                </Tooltip>
              </ToggleButton>
              <ToggleButton value="cards" aria-label="Card view">
                <Tooltip title="Cards">
                  <GridViewIcon fontSize="small" />
                </Tooltip>
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>
          <Box
            className="filter-row"
            sx={{
              display: "flex",
              gap: 1.5,
              flexWrap: "wrap",
              alignItems: "center",
              px: 1.5,
              py: 1.25,
              borderTop: 1,
              borderColor: "divider",
              bgcolor: "#fbfcfe",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, color: "#1a4a9c", mr: 0.5 }}>
              <FilterIcon fontSize="small" />
              <Typography variant="body2" fontWeight={700}>
                Filters
              </Typography>
              {filtersOn && (
                <Chip size="small" label={[classFilter, sectionFilter, statusFilter, incompleteFilter].filter(Boolean).length} sx={{ height: 20, bgcolor: "var(--hero-mid)", color: "white", fontWeight: 700 }} />
              )}
            </Box>
            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel>Class</InputLabel>
              <Select
                value={classFilter}
                label="Class"
                onChange={(e) => {
                  setClassFilter(e.target.value);
                  setSectionFilter("");
                  setPage(1);
                }}
              >
                <MenuItem value="">All Classes</MenuItem>
                {classes.map((c) => (
                  <MenuItem key={c.id} value={c.id}>
                    {c.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 130 }} disabled={!classFilter}>
              <InputLabel>Section</InputLabel>
              <Select
                value={sectionFilter}
                label="Section"
                onChange={(e) => {
                  setSectionFilter(e.target.value);
                  setPage(1);
                }}
              >
                <MenuItem value="">All Sections</MenuItem>
                {sections.map((s) => (
                  <MenuItem key={s.id} value={s.id}>
                    {s.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel>Status</InputLabel>
              <Select
                value={statusFilter}
                label="Status"
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <MenuItem value="">All Status</MenuItem>
                <MenuItem value="ACTIVE">Active</MenuItem>
                <MenuItem value="ARCHIVED">Archived (inactive)</MenuItem>
                <MenuItem value="GRADUATED">Graduated</MenuItem>
                <MenuItem value="TRANSFERRED">Transferred</MenuItem>
                <MenuItem value="EXPELLED">Expelled</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel>Profile</InputLabel>
              <Select
                value={incompleteFilter ? "incomplete" : ""}
                label="Profile"
                onChange={(e) => {
                  setIncompleteFilter(e.target.value === "incomplete");
                  setPage(1);
                }}
              >
                <MenuItem value="">All profiles</MenuItem>
                <MenuItem value="incomplete">Incomplete only</MenuItem>
              </Select>
            </FormControl>
            {filtersOn && (
              <Button
                size="small"
                color="error"
                sx={{ borderRadius: 2.5 }}
                startIcon={<FilterIcon />}
                onClick={() => {
                  setClassFilter("");
                  setSectionFilter("");
                  setStatusFilter("");
                  setIncompleteFilter(false);
                  setPage(1);
                }}
              >
                Clear
              </Button>
            )}
          </Box>
        </Paper>

        {view === "table" ? (
          <Box
            sx={{
              "& .MuiPaper-root": { borderRadius: 3, boxShadow: "0 2px 12px rgba(13,42,92,0.06)" },
              "& thead th": {
                bgcolor: "#f3f6fb !important",
                color: "text.secondary",
                fontSize: 12,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: 0.5,
              },
              "& tbody tr": { transition: "background-color .15s ease" },
              "& tbody tr:hover": { bgcolor: "#f7f9fd !important" },
            }}
          >
            <SimpleTable
              columns={columns}
              rows={students}
              loading={loading}
              page={page}
              pageSize={limit}
              total={total}
              onRowClick={(row) => router.push(`/students/${row.id}`)}
              emptyMessage={search || filtersOn ? "No students match these filters." : "No students yet."}
              onPageChange={setPage}
              onPageSizeChange={(size: number) => {
                setLimit(size);
                setPage(1);
              }}
            />
          </Box>
        ) : loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
            <CircularProgress />
          </Box>
        ) : students.length === 0 ? (
          <Paper sx={{ p: 6, textAlign: "center", borderRadius: 3 }}>
            <Typography color="text.secondary">
              {search || filtersOn ? "No students match these filters." : "No students yet."}
            </Typography>
          </Paper>
        ) : (
          <>
            <Grid container spacing={2}>
              {students.map((row) => (
                <Grid key={row.id} size={{ xs: 12, sm: 6, md: 4, xl: 3 }}>
                  <Card
                    onClick={() => router.push(`/students/${row.id}`)}
                    sx={{
                      height: "100%",
                      borderRadius: 3,
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      borderTop: `4px solid ${avatarColor(row)}`,
                      transition: "box-shadow .2s, transform .2s",
                      "&:hover": { transform: "translateY(-2px)", boxShadow: "0 10px 30px rgba(13,42,92,0.12)" },
                    }}
                  >
                    <CardContent sx={{ flex: 1, pb: 1 }}>
                      <Box sx={{ display: "flex", gap: 1.5, alignItems: "center" }}>
                        <Avatar
                          src={row.photo || undefined}
                          sx={{ width: 54, height: 54, fontWeight: 700, bgcolor: avatarColor(row) }}
                        >
                          {initials(row)}
                        </Avatar>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Typography fontWeight={700} noWrap>
                            {formatName(row.firstName, row.lastName)}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {row.registrationNo}
                          </Typography>
                        </Box>
                        <StatusBadge status={row.status} />
                      </Box>
                      <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap", mt: 1.5 }}>
                        {row.class && (
                          <Chip
                            size="small"
                            label={`${row.class.name}${row.section ? ` · ${row.section.name}` : ""}`}
                            sx={{ fontWeight: 600, bgcolor: alpha("#1a4a9c", 0.08), color: "#1a4a9c" }}
                          />
                        )}
                        <DuesChip row={row} />
                        <Badges row={row} />
                      </Box>
                      <Box sx={{ mt: 1.5, color: "text.secondary" }}>
                        <Typography variant="body2" noWrap>
                          {row.guardianName ? `${row.guardianName}${row.guardianRelation ? ` (${row.guardianRelation.toLowerCase()})` : ""}` : "No guardian"}
                        </Typography>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                          <PhoneIcon sx={{ fontSize: 14 }} />
                          <Typography variant="body2">{row.guardianPhone || row.phone || "-"}</Typography>
                        </Box>
                      </Box>
                    </CardContent>
                    <Divider />
                    <Box sx={{ px: 1, py: 0.5, display: "flex", justifyContent: "flex-end" }}>
                      <Actions row={row} />
                    </Box>
                  </Card>
                </Grid>
              ))}
            </Grid>
            {total > limit && (
              <Box sx={{ display: "flex", justifyContent: "center", mt: 3 }}>
                <Pagination
                  count={Math.ceil(total / limit)}
                  page={page}
                  onChange={(_, p) => setPage(p)}
                  color="primary"
                  shape="rounded"
                />
              </Box>
            )}
          </>
        )}

        {/* Archive / restore / permanent delete */}
        <StudentLifecycleDialog
          open={!!lifecycle}
          mode={lifecycle?.mode ?? "archive"}
          student={lifecycle?.student ?? null}
          onClose={() => setLifecycle(null)}
          onModeChange={(mode) => setLifecycle((l) => (l ? { ...l, mode } : l))}
          onDone={() => {
            setLifecycle(null);
            fetchStudents();
          }}
        />
      </Box>
    </MainLayout>
  );
}
