"use client";

// Teacher profile: header with status and quick actions (edit, leaving /
// experience letter, salary slips), key numbers, details, subjects and salary
// history.

import { useState, useEffect, useCallback, use } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  IconButton,
  Paper,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Tooltip,
  Typography,
  alpha,
} from "@mui/material";
import {
  ArrowBack as ArrowBackIcon,
  Edit as EditIcon,
  Phone as PhoneIcon,
  Email as EmailIcon,
  Event as EventIcon,
  ExitToApp as LeaveIcon,
  WorkspacePremium as CertificateIcon,
  ReceiptLong as SlipIcon,
  Payments as PaymentsIcon,
  AccessTime as ServiceIcon,
  MenuBook as SubjectsIcon,
  AccountBalance as BankIcon,
  Home as HomeIcon,
} from "@mui/icons-material";
import { useRouter } from "next/navigation";
import MainLayout from "@/components/layout/MainLayout";
import { formatDate } from "@/lib/utils";
import { MONTH_NAMES } from "@/lib/fee-utils";
import { serviceDuration } from "@/lib/school-info";

interface Teacher {
  id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  fatherName?: string;
  dateOfBirth?: string;
  gender: string;
  cnic: string;
  photo?: string;
  phone: string;
  phone2?: string;
  email?: string;
  address: string;
  city: string;
  province: string;
  qualification: string;
  specialization?: string;
  experience: number;
  joiningDate: string;
  designation: string;
  basicSalary: number;
  allowances: number;
  deductions: number;
  bankName?: string;
  bankAccountNo?: string;
  bankBranch?: string;
  status: string;
  statusReason?: string;
  remarks?: string;
  isActive: boolean;
  createdAt: string;
  subjects?: { id: string; subject: { id: string; name: string; code: string }; class?: { id: string; name: string } | null }[];
  salaries?: {
    id: string;
    salaryNo: string;
    month: number;
    year: number;
    basicSalary: number;
    allowances: number;
    deductions: number;
    bonus?: number;
    netSalary: number;
    paidAmount: number;
    balanceDue: number;
    status: string;
    paymentDate?: string | null;
  }[];
}

const NAVY = "#0d2a5c";

const STATUS_META: Record<string, { label: string; color: string }> = {
  ACTIVE: { label: "Active", color: "#2e7d32" },
  ON_LEAVE: { label: "On leave", color: "#ef6c00" },
  INACTIVE: { label: "Inactive", color: "#757575" },
  RESIGNED: { label: "Left", color: "#c62828" },
  TERMINATED: { label: "Terminated", color: "#6a1b9a" },
};

const SALARY_STATUS: Record<string, { label: string; color: "success" | "warning" | "error" | "default" }> = {
  PAID: { label: "Paid", color: "success" },
  PARTIAL: { label: "Part paid", color: "warning" },
  PENDING: { label: "Pending", color: "error" },
  CANCELLED: { label: "Cancelled", color: "default" },
};

const rs = (n: number) => `Rs. ${Math.round(n || 0).toLocaleString()}`;
const pretty = (v?: string | null) => (v ? v.charAt(0) + v.slice(1).toLowerCase().replace(/_/g, " ") : "-");

function InfoGrid({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <Grid container spacing={2}>
      {items.map(([label, value]) => (
        <Grid key={label} size={{ xs: 12, sm: 6 }}>
          <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ textTransform: "uppercase", letterSpacing: 0.5 }}>
            {label}
          </Typography>
          <Typography variant="body1" fontWeight={500} sx={{ wordBreak: "break-word" }}>
            {value || "-"}
          </Typography>
        </Grid>
      ))}
    </Grid>
  );
}

function SectionCard({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card sx={{ borderRadius: 3, mb: 2.5 }}>
      <CardContent>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
          {icon && <Box sx={{ color: NAVY, display: "flex" }}>{icon}</Box>}
          <Typography variant="subtitle1" fontWeight={700}>
            {title}
          </Typography>
        </Box>
        {children}
      </CardContent>
    </Card>
  );
}

export default function TeacherDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState(0);

  const fetchTeacher = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/teachers/${id}`);
      if (!response.ok) throw new Error("Failed to fetch teacher");
      setTeacher(await response.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchTeacher();
  }, [fetchTeacher]);

  if (loading) {
    return (
      <MainLayout>
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
          <CircularProgress />
        </Box>
      </MainLayout>
    );
  }

  if (error || !teacher) {
    return (
      <MainLayout>
        <Box sx={{ p: 3 }}>
          <Alert severity="error">{error || "Teacher not found"}</Alert>
          <Button startIcon={<ArrowBackIcon />} onClick={() => router.back()} sx={{ mt: 2 }}>
            Go Back
          </Button>
        </Box>
      </MainLayout>
    );
  }

  const status = STATUS_META[teacher.status] ?? STATUS_META.ACTIVE;
  const hasLeft = teacher.status === "RESIGNED" || teacher.status === "TERMINATED";
  const netSalary = teacher.basicSalary + teacher.allowances - teacher.deductions;
  const service = teacher.joiningDate ? serviceDuration(new Date(teacher.joiningDate), new Date()) : "-";
  const lastSalary = teacher.salaries?.[0];
  const subjects = teacher.subjects ?? [];
  const byClass = subjects.reduce<Record<string, string[]>>((acc, s) => {
    const k = s.class?.name ?? "All classes";
    (acc[k] ??= []).push(s.subject.name);
    return acc;
  }, {});

  const kpis = [
    { label: "Net monthly salary", value: rs(netSalary), icon: <PaymentsIcon />, color: "#2e7d32" },
    { label: "Service", value: service, icon: <ServiceIcon />, color: "#1565c0" },
    { label: "Subjects", value: `${subjects.length} in ${Object.keys(byClass).length} class(es)`, icon: <SubjectsIcon />, color: "#6a1b9a" },
    {
      label: "Last salary",
      value: lastSalary ? `${MONTH_NAMES[lastSalary.month - 1].slice(0, 3)} ${lastSalary.year} · ${SALARY_STATUS[lastSalary.status]?.label ?? lastSalary.status}` : "None yet",
      icon: <SlipIcon />,
      color: "#ef6c00",
    },
  ];

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Button startIcon={<ArrowBackIcon />} onClick={() => router.push("/teachers")} sx={{ mb: 1.5 }}>
          All teachers
        </Button>

        {/* Header */}
        <Paper
          elevation={0}
          sx={{
            borderRadius: 3,
            overflow: "hidden",
            mb: 3,
            background: `linear-gradient(120deg, ${NAVY} 0%, #1a4a9c 60%, #2f6fd1 100%)`,
            color: "white",
          }}
        >
          <Box sx={{ p: { xs: 2.5, md: 3.5 }, display: "flex", gap: 3, alignItems: "center", flexWrap: "wrap" }}>
            <Avatar
              src={teacher.photo || undefined}
              sx={{
                width: 104,
                height: 104,
                fontSize: 36,
                fontWeight: 700,
                bgcolor: "rgba(255,255,255,0.15)",
                border: `4px solid ${alpha(status.color, 0.9)}`,
                boxShadow: "0 6px 20px rgba(0,0,0,0.25)",
              }}
            >
              {teacher.firstName?.[0]}
              {teacher.lastName?.[0]}
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 240 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
                <Typography variant="h4" fontWeight={800}>
                  {teacher.firstName} {teacher.lastName}
                </Typography>
                <Chip label={status.label} size="small" sx={{ bgcolor: status.color, color: "white", fontWeight: 700 }} />
              </Box>
              <Typography sx={{ opacity: 0.9, mt: 0.25 }}>
                {teacher.designation || "Teacher"} · {teacher.employeeId}
                {teacher.qualification ? ` · ${teacher.qualification}` : ""}
              </Typography>
              <Box sx={{ display: "flex", gap: 2.5, mt: 1.5, flexWrap: "wrap", opacity: 0.9 }}>
                <Box sx={{ display: "flex", gap: 0.75, alignItems: "center" }}>
                  <PhoneIcon sx={{ fontSize: 18 }} />
                  <Typography variant="body2">{teacher.phone || "-"}</Typography>
                </Box>
                {teacher.email && (
                  <Box sx={{ display: "flex", gap: 0.75, alignItems: "center" }}>
                    <EmailIcon sx={{ fontSize: 18 }} />
                    <Typography variant="body2">{teacher.email}</Typography>
                  </Box>
                )}
                <Box sx={{ display: "flex", gap: 0.75, alignItems: "center" }}>
                  <EventIcon sx={{ fontSize: 18 }} />
                  <Typography variant="body2">Joined {formatDate(teacher.joiningDate)}</Typography>
                </Box>
              </Box>
            </Box>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
              <Button
                variant="contained"
                startIcon={<EditIcon />}
                onClick={() => router.push(`/teachers?edit=${id}`)}
                sx={{ bgcolor: "white", color: NAVY, "&:hover": { bgcolor: "#e8eefb" } }}
              >
                Edit
              </Button>
              <Button
                variant="contained"
                startIcon={hasLeft ? <CertificateIcon /> : <LeaveIcon />}
                onClick={() => router.push(`/teachers/${id}/experience-letter`)}
                sx={{ bgcolor: "#c62828", "&:hover": { bgcolor: "#a31515" } }}
              >
                {hasLeft ? "Experience letter" : "Teacher leaving"}
              </Button>
            </Box>
          </Box>
        </Paper>

        {hasLeft && (
          <Alert
            severity="warning"
            sx={{ mb: 3, borderRadius: 2 }}
            action={
              <Button color="inherit" size="small" onClick={() => router.push(`/teachers/${id}/experience-letter`)}>
                Print experience letter
              </Button>
            }
          >
            {teacher.firstName} has left the school{teacher.statusReason ? `: ${teacher.statusReason}` : ""}.
          </Alert>
        )}

        {/* Key numbers */}
        <Grid container spacing={2} sx={{ mb: 3 }}>
          {kpis.map((k) => (
            <Grid key={k.label} size={{ xs: 12, sm: 6, lg: 3 }}>
              <Paper sx={{ p: 2, borderRadius: 3, display: "flex", gap: 1.5, alignItems: "center", height: "100%" }}>
                <Avatar sx={{ bgcolor: alpha(k.color, 0.12), color: k.color }}>{k.icon}</Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={600}>
                    {k.label}
                  </Typography>
                  <Typography fontWeight={800}>{k.value}</Typography>
                </Box>
              </Paper>
            </Grid>
          ))}
        </Grid>

        <Grid container spacing={3}>
          {/* Main */}
          <Grid size={{ xs: 12, md: 8 }}>
            <Paper sx={{ borderRadius: 3, mb: 2.5 }}>
              <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ px: 1 }}>
                <Tab label="Overview" />
                <Tab label={`Subjects (${subjects.length})`} />
                <Tab label="Salary" />
              </Tabs>
            </Paper>

            {tab === 0 && (
              <>
                <SectionCard title="Personal details">
                  <InfoGrid
                    items={[
                      ["Father's name", teacher.fatherName],
                      ["Gender", pretty(teacher.gender)],
                      ["Date of birth", teacher.dateOfBirth ? formatDate(teacher.dateOfBirth) : "-"],
                      ["CNIC", teacher.cnic],
                      ["Second phone", teacher.phone2],
                      ["City / Province", [teacher.city, teacher.province].filter(Boolean).join(", ")],
                    ]}
                  />
                </SectionCard>
                <SectionCard title="Professional details">
                  <InfoGrid
                    items={[
                      ["Designation", teacher.designation],
                      ["Qualification", teacher.qualification],
                      ["Specialization", teacher.specialization],
                      ["Experience before joining", teacher.experience ? `${teacher.experience} year(s)` : "-"],
                      ["Joined", formatDate(teacher.joiningDate)],
                      ["Service so far", service],
                    ]}
                  />
                  {teacher.remarks && (
                    <>
                      <Divider sx={{ my: 2 }} />
                      <Typography variant="caption" color="text.secondary" fontWeight={600}>
                        REMARKS
                      </Typography>
                      <Typography>{teacher.remarks}</Typography>
                    </>
                  )}
                </SectionCard>
              </>
            )}

            {tab === 1 && (
              <SectionCard title="Subjects and classes" icon={<SubjectsIcon />}>
                {subjects.length === 0 ? (
                  <Typography color="text.secondary">No subjects assigned. Use Edit to assign subjects.</Typography>
                ) : (
                  Object.entries(byClass).map(([cls, names]) => (
                    <Box key={cls} sx={{ mb: 2 }}>
                      <Typography variant="body2" fontWeight={700} sx={{ mb: 0.75 }}>
                        {cls}
                      </Typography>
                      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                        {names.map((n) => (
                          <Chip key={n} label={n} sx={{ bgcolor: alpha(NAVY, 0.07), color: NAVY, fontWeight: 600 }} />
                        ))}
                      </Box>
                    </Box>
                  ))
                )}
              </SectionCard>
            )}

            {tab === 2 && (
              <>
                <SectionCard title="Salary structure" icon={<PaymentsIcon />}>
                  <Grid container spacing={2}>
                    {[
                      ["Basic", teacher.basicSalary, "text.primary"],
                      ["Allowances", teacher.allowances, "success.main"],
                      ["Deductions", teacher.deductions, "error.main"],
                      ["Net salary", netSalary, NAVY],
                    ].map(([label, value, color]) => (
                      <Grid key={label as string} size={{ xs: 6, sm: 3 }}>
                        <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "#f5f7fb", textAlign: "center" }}>
                          <Typography variant="caption" color="text.secondary" fontWeight={600}>
                            {label as string}
                          </Typography>
                          <Typography fontWeight={800} sx={{ color: color as string }}>
                            {rs(value as number)}
                          </Typography>
                        </Box>
                      </Grid>
                    ))}
                  </Grid>
                </SectionCard>
                <SectionCard title="Salary history" icon={<SlipIcon />}>
                  {teacher.salaries && teacher.salaries.length > 0 ? (
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow sx={{ "& th": { fontWeight: 700 } }}>
                            <TableCell>Month</TableCell>
                            <TableCell align="right">Net salary</TableCell>
                            <TableCell align="right">Paid</TableCell>
                            <TableCell>Status</TableCell>
                            <TableCell>Paid on</TableCell>
                            <TableCell align="center">Slip</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {teacher.salaries.map((s) => (
                            <TableRow key={s.id} hover>
                              <TableCell sx={{ fontWeight: 600 }}>
                                {MONTH_NAMES[s.month - 1]} {s.year}
                              </TableCell>
                              <TableCell align="right">{rs(s.netSalary)}</TableCell>
                              <TableCell align="right">{rs(s.paidAmount)}</TableCell>
                              <TableCell>
                                <Chip
                                  size="small"
                                  label={SALARY_STATUS[s.status]?.label ?? s.status}
                                  color={SALARY_STATUS[s.status]?.color ?? "default"}
                                />
                              </TableCell>
                              <TableCell>{s.paymentDate ? formatDate(s.paymentDate) : "-"}</TableCell>
                              <TableCell align="center">
                                <Tooltip title="Print salary slip">
                                  <IconButton
                                    size="small"
                                    color="primary"
                                    onClick={() => window.open(`/salary/${s.id}/slip`, "_blank")}
                                  >
                                    <SlipIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  ) : (
                    <Box sx={{ textAlign: "center", py: 3 }}>
                      <Typography color="text.secondary">No salary records yet.</Typography>
                      <Button sx={{ mt: 1 }} onClick={() => router.push("/salary")}>
                        Go to Salaries
                      </Button>
                    </Box>
                  )}
                </SectionCard>
              </>
            )}
          </Grid>

          {/* Side */}
          <Grid size={{ xs: 12, md: 4 }}>
            <SectionCard title="Contact" icon={<HomeIcon />}>
              <InfoGrid
                items={[
                  ["Phone", teacher.phone],
                  ["Email", teacher.email],
                ]}
              />
              <Box sx={{ mt: 2 }}>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  ADDRESS
                </Typography>
                <Typography>{teacher.address || "-"}</Typography>
              </Box>
            </SectionCard>
            <SectionCard title="Bank details" icon={<BankIcon />}>
              {teacher.bankName || teacher.bankAccountNo ? (
                <Box>
                  <Typography fontWeight={700}>{teacher.bankName || "-"}</Typography>
                  <Typography color="text.secondary">{teacher.bankBranch}</Typography>
                  <Typography sx={{ mt: 1, fontFamily: "monospace", fontSize: 15 }}>{teacher.bankAccountNo || "-"}</Typography>
                </Box>
              ) : (
                <Typography color="text.secondary">Not added</Typography>
              )}
            </SectionCard>
            <SectionCard title="Documents" icon={<CertificateIcon />}>
              <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                <Button
                  variant="outlined"
                  startIcon={<CertificateIcon />}
                  onClick={() => router.push(`/teachers/${id}/experience-letter`)}
                  sx={{ justifyContent: "flex-start" }}
                >
                  Experience letter
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<SlipIcon />}
                  disabled={!lastSalary}
                  onClick={() => lastSalary && window.open(`/salary/${lastSalary.id}/slip`, "_blank")}
                  sx={{ justifyContent: "flex-start" }}
                >
                  Latest salary slip
                </Button>
              </Box>
            </SectionCard>
          </Grid>
        </Grid>
      </Box>
    </MainLayout>
  );
}
