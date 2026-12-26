"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Avatar, Box, Button, ButtonBase, Chip, Grid, Paper, Skeleton, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
  AccountBalanceWallet,
  ArrowForward,
  CalendarMonth,
  Class as ClassIcon,
  EventAvailable,
  Groups,
  HowToReg,
  PersonAdd,
  Receipt,
  ReportProblem,
  School,
  TrendingDown,
  TrendingUp,
  Payments,
} from "@mui/icons-material";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip as ChartTip, XAxis, YAxis } from "recharts";
import MainLayout from "@/components/layout/MainLayout";
import LeaveRequestsCard from "@/components/dashboard/LeaveRequestsCard";
import { formatCurrency } from "@/lib/utils";
import { BRAND, HERO_BG, colorFor, initials } from "@/components/academics/ui";

interface DashboardStats {
  totalStudents: number;
  activeStudents: number;
  totalTeachers: number;
  totalClasses: number;
  totalSections: number;
  pendingFeeVouchers: number;
  monthlyRevenue: number;
  todayRevenue: number;
  pendingAmount: number;
  attendancePercentage: number;
  pendingComplaints: number;
  newAdmissions?: number;
  recentVouchers: {
    id: string;
    voucherNo: string;
    studentId: string;
    totalAmount: number;
    status: string;
    student?: { firstName: string; lastName: string; registrationNo: string };
  }[];
}
interface RecentPayment {
  id: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  receiptNo: string;
  student: { id: string; registrationNo: string; firstName: string; lastName: string };
}
interface Finance {
  income: number;
  expenses: number;
  salaries: number;
  totalSpending: number;
  net: number;
}
interface Attendance {
  present: number;
  absent: number;
  late: number;
  leave: number;
  halfDay: number;
  total: number;
}

const card = {
  borderRadius: "16px",
  border: 1,
  borderColor: "divider",
  boxShadow: "0 1px 2px rgba(16,24,40,.04)",
} as const;
const greeting = () => {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Karachi" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [finance, setFinance] = useState<Finance | null>(null);
  const [recentPayments, setRecentPayments] = useState<RecentPayment[]>([]);
  const [chartData, setChartData] = useState<{ date: string; amount: number }[]>([]);
  const [attendance, setAttendance] = useState<Attendance | null>(null);
  const [strength, setStrength] = useState<{ name: string; students: number }[]>([]);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  // Monthly fee vouchers are generated when due (once, on the admin's dashboard)
  useEffect(() => {
    const run = async () => {
      try {
        const r = await fetch("/api/cron/auto-check");
        if (r.ok && (await r.json()).needsGeneration) await fetch("/api/cron/auto-check", { method: "POST" });
      } catch (e) {
        console.error("[Dashboard] Auto fee check failed:", e);
      }
    };
    if (status === "authenticated" && (session?.user?.role === "SUPER_ADMIN" || session?.user?.role === "ADMIN")) run();
  }, [status, session?.user?.role]);

  useEffect(() => {
    if (status !== "authenticated") return;
    const load = async () => {
      try {
        const r = await fetch("/api/dashboard");
        if (r.ok) {
          const d = await r.json();
          setStats(d.stats);
          setFinance(d.finance ?? null);
          setRecentPayments(d.recentPayments ?? []);
          setChartData(d.chartData ?? []);
          setAttendance(d.attendanceBreakdown ?? null);
          setStrength(d.classStrength ?? []);
        }
      } catch (e) {
        console.error("Failed to fetch dashboard data:", e);
      } finally {
        setLoading(false);
      }
    };
    void load();
    // New data arrived (the desktop app synced after attendance was marked in the teachers' app)
    const refresh = () => void load();
    window.addEventListener("campusly:data-changed", refresh);
    return () => window.removeEventListener("campusly:data-changed", refresh);
  }, [status]);

  const firstName = (session?.user?.name ?? "").split(" ")[0];
  const today = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" }).format(new Date());
  const thisMonth = chartData.at(-1)?.amount ?? 0;
  const lastMonth = chartData.at(-2)?.amount ?? 0;
  const trend = lastMonth > 0 ? Math.round(((thisMonth - lastMonth) / lastMonth) * 100) : null;

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        {/* Greeting */}
        <Paper elevation={0} sx={{ p: { xs: 2.5, md: 3.5 }, mb: 3, borderRadius: "20px", color: "white", background: HERO_BG, position: "relative", overflow: "hidden" }}>
          <Box sx={{ position: "absolute", right: -80, top: -90, width: 300, height: 300, borderRadius: "50%", bgcolor: "rgba(255,255,255,.06)" }} />
          <Box sx={{ position: "absolute", right: 140, bottom: -120, width: 220, height: 220, borderRadius: "50%", bgcolor: "rgba(255,200,87,.08)" }} />
          <Box sx={{ position: "relative", display: "flex", gap: 3, alignItems: { md: "center" }, justifyContent: "space-between", flexDirection: { xs: "column", md: "row" } }}>
            <Box>
              <Typography sx={{ opacity: 0.8, display: "flex", alignItems: "center", gap: 0.75, fontSize: 14 }}>
                <CalendarMonth sx={{ fontSize: 18 }} /> {today}
              </Typography>
              <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5 }}>
                {greeting()}
                {firstName ? `, ${firstName}` : ""}
              </Typography>
              <Typography sx={{ opacity: 0.85, mt: 0.5 }}>
                {loading
                  ? "Getting today's summary..."
                  : `${formatCurrency(stats?.todayRevenue ?? 0)} collected today${attendance?.total ? `, ${stats?.attendancePercentage ?? 0}% attendance` : ""}${stats?.pendingComplaints ? `, ${stats.pendingComplaints} complaint${stats.pendingComplaints === 1 ? "" : "s"} waiting` : ""}.`}
              </Typography>
            </Box>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
              {[
                { label: "New admission", icon: <PersonAdd />, path: "/students/admission" },
                { label: "Collect fee", icon: <Payments />, path: "/fees" },
                { label: "Attendance", icon: <HowToReg />, path: "/attendance" },
              ].map((a) => (
                <Button
                  key={a.label}
                  startIcon={a.icon}
                  onClick={() => router.push(a.path)}
                  sx={{
                    color: "white",
                    bgcolor: "rgba(255,255,255,.12)",
                    border: "1px solid rgba(255,255,255,.22)",
                    borderRadius: "12px",
                    px: 2,
                    py: 1,
                    fontWeight: 700,
                    textTransform: "none",
                    backdropFilter: "blur(6px)",
                    "&:hover": { bgcolor: "rgba(255,255,255,.2)" },
                  }}
                >
                  {a.label}
                </Button>
              ))}
            </Box>
          </Box>
        </Paper>

        {/* Key numbers */}
        <Grid container spacing={2.5} sx={{ mb: 3 }}>
          <Kpi
            loading={loading}
            label="Collected today"
            value={formatCurrency(stats?.todayRevenue ?? 0)}
            sub={`${recentPayments.filter((p) => new Date(p.paymentDate).toDateString() === new Date().toDateString()).length} receipts so far`}
            icon={<AccountBalanceWallet />}
            color="#2e7d32"
            onClick={() => router.push("/fees/payments")}
          />
          <Kpi
            loading={loading}
            label="This month"
            value={formatCurrency(stats?.monthlyRevenue ?? 0)}
            sub={trend === null ? "Fee collection" : `${trend >= 0 ? "+" : ""}${trend}% from last month`}
            subColor={trend === null ? undefined : trend >= 0 ? "#2e7d32" : "#c62828"}
            subIcon={trend === null ? undefined : trend >= 0 ? <TrendingUp sx={{ fontSize: 16 }} /> : <TrendingDown sx={{ fontSize: 16 }} />}
            icon={<TrendingUp />}
            color="#1565c0"
            onClick={() => router.push("/fees")}
          />
          <Kpi
            loading={loading}
            label="Dues outstanding"
            value={formatCurrency(stats?.pendingAmount ?? 0)}
            sub={`${stats?.pendingFeeVouchers ?? 0} unpaid vouchers`}
            icon={<Receipt />}
            color="#ef6c00"
            onClick={() => router.push("/fees/vouchers")}
          />
          <Kpi
            loading={loading}
            label="Students"
            value={(stats?.activeStudents ?? 0).toLocaleString()}
            sub={stats?.newAdmissions ? `${stats.newAdmissions} new this month` : `${stats?.totalStudents ?? 0} on record`}
            icon={<Groups />}
            color="#6a1b9a"
            onClick={() => router.push("/students")}
          />
        </Grid>

        {/* Leave requests waiting (students and teachers), red badges */}
        <LeaveRequestsCard card={card} />

        <Grid container spacing={2.5}>
          {/* Collection chart */}
          <Grid size={{ xs: 12, lg: 8 }}>
            <Paper elevation={0} sx={{ ...card, p: 2.5, height: "100%" }}>
              <Header title="Fee collection" sub="Last 12 months" action={trend !== null ? <TrendChip trend={trend} /> : undefined} />
              <Box sx={{ height: 280, mt: 1 }}>
                {loading ? (
                  <Skeleton variant="rounded" height={280} sx={{ borderRadius: "12px" }} />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={BRAND.sky} stopOpacity={0.35} />
                          <stop offset="100%" stopColor={BRAND.sky} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,.06)" />
                      <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#64748b" }} tickFormatter={(d: string) => d.split(" ")[0]} />
                      <YAxis tickLine={false} axisLine={false} width={48} tick={{ fontSize: 12, fill: "#64748b" }} tickFormatter={(v: number) => (v >= 100_000 ? `${+(v / 100_000).toFixed(1)}L` : v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
                      <ChartTip
                        formatter={(v) => [formatCurrency(Number(v)), "Collected"]}
                        contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", boxShadow: "0 8px 24px rgba(0,0,0,.08)" }}
                      />
                      <Area type="monotone" dataKey="amount" stroke={BRAND.blue} strokeWidth={2.5} fill="url(#fill)" activeDot={{ r: 5 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </Box>
            </Paper>
          </Grid>

          {/* Attendance today */}
          <Grid size={{ xs: 12, md: 6, lg: 4 }}>
            <AttendanceCard loading={loading} a={attendance} pct={stats?.attendancePercentage ?? 0} onOpen={() => router.push("/attendance")} />
          </Grid>

          {/* Finance this month */}
          {finance && (
            <Grid size={{ xs: 12, md: 6, lg: 4 }}>
              <Paper elevation={0} sx={{ ...card, p: 2.5, height: "100%" }}>
                <Header title="This month's money" sub="Fees in, spending out" onOpen={() => router.push("/finance")} />
                <Stack spacing={1.75} sx={{ mt: 2 }}>
                  <MoneyBar label="Fees collected" value={finance.income} max={Math.max(finance.income, finance.totalSpending, 1)} color="#2e7d32" />
                  <MoneyBar
                    label="Spending"
                    value={finance.totalSpending}
                    max={Math.max(finance.income, finance.totalSpending, 1)}
                    color="#c62828"
                    hint={finance.salaries > 0 ? `${formatCurrency(finance.expenses)} expenses + ${formatCurrency(finance.salaries)} salaries` : undefined}
                  />
                </Stack>
                <Box
                  sx={{
                    mt: 2.5,
                    p: 1.75,
                    borderRadius: "12px",
                    bgcolor: alpha(finance.net >= 0 ? "#1565c0" : "#e65100", 0.08),
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <Typography variant="body2" fontWeight={700} color="text.secondary">
                    {finance.net >= 0 ? "Surplus" : "Deficit"}
                  </Typography>
                  <Typography variant="h6" fontWeight={800} sx={{ color: finance.net >= 0 ? "#1565c0" : "#e65100" }}>
                    {formatCurrency(finance.net)}
                  </Typography>
                </Box>
              </Paper>
            </Grid>
          )}

          {/* Class strength */}
          <Grid size={{ xs: 12, md: 6, lg: 8 }}>
            <Paper elevation={0} sx={{ ...card, p: 2.5, height: "100%" }}>
              <Header title="Students per class" sub={`${stats?.totalClasses ?? 0} classes, ${stats?.totalSections ?? 0} sections`} onOpen={() => router.push("/classes")} />
              <Box sx={{ height: 240, mt: 1 }}>
                {loading ? (
                  <Skeleton variant="rounded" height={240} sx={{ borderRadius: "12px" }} />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={strength} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,.06)" />
                      <XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} tick={{ fontSize: 11, fill: "#64748b" }} tickFormatter={(n: string) => n.replace(/^Class\s+/i, "")} />
                      <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} tick={{ fontSize: 12, fill: "#64748b" }} />
                      <ChartTip cursor={{ fill: alpha(BRAND.blue, 0.06) }} formatter={(v) => [v, "Students"]} contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }} />
                      <Bar dataKey="students" radius={[6, 6, 0, 0]} maxBarSize={36}>
                        {strength.map((_, i) => (
                          <Cell key={i} fill={i % 2 ? BRAND.sky : BRAND.blue} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </Box>
            </Paper>
          </Grid>

          {/* At a glance */}
          {!finance && (
            <Grid size={{ xs: 12, md: 6, lg: 4 }}>
              <Glance stats={stats} loading={loading} go={(p) => router.push(p)} />
            </Grid>
          )}

          {/* Recent payments */}
          <Grid size={{ xs: 12, md: 6, lg: finance ? 4 : 6 }}>
            <Paper elevation={0} sx={{ ...card, p: 2.5, height: "100%" }}>
              <Header title="Latest receipts" sub="Fees received" onOpen={() => router.push("/fees/payments")} />
              <Stack spacing={0.5} sx={{ mt: 1.5 }}>
                {loading
                  ? [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} variant="rounded" height={48} sx={{ borderRadius: "12px" }} />)
                  : recentPayments.slice(0, 6).map((p) => {
                      const name = `${p.student?.firstName ?? ""} ${p.student?.lastName ?? ""}`.trim();
                      return (
                        <Row
                          key={p.id}
                          avatar={initials(name)}
                          color={colorFor(name)}
                          title={name || "Student"}
                          sub={`${p.receiptNo} · ${new Date(p.paymentDate).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`}
                          right={<Typography fontWeight={800} color="success.main">{formatCurrency(p.amount)}</Typography>}
                          onClick={() => p.student?.id && router.push(`/students/${p.student.id}`)}
                        />
                      );
                    })}
                {!loading && recentPayments.length === 0 && <Empty text="No payments yet" />}
              </Stack>
            </Paper>
          </Grid>

          {/* Recent vouchers */}
          <Grid size={{ xs: 12, md: 6, lg: finance ? 4 : 6 }}>
            <Paper elevation={0} sx={{ ...card, p: 2.5, height: "100%" }}>
              <Header title="Latest vouchers" sub="Fee vouchers issued" onOpen={() => router.push("/fees/vouchers")} />
              <Stack spacing={0.5} sx={{ mt: 1.5 }}>
                {loading
                  ? [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} variant="rounded" height={48} sx={{ borderRadius: "12px" }} />)
                  : (stats?.recentVouchers ?? []).slice(0, 6).map((v) => {
                      const name = `${v.student?.firstName ?? ""} ${v.student?.lastName ?? ""}`.trim();
                      const col = v.status === "PAID" ? "#2e7d32" : v.status === "PARTIAL" ? "#ef6c00" : "#c62828";
                      return (
                        <Row
                          key={v.id}
                          avatar={initials(name)}
                          color={colorFor(name)}
                          title={name || "Student"}
                          sub={`${v.voucherNo} · ${formatCurrency(v.totalAmount)}`}
                          right={<Chip size="small" label={v.status === "PAID" ? "Paid" : v.status === "PARTIAL" ? "Partly paid" : "Unpaid"} sx={{ fontWeight: 700, bgcolor: alpha(col, 0.1), color: col }} />}
                          onClick={() => router.push(`/students/${v.studentId}`)}
                        />
                      );
                    })}
                {!loading && !(stats?.recentVouchers ?? []).length && <Empty text="No vouchers yet" />}
              </Stack>
            </Paper>
          </Grid>

          {/* At a glance (with finance shown, it goes here) */}
          {finance && (
            <Grid size={{ xs: 12, md: 6, lg: 4 }}>
              <Glance stats={stats} loading={loading} go={(p) => router.push(p)} />
            </Grid>
          )}
        </Grid>
      </Box>
    </MainLayout>
  );
}

// ---------------------------------------------------------------- pieces

function Kpi(p: {
  loading: boolean;
  label: string;
  value: string;
  sub: string;
  subColor?: string;
  subIcon?: React.ReactNode;
  icon: React.ReactNode;
  color: string;
  onClick: () => void;
}) {
  return (
    <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
      <ButtonBase
        onClick={p.onClick}
        sx={{
          ...card,
          width: "100%",
          display: "block",
          textAlign: "left",
          p: 2.25,
          bgcolor: "background.paper",
          position: "relative",
          overflow: "hidden",
          transition: "box-shadow .2s, transform .2s",
          "&:hover": { boxShadow: `0 12px 30px ${alpha(p.color, 0.15)}`, transform: "translateY(-2px)" },
        }}
      >
        <Box sx={{ position: "absolute", right: -24, top: -24, width: 96, height: 96, borderRadius: "50%", bgcolor: alpha(p.color, 0.07) }} />
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, mb: 1.5 }}>
          <Avatar sx={{ width: 40, height: 40, borderRadius: "12px", bgcolor: alpha(p.color, 0.12), color: p.color }}>{p.icon}</Avatar>
          <Typography variant="body2" color="text.secondary" fontWeight={700}>
            {p.label}
          </Typography>
        </Box>
        {p.loading ? (
          <>
            <Skeleton width="70%" height={36} />
            <Skeleton width="50%" />
          </>
        ) : (
          <>
            <Typography variant="h5" fontWeight={800} noWrap sx={{ letterSpacing: -0.3 }}>
              {p.value}
            </Typography>
            <Typography variant="body2" sx={{ mt: 0.25, color: p.subColor ?? "text.secondary", display: "flex", alignItems: "center", gap: 0.5, fontWeight: p.subColor ? 700 : 400 }} noWrap>
              {p.subIcon}
              {p.sub}
            </Typography>
          </>
        )}
      </ButtonBase>
    </Grid>
  );
}

function Header({ title, sub, onOpen, action }: { title: string; sub?: string; onOpen?: () => void; action?: React.ReactNode }) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography fontWeight={800} sx={{ fontSize: 17 }}>
          {title}
        </Typography>
        {sub && (
          <Typography variant="body2" color="text.secondary">
            {sub}
          </Typography>
        )}
      </Box>
      {action}
      {onOpen && (
        <Button size="small" endIcon={<ArrowForward sx={{ fontSize: 16 }} />} onClick={onOpen} sx={{ borderRadius: "10px", textTransform: "none", fontWeight: 700 }}>
          Open
        </Button>
      )}
    </Box>
  );
}

function TrendChip({ trend }: { trend: number }) {
  const up = trend >= 0;
  const col = up ? "#2e7d32" : "#c62828";
  return (
    <Chip
      size="small"
      icon={up ? <TrendingUp /> : <TrendingDown />}
      label={`${up ? "+" : ""}${trend}% this month`}
      sx={{ fontWeight: 700, bgcolor: alpha(col, 0.1), color: col, "& .MuiChip-icon": { color: col } }}
    />
  );
}

function AttendanceCard({ loading, a, pct, onOpen }: { loading: boolean; a: Attendance | null; pct: number; onOpen: () => void }) {
  const parts = useMemo(
    () =>
      a
        ? [
            { name: "Present", value: a.present, color: "#2e7d32" },
            { name: "Late", value: a.late, color: "#f9a825" },
            { name: "Leave", value: a.leave + a.halfDay, color: "#1565c0" },
            { name: "Absent", value: a.absent, color: "#c62828" },
          ]
        : [],
    [a]
  );
  const marked = (a?.total ?? 0) > 0;
  return (
    <Paper elevation={0} sx={{ ...card, p: 2.5, height: "100%" }}>
      <Header title="Attendance today" sub={marked ? `${a!.total} students marked` : "Not marked yet"} onOpen={onOpen} />
      {loading ? (
        <Skeleton variant="circular" width={180} height={180} sx={{ mx: "auto", mt: 3 }} />
      ) : marked ? (
        <>
          <Box sx={{ position: "relative", height: 200, mt: 1 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={parts} dataKey="value" innerRadius={62} outerRadius={86} paddingAngle={2} stroke="none" startAngle={90} endAngle={-270}>
                  {parts.map((p) => (
                    <Cell key={p.name} fill={p.color} />
                  ))}
                </Pie>
                <ChartTip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }} />
              </PieChart>
            </ResponsiveContainer>
            <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", pointerEvents: "none" }}>
              <Box sx={{ textAlign: "center" }}>
                <Typography variant="h4" fontWeight={800}>
                  {pct}%
                </Typography>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  present
                </Typography>
              </Box>
            </Box>
          </Box>
          <Grid container spacing={1}>
            {parts.map((p) => (
              <Grid key={p.name} size={6}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <Box sx={{ width: 10, height: 10, borderRadius: "3px", bgcolor: p.color }} />
                  <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
                    {p.name}
                  </Typography>
                  <Typography variant="body2" fontWeight={800}>
                    {p.value}
                  </Typography>
                </Box>
              </Grid>
            ))}
          </Grid>
        </>
      ) : (
        <Box sx={{ textAlign: "center", py: 4 }}>
          <Avatar sx={{ mx: "auto", mb: 1.5, width: 64, height: 64, bgcolor: alpha("#2e7d32", 0.1), color: "#2e7d32", borderRadius: "18px" }}>
            <EventAvailable fontSize="large" />
          </Avatar>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            Class teachers have not marked attendance yet today.
          </Typography>
          <Button variant="contained" onClick={onOpen} sx={{ borderRadius: "10px", textTransform: "none", fontWeight: 700, boxShadow: "none" }}>
            Mark attendance
          </Button>
        </Box>
      )}
    </Paper>
  );
}

function MoneyBar({ label, value, max, color, hint }: { label: string; value: number; max: number; color: string; hint?: string }) {
  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.75 }}>
        <Typography variant="body2" color="text.secondary" fontWeight={600}>
          {label}
        </Typography>
        <Typography variant="body2" fontWeight={800}>
          {formatCurrency(value)}
        </Typography>
      </Box>
      <Box sx={{ height: 10, borderRadius: "6px", bgcolor: alpha(color, 0.1), overflow: "hidden" }}>
        <Box sx={{ height: "100%", width: `${Math.max(2, (value / max) * 100)}%`, bgcolor: color, borderRadius: "6px", transition: "width .6s ease" }} />
      </Box>
      {hint && (
        <Typography variant="caption" color="text.secondary">
          {hint}
        </Typography>
      )}
    </Box>
  );
}

function Glance({ stats, loading, go }: { stats: DashboardStats | null; loading: boolean; go: (p: string) => void }) {
  const items = [
    { label: "Teachers", value: stats?.totalTeachers ?? 0, icon: <School />, color: "#00897b", path: "/teachers" },
    { label: "Classes", value: stats?.totalClasses ?? 0, sub: `${stats?.totalSections ?? 0} sections`, icon: <ClassIcon />, color: "#1565c0", path: "/classes" },
    { label: "Complaints waiting", value: stats?.pendingComplaints ?? 0, icon: <ReportProblem />, color: stats?.pendingComplaints ? "#c62828" : "#2e7d32", path: "/complaints" },
    { label: "Unpaid vouchers", value: stats?.pendingFeeVouchers ?? 0, icon: <Receipt />, color: "#ef6c00", path: "/fees/vouchers" },
  ];
  return (
    <Paper elevation={0} sx={{ ...card, p: 2.5, height: "100%" }}>
      <Header title="School at a glance" />
      <Grid container spacing={1.5} sx={{ mt: 0.5 }}>
        {items.map((i) => (
          <Grid key={i.label} size={6}>
            <ButtonBase
              onClick={() => go(i.path)}
              sx={{ width: "100%", display: "block", textAlign: "left", p: 1.5, borderRadius: "14px", bgcolor: alpha(i.color, 0.06), "&:hover": { bgcolor: alpha(i.color, 0.11) } }}
            >
              <Avatar sx={{ width: 34, height: 34, borderRadius: "10px", bgcolor: alpha(i.color, 0.14), color: i.color, mb: 1 }}>{i.icon}</Avatar>
              {loading ? <Skeleton width={40} height={30} /> : <Typography variant="h6" fontWeight={800} lineHeight={1.2}>{i.value}</Typography>}
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                {i.label}
                {i.sub ? ` · ${i.sub}` : ""}
              </Typography>
            </ButtonBase>
          </Grid>
        ))}
      </Grid>
    </Paper>
  );
}

function Row(p: { avatar: string; color: string; title: string; sub: string; right: React.ReactNode; onClick?: () => void }) {
  return (
    <ButtonBase onClick={p.onClick} sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1.5, p: 1, borderRadius: "12px", textAlign: "left", "&:hover": { bgcolor: "action.hover" } }}>
      <Avatar sx={{ width: 36, height: 36, fontSize: 13, fontWeight: 700, bgcolor: alpha(p.color, 0.14), color: p.color }}>{p.avatar || "?"}</Avatar>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" fontWeight={700} noWrap>
          {p.title}
        </Typography>
        <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
          {p.sub}
        </Typography>
      </Box>
      {p.right}
    </ButtonBase>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <Typography color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
      {text}
    </Typography>
  );
}
