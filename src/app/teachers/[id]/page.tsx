"use client";

// Teacher profile: a cover with the photo, status and quick actions (edit, call,
// leaving / experience letter), key numbers with a salary trend, and three
// views (overview, classes and subjects, salary), all with the same soft cards
// and gentle animations as the rest of the desktop app.

import { useState, useEffect, useCallback, use } from "react";
import AppLoginsPanel from "@/components/app/AppLoginsPanel";
import {
  Alert,
  Avatar,
  Box,
  Button,
  CircularProgress,
  Grid,
  IconButton,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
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
  Badge as BadgeIcon,
  School as QualIcon,
  Person as PersonIcon,
  ContentCopy as CopyIcon,
  Call as CallIcon,
  TrendingUp as TrendIcon,
} from "@mui/icons-material";
import { keyframes } from "@mui/material/styles";
import { toast } from "sonner";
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

const fadeUp = keyframes`
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: translateY(0); }
`;
const grow = keyframes`from { transform: scaleY(0); } to { transform: scaleY(1); }`;

const CARD = {
  borderRadius: "20px",
  border: "1px solid rgba(13,42,92,0.08)",
  boxShadow: "0 8px 30px rgba(13,42,92,0.06)",
  bgcolor: "white",
  boxSizing: "border-box",
} as const;

const SUBJECT_COLORS = ["#1a4a9c", "#0f766e", "#7c3aed", "#c2410c", "#be185d", "#0369a1", "#4d7c0f", "#b45309"];
const colorOf = (name: string) => SUBJECT_COLORS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % SUBJECT_COLORS.length];

function Card2({ title, icon, action, children, delay = 0 }: { title: string; icon?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; delay?: number }) {
  return (
    <Paper elevation={0} sx={{ ...CARD, p: 2.5, mb: 2.5, animation: `${fadeUp} .45s ease ${delay}s both` }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, mb: 2 }}>
        {icon && (
          <Box sx={{ width: 34, height: 34, borderRadius: "10px", display: "grid", placeItems: "center", color: "white", background: "linear-gradient(120deg, var(--hero-from), var(--hero-to))", boxShadow: "0 6px 14px rgba(26,74,156,0.25)", "& svg": { fontSize: 19 } }}>
            {icon}
          </Box>
        )}
        <Typography sx={{ fontWeight: 800, color: NAVY, fontSize: "1.02rem", flex: 1 }}>{title}</Typography>
        {action}
      </Box>
      {children}
    </Paper>
  );
}

/** Label and value rows with an icon each */
function Rows({ items }: { items: [React.ReactNode, string, React.ReactNode][] }) {
  return (
    <Grid container spacing={1.5}>
      {items.map(([icon, label, value]) => (
        <Grid key={label} size={{ xs: 12, sm: 6 }}>
          <Box sx={{ display: "flex", gap: 1.25, alignItems: "center", p: 1.25, borderRadius: "14px", bgcolor: "#f7f9fd", border: "1px solid rgba(13,42,92,0.05)" }}>
            <Box sx={{ width: 34, height: 34, borderRadius: "10px", display: "grid", placeItems: "center", bgcolor: "white", color: "#1a4a9c", boxShadow: "0 2px 6px rgba(13,42,92,0.08)", "& svg": { fontSize: 18 }, flexShrink: 0 }}>
              {icon}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.5px", color: "text.secondary", textTransform: "uppercase" }}>{label}</Typography>
              <Typography sx={{ fontWeight: 700, color: "#1e293b", wordBreak: "break-word" }}>{value || "-"}</Typography>
            </Box>
          </Box>
        </Grid>
      ))}
    </Grid>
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
  const salaries = teacher.salaries ?? [];
  const lastSalary = salaries[0];
  const subjects = teacher.subjects ?? [];
  const byClass = subjects.reduce<Record<string, string[]>>((acc, s) => {
    const k = s.class?.name ?? "All classes";
    (acc[k] ??= []).push(s.subject.name);
    return acc;
  }, {});
  const classCount = Object.keys(byClass).length;
  const fullName = `${teacher.firstName} ${teacher.lastName}`.trim();
  // Last months, oldest first, for the little chart
  const trend = [...salaries].reverse().slice(-8);
  const maxPay = Math.max(1, ...trend.map((s) => s.netSalary));
  const paidTotal = salaries.reduce((n, s) => n + (s.paidAmount || 0), 0);
  const dueTotal = salaries.reduce((n, s) => n + (s.balanceDue || 0), 0);
  const copy = (text: string, what: string) => {
    navigator.clipboard?.writeText(text).then(() => toast.success(`${what} copied`), () => undefined);
  };

  const kpis = [
    { label: "Net monthly salary", value: rs(netSalary), note: teacher.allowances ? `incl. ${rs(teacher.allowances)} allowances` : "basic pay", icon: <PaymentsIcon />, color: "#16a34a" },
    { label: "Service", value: service, note: `since ${formatDate(teacher.joiningDate)}`, icon: <ServiceIcon />, color: "#2563eb" },
    { label: "Teaching", value: `${subjects.length} subject${subjects.length === 1 ? "" : "s"}`, note: `in ${classCount} class${classCount === 1 ? "" : "es"}`, icon: <SubjectsIcon />, color: "#7c3aed" },
    {
      label: "Last salary",
      value: lastSalary ? `${MONTH_NAMES[lastSalary.month - 1].slice(0, 3)} ${lastSalary.year}` : "None yet",
      note: lastSalary ? SALARY_STATUS[lastSalary.status]?.label ?? lastSalary.status : "no slips",
      icon: <SlipIcon />,
      color: "#ea580c",
    },
  ];
  const TABS = ["Overview", `Classes & subjects · ${subjects.length}`, `Salary · ${salaries.length}`];

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Box
          onClick={() => router.push("/teachers")}
          sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, mb: 1.5, cursor: "pointer", color: "#475569", fontWeight: 700, fontSize: 14, borderRadius: "10px", px: 1, py: 0.5, "&:hover": { bgcolor: "rgba(26,74,156,0.07)", color: NAVY } }}
        >
          <ArrowBackIcon sx={{ fontSize: 18 }} /> All teachers
        </Box>

        {/* Cover */}
        <Paper elevation={0} sx={{ ...CARD, overflow: "hidden", mb: 3, animation: `${fadeUp} .45s ease both` }}>
          <Box
            sx={{
              height: 120,
              position: "relative",
              background: `linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)`,
              "&::after": {
                content: '""',
                position: "absolute",
                inset: 0,
                backgroundImage: "radial-gradient(circle at 85% 20%, rgba(255,255,255,0.18) 0, transparent 35%), radial-gradient(circle at 15% 110%, rgba(255,200,87,0.25) 0, transparent 40%)",
              },
            }}
          />
          <Box sx={{ px: { xs: 2.5, md: 3.5 }, pb: 3, display: "flex", gap: 3, alignItems: "flex-start", flexWrap: "wrap", mt: "-56px", position: "relative", zIndex: 1 }}>
            <Box sx={{ position: "relative" }}>
              <Avatar
                src={teacher.photo || undefined}
                sx={{ width: 120, height: 120, fontSize: 40, fontWeight: 800, bgcolor: "var(--hero-mid)", border: "5px solid white", boxShadow: "0 12px 30px rgba(13,42,92,0.25)" }}
              >
                {teacher.firstName?.[0]}
                {teacher.lastName?.[0]}
              </Avatar>
              <Box sx={{ position: "absolute", right: 8, bottom: 8, width: 20, height: 20, borderRadius: "50%", bgcolor: status.color, border: "3px solid white" }} />
            </Box>
            <Box sx={{ flex: 1, minWidth: 260, pt: "68px" }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, flexWrap: "wrap" }}>
                <Typography sx={{ fontSize: { xs: "1.6rem", md: "1.9rem" }, fontWeight: 800, color: NAVY, letterSpacing: "-0.5px", lineHeight: 1.15 }}>{fullName}</Typography>
                <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, px: 1.25, py: 0.35, borderRadius: "999px", bgcolor: alpha(status.color, 0.12), color: status.color, fontWeight: 800, fontSize: 12.5 }}>
                  <Box sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: status.color }} />
                  {status.label}
                </Box>
              </Box>
              <Box sx={{ display: "flex", gap: 0.75, mt: 1, flexWrap: "wrap" }}>
                {[teacher.designation || "Teacher", teacher.employeeId, teacher.qualification, teacher.specialization].filter(Boolean).map((t, i) => (
                  <Box key={i} sx={{ px: 1.1, py: 0.3, borderRadius: "8px", bgcolor: i === 0 ? alpha("#1a4a9c", 0.1) : "#f1f5f9", color: i === 0 ? "#1a4a9c" : "#475569", fontWeight: 700, fontSize: 12.5 }}>
                    {t}
                  </Box>
                ))}
              </Box>
            </Box>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", pt: "72px" }}>
              {teacher.phone && (
                <Tooltip title={`Call ${teacher.phone}`}>
                  <IconButton href={`tel:${teacher.phone}`} sx={{ border: "1px solid rgba(13,42,92,0.12)", borderRadius: "12px", color: "#16a34a" }}>
                    <CallIcon />
                  </IconButton>
                </Tooltip>
              )}
              <Button
                variant="contained"
                startIcon={<EditIcon />}
                onClick={() => router.push(`/teachers/${id}/edit`)}
                sx={{ borderRadius: "12px", fontWeight: 800, px: 2.25, background: "linear-gradient(120deg, var(--hero-from), var(--hero-mid))", boxShadow: "0 8px 20px rgba(26,74,156,0.28)" }}
              >
                Edit profile
              </Button>
              <Button
                variant="outlined"
                startIcon={hasLeft ? <CertificateIcon /> : <LeaveIcon />}
                onClick={() => router.push(`/teachers/${id}/experience-letter`)}
                color={hasLeft ? "primary" : "error"}
                sx={{ borderRadius: "12px", fontWeight: 700 }}
              >
                {hasLeft ? "Experience letter" : "Teacher leaving"}
              </Button>
            </Box>
          </Box>
        </Paper>

        {hasLeft && (
          <Alert
            severity="warning"
            sx={{ mb: 3, borderRadius: "14px", animation: `${fadeUp} .4s ease both` }}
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
          {kpis.map((k, i) => (
            <Grid key={k.label} size={{ xs: 12, sm: 6, lg: 3 }}>
              <Paper
                elevation={0}
                sx={{
                  ...CARD,
                  p: 2,
                  height: "100%",
                  display: "flex",
                  gap: 1.5,
                  alignItems: "center",
                  position: "relative",
                  overflow: "hidden",
                  transition: "transform .2s ease, box-shadow .2s ease",
                  animation: `${fadeUp} .45s ease ${0.05 + i * 0.05}s both`,
                  "&:hover": { transform: "translateY(-3px)", boxShadow: "0 14px 34px rgba(13,42,92,0.1)" },
                  "&::before": { content: '""', position: "absolute", left: 0, top: 0, bottom: 0, width: 4, bgcolor: k.color },
                }}
              >
                <Box sx={{ width: 46, height: 46, borderRadius: "14px", display: "grid", placeItems: "center", bgcolor: alpha(k.color, 0.12), color: k.color, flexShrink: 0 }}>{k.icon}</Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontSize: 12, fontWeight: 700, color: "text.secondary" }}>{k.label}</Typography>
                  <Typography sx={{ fontWeight: 800, fontSize: "1.15rem", color: "#0f172a", lineHeight: 1.25 }} noWrap>
                    {k.value}
                  </Typography>
                  <Typography sx={{ fontSize: 12, color: "text.secondary" }} noWrap>
                    {k.note}
                  </Typography>
                </Box>
              </Paper>
            </Grid>
          ))}
        </Grid>

        <Grid container spacing={3}>
          {/* Main */}
          <Grid size={{ xs: 12, lg: 8 }}>
            {/* Pill tabs */}
            <Box sx={{ display: "inline-flex", p: 0.5, mb: 2.5, borderRadius: "14px", bgcolor: "white", border: "1px solid rgba(13,42,92,0.08)", boxShadow: "0 4px 14px rgba(13,42,92,0.05)", flexWrap: "wrap" }}>
              {TABS.map((t, i) => (
                <Box
                  key={t}
                  onClick={() => setTab(i)}
                  sx={{
                    px: 2,
                    py: 0.9,
                    borderRadius: "10px",
                    cursor: "pointer",
                    fontWeight: 700,
                    fontSize: 14,
                    color: tab === i ? "white" : "#475569",
                    background: tab === i ? "linear-gradient(120deg, var(--hero-from), var(--hero-mid))" : "transparent",
                    boxShadow: tab === i ? "0 6px 14px rgba(26,74,156,0.28)" : "none",
                    transition: "all .2s ease",
                    "&:hover": tab === i ? {} : { bgcolor: "rgba(26,74,156,0.07)", color: NAVY },
                  }}
                >
                  {t}
                </Box>
              ))}
            </Box>

            <Box key={tab}>
              {tab === 0 && (
                <>
                  <Card2 title="Personal details" icon={<PersonIcon />}>
                    <Rows
                      items={[
                        [<PersonIcon key="f" />, "Father's name", teacher.fatherName],
                        [<BadgeIcon key="c" />, "CNIC", teacher.cnic],
                        [<EventIcon key="d" />, "Date of birth", teacher.dateOfBirth ? formatDate(teacher.dateOfBirth) : "-"],
                        [<PersonIcon key="g" />, "Gender", pretty(teacher.gender)],
                        [<PhoneIcon key="p" />, "Second phone", teacher.phone2],
                        [<HomeIcon key="h" />, "City / Province", [teacher.city, teacher.province].filter(Boolean).join(", ")],
                      ]}
                    />
                  </Card2>
                  <Card2 title="Career" icon={<QualIcon />} delay={0.05}>
                    <Rows
                      items={[
                        [<BadgeIcon key="d" />, "Designation", teacher.designation],
                        [<QualIcon key="q" />, "Qualification", teacher.qualification],
                        [<SubjectsIcon key="s" />, "Specialization", teacher.specialization],
                        [<TrendIcon key="e" />, "Experience before joining", teacher.experience ? `${teacher.experience} year(s)` : "-"],
                      ]}
                    />
                    {/* Timeline */}
                    <Box sx={{ mt: 2.5, pl: 1 }}>
                      {[
                        ["Joined the school", formatDate(teacher.joiningDate), "#2563eb"],
                        ["Service so far", service, "#16a34a"],
                        ...(hasLeft ? [["Left the school", teacher.statusReason || status.label, "#dc2626"]] : []),
                      ].map(([t, v, c], i, all) => (
                        <Box key={t} sx={{ display: "flex", gap: 1.5, position: "relative", pb: i < all.length - 1 ? 2 : 0 }}>
                          {i < all.length - 1 && <Box sx={{ position: "absolute", left: 6, top: 16, bottom: 0, width: 2, bgcolor: "rgba(13,42,92,0.1)" }} />}
                          <Box sx={{ width: 14, height: 14, borderRadius: "50%", bgcolor: c, mt: 0.4, boxShadow: `0 0 0 4px ${alpha(c, 0.15)}`, flexShrink: 0 }} />
                          <Box>
                            <Typography sx={{ fontWeight: 800, color: "#1e293b", fontSize: 14 }}>{t}</Typography>
                            <Typography sx={{ color: "text.secondary", fontSize: 13 }}>{v}</Typography>
                          </Box>
                        </Box>
                      ))}
                    </Box>
                    {teacher.remarks && (
                      <Box sx={{ mt: 2.5, p: 1.5, borderRadius: "14px", bgcolor: "#fffbeb", border: "1px solid #fde68a" }}>
                        <Typography sx={{ fontSize: 11, fontWeight: 800, color: "#b45309", letterSpacing: "0.5px" }}>REMARKS</Typography>
                        <Typography sx={{ color: "#78350f" }}>{teacher.remarks}</Typography>
                      </Box>
                    )}
                  </Card2>
                </>
              )}

              {tab === 1 && (
                <Card2
                  title="Classes & subjects"
                  icon={<SubjectsIcon />}
                  action={
                    <Button size="small" startIcon={<EditIcon />} onClick={() => router.push(`/teachers/${id}/edit`)} sx={{ borderRadius: "10px", fontWeight: 700 }}>
                      Change
                    </Button>
                  }
                >
                  {subjects.length === 0 ? (
                    <Box sx={{ textAlign: "center", py: 4 }}>
                      <Box sx={{ width: 64, height: 64, mx: "auto", borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: alpha("#1a4a9c", 0.08), color: "#1a4a9c" }}>
                        <SubjectsIcon />
                      </Box>
                      <Typography sx={{ fontWeight: 800, mt: 1.5 }}>No subjects yet</Typography>
                      <Typography color="text.secondary" sx={{ fontSize: 14 }}>
                        Use Change to choose the classes and subjects {teacher.firstName} teaches.
                      </Typography>
                    </Box>
                  ) : (
                    <Grid container spacing={1.5}>
                      {Object.entries(byClass).map(([cls, names], i) => (
                        <Grid key={cls} size={{ xs: 12, sm: 6 }}>
                          <Box sx={{ p: 1.75, borderRadius: "16px", border: "1px solid rgba(13,42,92,0.08)", bgcolor: "#fbfcfe", height: "100%", animation: `${fadeUp} .4s ease ${i * 0.04}s both` }}>
                            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.25 }}>
                              <Box sx={{ width: 30, height: 30, borderRadius: "9px", display: "grid", placeItems: "center", bgcolor: NAVY, color: "white", fontWeight: 800, fontSize: 12 }}>
                                {cls.replace(/\D/g, "").slice(0, 2) || cls.slice(0, 2).toUpperCase()}
                              </Box>
                              <Typography sx={{ fontWeight: 800, color: NAVY, flex: 1 }}>{cls}</Typography>
                              <Typography sx={{ fontSize: 12, color: "text.secondary", fontWeight: 700 }}>{names.length}</Typography>
                            </Box>
                            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                              {names.map((n) => (
                                <Box key={n} sx={{ px: 1.1, py: 0.4, borderRadius: "8px", bgcolor: alpha(colorOf(n), 0.1), color: colorOf(n), fontWeight: 700, fontSize: 13 }}>
                                  {n}
                                </Box>
                              ))}
                            </Box>
                          </Box>
                        </Grid>
                      ))}
                    </Grid>
                  )}
                </Card2>
              )}

              {tab === 2 && (
                <>
                  <Card2 title="Salary structure" icon={<PaymentsIcon />}>
                    <Box sx={{ display: "flex", alignItems: "baseline", gap: 1, mb: 1.5 }}>
                      <Typography sx={{ fontSize: "1.8rem", fontWeight: 800, color: NAVY }}>{rs(netSalary)}</Typography>
                      <Typography color="text.secondary" sx={{ fontWeight: 600 }}>net a month</Typography>
                    </Box>
                    {/* Basic + allowances, minus deductions, as one bar */}
                    {(() => {
                      const gross = Math.max(1, teacher.basicSalary + teacher.allowances);
                      return (
                        <Box sx={{ display: "flex", height: 12, borderRadius: 6, overflow: "hidden", bgcolor: "#eef2f7", mb: 1.5 }}>
                          <Box sx={{ width: `${(teacher.basicSalary / gross) * 100}%`, bgcolor: "var(--hero-mid)" }} />
                          <Box sx={{ width: `${(teacher.allowances / gross) * 100}%`, bgcolor: "#16a34a" }} />
                        </Box>
                      );
                    })()}
                    <Grid container spacing={1.5}>
                      {[
                        ["Basic", teacher.basicSalary, "#1a4a9c"],
                        ["Allowances", teacher.allowances, "#16a34a"],
                        ["Deductions", teacher.deductions, "#dc2626"],
                      ].map(([label, value, color]) => (
                        <Grid key={label as string} size={{ xs: 12, sm: 4 }}>
                          <Box sx={{ display: "flex", alignItems: "center", gap: 1, p: 1.25, borderRadius: "12px", bgcolor: "#f7f9fd" }}>
                            <Box sx={{ width: 10, height: 10, borderRadius: "3px", bgcolor: color as string }} />
                            <Typography sx={{ fontSize: 13, color: "text.secondary", fontWeight: 700, flex: 1 }}>{label as string}</Typography>
                            <Typography sx={{ fontWeight: 800, color: color as string }}>
                              {label === "Deductions" && value ? "- " : ""}
                              {rs(value as number)}
                            </Typography>
                          </Box>
                        </Grid>
                      ))}
                    </Grid>
                  </Card2>

                  <Card2 title="Salary history" icon={<SlipIcon />} delay={0.05}>
                    {salaries.length > 0 ? (
                      <>
                        <Box sx={{ display: "flex", gap: 2, mb: 2, flexWrap: "wrap" }}>
                          <Box sx={{ px: 1.5, py: 1, borderRadius: "12px", bgcolor: "#f0fdf4", color: "#166534", fontWeight: 700, fontSize: 13 }}>Paid {rs(paidTotal)}</Box>
                          {dueTotal > 0 && <Box sx={{ px: 1.5, py: 1, borderRadius: "12px", bgcolor: "#fef2f2", color: "#991b1b", fontWeight: 700, fontSize: 13 }}>Still due {rs(dueTotal)}</Box>}
                        </Box>
                        <TableContainer sx={{ borderRadius: "14px", border: "1px solid rgba(13,42,92,0.08)" }}>
                          <Table size="small">
                            <TableHead>
                              <TableRow sx={{ "& th": { fontWeight: 800, color: "#475569", bgcolor: "#f7f9fd", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.4px" } }}>
                                <TableCell>Month</TableCell>
                                <TableCell align="right">Net salary</TableCell>
                                <TableCell sx={{ width: 170 }}>Paid</TableCell>
                                <TableCell>Status</TableCell>
                                <TableCell>Paid on</TableCell>
                                <TableCell align="center">Slip</TableCell>
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {salaries.map((s) => {
                                const share = s.netSalary ? Math.min(100, (s.paidAmount / s.netSalary) * 100) : 0;
                                const st = SALARY_STATUS[s.status];
                                const c = s.status === "PAID" ? "#16a34a" : s.status === "PARTIAL" ? "#d97706" : s.status === "CANCELLED" ? "#94a3b8" : "#dc2626";
                                return (
                                  <TableRow key={s.id} hover sx={{ "& td": { py: 1.25 } }}>
                                    <TableCell sx={{ fontWeight: 700 }}>
                                      {MONTH_NAMES[s.month - 1]} {s.year}
                                    </TableCell>
                                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                                      {rs(s.netSalary)}
                                    </TableCell>
                                    <TableCell>
                                      <Typography sx={{ fontSize: 13, fontWeight: 700 }}>{rs(s.paidAmount)}</Typography>
                                      <Box sx={{ height: 5, borderRadius: 3, bgcolor: "#eef2f7", mt: 0.5, overflow: "hidden" }}>
                                        <Box sx={{ width: `${share}%`, height: 5, bgcolor: c }} />
                                      </Box>
                                    </TableCell>
                                    <TableCell>
                                      <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.6, px: 1, py: 0.25, borderRadius: "999px", bgcolor: alpha(c, 0.12), color: c, fontWeight: 800, fontSize: 12 }}>
                                        <Box sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: c }} />
                                        {st?.label ?? s.status}
                                      </Box>
                                    </TableCell>
                                    <TableCell sx={{ color: "text.secondary" }}>{s.paymentDate ? formatDate(s.paymentDate) : "-"}</TableCell>
                                    <TableCell align="center">
                                      <Tooltip title="Print salary slip">
                                        <IconButton size="small" onClick={() => window.open(`/salary/${s.id}/slip`, "_blank")} sx={{ color: "#1a4a9c", bgcolor: alpha("#1a4a9c", 0.07), borderRadius: "9px" }}>
                                          <SlipIcon fontSize="small" />
                                        </IconButton>
                                      </Tooltip>
                                    </TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </TableContainer>
                      </>
                    ) : (
                      <Box sx={{ textAlign: "center", py: 3 }}>
                        <Typography color="text.secondary">No salary records yet.</Typography>
                        <Button sx={{ mt: 1, borderRadius: "10px" }} onClick={() => router.push("/salary")}>
                          Go to Salaries
                        </Button>
                      </Box>
                    )}
                  </Card2>
                </>
              )}
            </Box>
          </Grid>

          {/* Side */}
          <Grid size={{ xs: 12, lg: 4 }}>
            {/* Mobile app: the school login email, whether the teacher uses the app */}
            <Box sx={{ mb: 2.5 }}>
              <AppLoginsPanel kind="teacher" id={id} />
            </Box>
            <Card2 title="Contact" icon={<PhoneIcon />} delay={0.1}>
              {(
                [
                  [<PhoneIcon key="p" />, "Phone", teacher.phone],
                  [<EmailIcon key="e" />, "Email", teacher.email],
                  [<HomeIcon key="a" />, "Address", [teacher.address, teacher.city].filter(Boolean).join(", ")],
                ] as [React.ReactNode, string, string | undefined][]
              ).map(([icon, label, value]) => (
                <Box key={label} sx={{ display: "flex", alignItems: "center", gap: 1.25, py: 1, borderBottom: "1px solid rgba(13,42,92,0.06)", "&:last-of-type": { borderBottom: "none" } }}>
                  <Box sx={{ color: "#1a4a9c", display: "flex", "& svg": { fontSize: 19 } }}>{icon}</Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: 11, fontWeight: 700, color: "text.secondary", textTransform: "uppercase" }}>{label}</Typography>
                    <Typography sx={{ fontWeight: 700, color: "#1e293b", wordBreak: "break-word", fontSize: 14 }}>{value || "-"}</Typography>
                  </Box>
                  {value && (
                    <Tooltip title={`Copy ${label.toLowerCase()}`}>
                      <IconButton size="small" onClick={() => copy(value, label)}>
                        <CopyIcon sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Tooltip>
                  )}
                </Box>
              ))}
            </Card2>

            {/* Pay over the last months */}
            {trend.length > 1 && (
              <Card2 title="Pay over recent months" icon={<TrendIcon />} delay={0.15}>
                <Box sx={{ display: "flex", alignItems: "flex-end", gap: 1, height: 110 }}>
                  {trend.map((s, i) => {
                    const c = s.status === "PAID" ? "#1a4a9c" : s.status === "PARTIAL" ? "#d97706" : "#dc2626";
                    return (
                      <Tooltip key={s.id} title={`${MONTH_NAMES[s.month - 1]} ${s.year}: ${rs(s.netSalary)} (${SALARY_STATUS[s.status]?.label ?? s.status})`}>
                        <Box sx={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 0.5, height: "100%", justifyContent: "flex-end" }}>
                          <Box
                            sx={{
                              width: "100%",
                              maxWidth: 26,
                              height: `${Math.max(8, (s.netSalary / maxPay) * 88)}px`,
                              borderRadius: "7px 7px 3px 3px",
                              background: `linear-gradient(180deg, ${alpha(c, 0.75)}, ${c})`,
                              transformOrigin: "bottom",
                              animation: `${grow} .6s cubic-bezier(.2,.8,.2,1) ${i * 0.05}s both`,
                            }}
                          />
                          <Typography sx={{ fontSize: 10.5, color: "text.secondary", fontWeight: 700 }}>{MONTH_NAMES[s.month - 1].slice(0, 3)}</Typography>
                        </Box>
                      </Tooltip>
                    );
                  })}
                </Box>
              </Card2>
            )}

            {/* Bank, shown like a card */}
            <Paper
              elevation={0}
              sx={{
                borderRadius: "20px",
                p: 2.5,
                mb: 2.5,
                color: "white",
                position: "relative",
                overflow: "hidden",
                background: "linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #2563eb 100%)",
                boxShadow: "0 14px 34px rgba(15,23,42,0.25)",
                animation: `${fadeUp} .45s ease .2s both`,
                "&::after": { content: '""', position: "absolute", width: 180, height: 180, borderRadius: "50%", right: -60, top: -70, bgcolor: "rgba(255,255,255,0.08)" },
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <BankIcon sx={{ opacity: 0.85 }} />
                <Typography sx={{ fontWeight: 800, flex: 1 }}>{teacher.bankName || "Bank details"}</Typography>
              </Box>
              {teacher.bankAccountNo ? (
                <>
                  <Typography sx={{ mt: 3, fontFamily: "monospace", fontSize: 18, letterSpacing: "2px" }}>{teacher.bankAccountNo.replace(/(.{4})/g, "$1 ").trim()}</Typography>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", mt: 1.5 }}>
                    <Box>
                      <Typography sx={{ fontSize: 10.5, opacity: 0.7, fontWeight: 700 }}>ACCOUNT HOLDER</Typography>
                      <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{fullName}</Typography>
                    </Box>
                    <Tooltip title="Copy account number">
                      <IconButton size="small" onClick={() => copy(teacher.bankAccountNo!, "Account number")} sx={{ color: "white", bgcolor: "rgba(255,255,255,0.12)" }}>
                        <CopyIcon sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Tooltip>
                  </Box>
                  {teacher.bankBranch && <Typography sx={{ fontSize: 12, opacity: 0.75, mt: 0.5 }}>{teacher.bankBranch}</Typography>}
                </>
              ) : (
                <Box sx={{ mt: 2 }}>
                  <Typography sx={{ opacity: 0.8, fontSize: 14 }}>No bank account added.</Typography>
                  <Button size="small" onClick={() => router.push(`/teachers/${id}/edit`)} sx={{ mt: 1, color: "white", border: "1px solid rgba(255,255,255,0.35)", borderRadius: "10px" }}>
                    Add bank details
                  </Button>
                </Box>
              )}
            </Paper>

            <Card2 title="Documents" icon={<CertificateIcon />} delay={0.25}>
              {(
                [
                  [<CertificateIcon key="x" />, "Experience letter", "Print or save as PDF", () => router.push(`/teachers/${id}/experience-letter`), false],
                  [<SlipIcon key="s" />, "Latest salary slip", lastSalary ? `${MONTH_NAMES[lastSalary.month - 1]} ${lastSalary.year}` : "No slips yet", () => lastSalary && window.open(`/salary/${lastSalary.id}/slip`, "_blank"), !lastSalary],
                ] as [React.ReactNode, string, string, () => void, boolean][]
              ).map(([icon, title, note, go, off]) => (
                <Box
                  key={title}
                  onClick={off ? undefined : go}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.5,
                    p: 1.25,
                    mb: 1,
                    borderRadius: "14px",
                    border: "1px solid rgba(13,42,92,0.08)",
                    cursor: off ? "default" : "pointer",
                    opacity: off ? 0.5 : 1,
                    transition: "all .18s ease",
                    "&:hover": off ? {} : { bgcolor: "#f7f9fd", transform: "translateX(3px)", borderColor: "rgba(26,74,156,0.25)" },
                  }}
                >
                  <Box sx={{ width: 38, height: 38, borderRadius: "11px", display: "grid", placeItems: "center", bgcolor: alpha("#1a4a9c", 0.08), color: "#1a4a9c" }}>{icon}</Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography sx={{ fontWeight: 800, fontSize: 14, color: "#1e293b" }}>{title}</Typography>
                    <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{note}</Typography>
                  </Box>
                </Box>
              ))}
            </Card2>
          </Grid>
        </Grid>
      </Box>
    </MainLayout>
  );
}
