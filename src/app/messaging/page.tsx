"use client";
import { useBrand } from "@/hooks/useBrand";

import { useState, useEffect, useMemo } from "react";
import { Collapse, Fade, Stack } from "@mui/material";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Box,
  Typography,
  Paper,
  TextField,
  Button,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Avatar,
  IconButton,
  Divider,
  CircularProgress,
  Alert,
  Card,
  CardContent,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Checkbox,
  Tab,
  Tabs,
  Tooltip,
  InputAdornment,
  FormControlLabel,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";
import {
  WhatsApp as WhatsAppIcon,
  Sms as SmsIcon,
  Send as SendIcon,
  Search as SearchIcon,
  Clear as ClearIcon,
  Person as PersonIcon,
  School as SchoolIcon,
  History as HistoryIcon,
  Settings as SettingsIcon,
  CheckCircle,
  Error as ErrorIcon,
  Schedule as ScheduleIcon,
  Refresh as RefreshIcon,
  Dialpad as DialpadIcon,
  Close as CloseIcon,
  Groups as GroupsIcon,
  AutoAwesome as SparkIcon,
  OpenInNew as OpenIcon,
} from "@mui/icons-material";
import MainLayout from "@/components/layout/MainLayout";
import { toast } from "sonner";
import SmsPhonePanel from "@/components/messaging/SmsPhonePanel";
import PhoneNumbersField, { pkMasked } from "@/components/sms/PhoneNumbersField";
import { smsParts } from "@/components/sms/QuickSmsDialog";
import { smsApi } from "@/components/sms/sms-data";
import { enter, fadeUp, pop, skeleton } from "@/components/ui/motion";
import { fifoCompare, isOutstanding, rs, round2, shortPeriodLabel } from "@/lib/fee-utils";

interface Student {
  id: string;
  registrationNo: string;
  firstName: string;
  lastName: string;
  fatherName: string;
  class?: { name: string };
  section?: { name: string };
  guardianName: string;
  guardianPhone: string;
  guardianWhatsapp?: string;
  phone?: string;
  photo?: string;
  monthlyFee?: number;
  // Unpaid / partly paid vouchers (from the students list API)
  feeVouchers?: {
    month: number;
    year: number;
    balanceDue: number;
    status: string;
    dueDate?: string;
    isOpeningBalance?: boolean;
  }[];
}

// What a student owes, for the fee placeholders in messages
function feeInfo(student: Student) {
  const due = (student.feeVouchers ?? [])
    .filter((v) => isOutstanding(v.status) && v.balanceDue > 0)
    .sort(fifoCompare);
  const total = round2(due.reduce((sum, v) => sum + v.balanceDue, 0));
  const latestDue = due
    .filter((v) => !v.isOpeningBalance && !(v.month === 0 && v.year === 0) && v.dueDate)
    .map((v) => new Date(v.dueDate as string))
    .sort((a, b) => b.getTime() - a.getTime())[0];
  return {
    total,
    totalText: rs(total),
    // e.g. "Opening balance Rs. 5,000, Oct 2026 Rs. 3,500" (short, to keep SMS compact)
    monthsText: due.length
      ? due
          .map((v) => `${v.isOpeningBalance || (v.month === 0 && v.year === 0) ? "Opening balance" : shortPeriodLabel(v)} ${rs(v.balanceDue)}`)
          .join(", ")
      : "no dues",
    dueDateText: (latestDue ?? new Date()).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" }),
    monthlyFeeText: rs(student.monthlyFee ?? 0),
  };
}

// Placeholders that need fee data; messages using them skip students with nothing due
const FEE_PLACEHOLDERS = ["{totalDue}", "{dueMonths}", "{dueDate}"];
const usesFeeDetails = (text: string) => FEE_PLACEHOLDERS.some((p) => text.includes(p));

interface ClassOption {
  id: string;
  name: string;
  sections: { id: string; name: string }[];
}

interface MessageHistory {
  id: string;
  type: string;
  status: string;
  content: string;
  templateName?: string;
  recipientName: string;
  recipientPhone: string;
  createdAt: string;
  sentAt?: string;
  errorMessage?: string;
  student: {
    firstName: string;
    lastName: string;
    registrationNo: string;
    class?: { name: string };
    section?: { name: string };
  };
  sentBy: {
    firstName: string;
    lastName: string;
  };
}

interface MessagingSettings {
  whatsappNumber?: string;
  whatsappEnabled: boolean;
  whatsappConfigured: boolean;
  smsNumber?: string;
  smsEnabled: boolean;
  smsConfigured: boolean;
}

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`messaging-tabpanel-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ pt: 2 }}>{children}</Box>}
    </div>
  );
}

// Message templates with placeholders
const MESSAGE_TEMPLATES = [
  {
    id: "fee_reminder",
    title: "Fee Reminder",
    message: "Dear {guardianName}, fee reminder for {studentName} ({className}). Outstanding: {totalDue} ({dueMonths}). Due date: {dueDate}. Please pay at the school office. - Al-Huda Public School",
  },
  {
    id: "absent_notice",
    title: "Absent Notice",
    message: "Dear {guardianName}, your child {studentName} ({className}) was marked absent today ({date}). Please contact the school if there are any concerns. - Al-Huda Public School",
  },
  {
    id: "late_arrival",
    title: "Late Arrival",
    message: "Dear {guardianName}, your child {studentName} ({className}) arrived late to school today ({date}). Please ensure punctuality. - Al-Huda Public School",
  },
  {
    id: "ptm_notice",
    title: "PTM Notice",
    message: "Dear {guardianName}, you are invited to attend the Parent-Teacher Meeting for {studentName} ({className}) scheduled for [DATE]. Your presence is important. - Al-Huda Public School",
  },
  {
    id: "exam_schedule",
    title: "Exam Schedule",
    message: "Dear {guardianName}, please note that exams for {studentName} ({className}) will begin from [DATE]. Kindly ensure proper preparation. - Al-Huda Public School",
  },
  {
    id: "result_announcement",
    title: "Result Announcement",
    message: "Dear {guardianName}, the exam results for {studentName} ({className}) have been announced. Please visit the school to collect the report card. - Al-Huda Public School",
  },
  {
    id: "holiday_notice",
    title: "Holiday Notice",
    message: "Dear {guardianName}, please note that the school will remain closed on [DATE] due to [REASON]. Classes will resume on [DATE]. - Al-Huda Public School",
  },
  {
    id: "general",
    title: "General Message",
    message: "Dear {guardianName}, [Your message here]. - Al-Huda Public School",
  },
];

export default function MessagingPage() {
  const otherSchool = useBrand().otherName;
  const { data: session, status } = useSession();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<Student[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSection, setSelectedSection] = useState("");
  const [messageType, setMessageType] = useState<"whatsapp" | "sms">("whatsapp");
  const [message, setMessage] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [tabValue, setTabValue] = useState(0);
  const [selectAll, setSelectAll] = useState(false);

  const [enablingSms, setEnablingSms] = useState(false);
  // Numbers typed by hand (SMS only): hidden until asked for
  const [numbers, setNumbers] = useState<string[]>([]);
  const [showNumbers, setShowNumbers] = useState(false);
  const chooseChannel = (t: "sms" | "whatsapp") => {
    setMessageType(t);
    setTabValue(t === "whatsapp" ? 0 : 1);
    try {
      localStorage.setItem("campusly:messaging-channel", t);
    } catch {}
  };

  // Message history state
  const [messageHistory, setMessageHistory] = useState<MessageHistory[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  
  // Settings state
  const [settings, setSettings] = useState<MessagingSettings | null>(null);
  const [settingsDialogOpen, setSettingsDialogOpen] = useState(false);
  const [settingsForm, setSettingsForm] = useState({
    whatsappNumber: "",
    whatsappApiKey: "",
    whatsappEnabled: false,
    smsNumber: "",
    smsApiKey: "",
    smsEnabled: false,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  // Fetch data on mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [classesRes, settingsRes] = await Promise.all([
          fetch("/api/classes"),
          fetch("/api/messaging/settings"),
        ]);

        if (classesRes.ok) {
          const data = await classesRes.json();
          setClasses(data.classes || []);
        }

        if (settingsRes.ok) {
          const data = await settingsRes.json();
          setSettings(data);
          // Open on a channel that works: the last one used if still on, else SMS, else WhatsApp
          let last: string | null = null;
          try {
            last = localStorage.getItem("campusly:messaging-channel");
          } catch {}
          const on = { sms: !!data.smsEnabled, whatsapp: !!data.whatsappEnabled };
          const pick: "sms" | "whatsapp" = last === "whatsapp" && on.whatsapp ? "whatsapp" : last === "sms" && on.sms ? "sms" : on.sms ? "sms" : on.whatsapp ? "whatsapp" : "sms";
          setMessageType(pick);
          setTabValue(pick === "whatsapp" ? 0 : 1);
          setSettingsForm({
            whatsappNumber: data.whatsappNumber || "",
            whatsappApiKey: "",
            whatsappEnabled: data.whatsappEnabled || false,
            smsNumber: data.smsNumber || "",
            smsApiKey: "",
            smsEnabled: data.smsEnabled || false,
          });
        }
      } catch (error) {
        console.error("Failed to fetch data:", error);
        toast.error("Failed to load data");
      } finally {
        setLoading(false);
      }
    };

    if (status === "authenticated") {
      fetchData();
    }
  }, [status]);

  // Fetch message history
  const fetchMessageHistory = async () => {
    try {
      setHistoryLoading(true);
      const res = await fetch("/api/messaging?limit=50");
      if (res.ok) {
        const data = await res.json();
        setMessageHistory(data.data || []);
      }
    } catch (error) {
      console.error("Failed to fetch message history:", error);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (status === "authenticated") {
      fetchMessageHistory();
    }
  }, [status]);

  // Students are loaded from the server: the first 10 by default, all of
  // them with "Load all". Search and class/section filters run on the server.
  const [showAllStudents, setShowAllStudents] = useState(false);
  const [studentsTotal, setStudentsTotal] = useState(0);
  const [studentsLoading, setStudentsLoading] = useState(false);
  useEffect(() => {
    if (status !== "authenticated") return;
    const t = setTimeout(async () => {
      setStudentsLoading(true);
      try {
        const q = new URLSearchParams({ page: "1", limit: showAllStudents ? "5000" : "10", sortBy: "firstName", sortOrder: "asc" });
        if (searchQuery.trim()) q.set("search", searchQuery.trim());
        if (selectedClass) q.set("classId", selectedClass);
        if (selectedSection) q.set("sectionId", selectedSection);
        const res = await fetch(`/api/students?${q}`);
        if (res.ok) {
          const d = await res.json();
          setStudents(d.data || []);
          setStudentsTotal(d.pagination?.total ?? (d.data || []).length);
        }
      } finally {
        setStudentsLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [status, searchQuery, selectedClass, selectedSection, showAllStudents]);

  // Filter students based on search and filters
  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const searchLower = searchQuery.toLowerCase();
      const matchesSearch =
        !searchQuery ||
        `${student.firstName} ${student.lastName}`.toLowerCase().includes(searchLower) ||
        (student.registrationNo ?? "").toLowerCase().includes(searchLower) ||
        (student.guardianName ?? "").toLowerCase().includes(searchLower) ||
        (student.guardianPhone ?? "").includes(searchQuery) ||
        (student.fatherName ?? "").toLowerCase().includes(searchLower);

      const matchesClass =
        !selectedClass ||
        student.class?.name === classes.find((c) => c.id === selectedClass)?.name;
      const matchesSection =
        !selectedSection ||
        student.section?.name ===
          classes
            .find((c) => c.id === selectedClass)
            ?.sections.find((s) => s.id === selectedSection)?.name;

      return matchesSearch && matchesClass && matchesSection;
    });
  }, [students, searchQuery, selectedClass, selectedSection, classes]);

  const selectedClassData = classes.find((c) => c.id === selectedClass);
  const sections = selectedClassData?.sections || [];

  const handleStudentSelect = (student: Student) => {
    const isSelected = selectedStudents.some((s) => s.id === student.id);
    if (isSelected) {
      setSelectedStudents(selectedStudents.filter((s) => s.id !== student.id));
    } else {
      setSelectedStudents([...selectedStudents, student]);
    }
  };

  const handleSelectAll = () => {
    if (selectAll) {
      setSelectedStudents([]);
    } else {
      setSelectedStudents(filteredStudents);
    }
    setSelectAll(!selectAll);
  };

  const handleRemoveSelected = (studentId: string) => {
    setSelectedStudents(selectedStudents.filter((s) => s.id !== studentId));
  };

  const handleClearSelection = () => {
    setSelectedStudents([]);
    setSelectAll(false);
  };

  // Apply template with student data
  const applyTemplate = (templateId: string) => {
    const found = MESSAGE_TEMPLATES.find((t) => t.id === templateId);
    if (!found) return;
    // Another school in the online app signs with its own name
    const template = otherSchool ? { ...found, message: found.message.replace(/ - Al-Huda Public School$/, ` - ${otherSchool}`) } : found;

    setSelectedTemplate(templateId);
    
    // If only one student is selected, populate with their data
    if (selectedStudents.length === 1) {
      const student = selectedStudents[0];
      setMessage(personalizeMessage(student, template.message));
    } else {
      // For multiple students, show template with placeholders
      setMessage(template.message);
    }
  };

  // Personalize message for each student
  const personalizeMessage = (student: Student, baseMessage: string): string => {
    const today = new Date().toLocaleDateString("en-PK", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    
    const fee = feeInfo(student);
    return baseMessage
      .replace(/{guardianName}/g, student.guardianName)
      .replace(/{studentName}/g, `${student.firstName} ${student.lastName}`)
      .replace(/{className}/g, `${student.class?.name || ""} ${student.section?.name || ""}`.trim())
      .replace(/{date}/g, today)
      .replace(/{totalDue}/g, fee.totalText)
      .replace(/{dueMonths}/g, fee.monthsText)
      .replace(/{dueDate}/g, fee.dueDateText)
      .replace(/{monthlyFee}/g, fee.monthlyFeeText);
  };

  // Number a message would go to (parent first, then the student's own)
  const contactFor = (st: Student, type: "whatsapp" | "sms") =>
    (type === "whatsapp"
      ? st.guardianWhatsapp || st.guardianPhone || st.phone
      : st.guardianPhone || st.guardianWhatsapp || st.phone
    )?.trim() || "";
  const [noContact, setNoContact] = useState<{ missing: Student[]; sendable: Student[] } | null>(null);

  const typed = messageType === "sms" ? numbers : [];
  const handleSendMessage = async () => {
    if (selectedStudents.length === 0 && typed.length === 0) {
      toast.error("Pick a student, or enter a phone number");
      return;
    }

    if (!message.trim()) {
      toast.error("Please enter a message");
      return;
    }

    // Check if messaging is configured
    if (messageType === "whatsapp" && !settings?.whatsappEnabled) {
      toast.error("WhatsApp is not configured. Please configure it in settings.");
      setSettingsDialogOpen(true);
      return;
    }

    if (messageType === "sms" && !settings?.smsEnabled) {
      toast.error('SMS is turned off. Use "Turn on SMS" in the SMS setup steps.');
      return;
    }

    // Typed numbers get the message as written: no student to fill placeholders from
    if (typed.length) {
      if (/\{(studentName|guardianName|className|totalDue|dueMonths|dueDate|monthlyFee)\}/.test(message)) {
        toast.error("Placeholders like {studentName} need a student. Remove them to send to typed numbers.");
        return;
      }
      setSending(true);
      try {
        const r = await smsApi<{ queued: number }>({ action: "send", numbers: typed, body: message.replace(/\{date\}/g, new Date().toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" })) });
        toast.success(`${r.queued} SMS to typed number${r.queued === 1 ? "" : "s"} sent to the school phone`);
        setNumbers([]);
        if (!selectedStudents.length) {
          setMessage("");
          setSelectedTemplate("");
          setShowNumbers(false);
        }
      } catch (e) {
        toast.error((e as Error).message);
        return;
      } finally {
        setSending(false);
      }
      if (!selectedStudents.length) return;
    }

    // Fee reminders only go to students who actually owe something
    let targets = selectedStudents;
    if (usesFeeDetails(message)) {
      targets = selectedStudents.filter((st) => feeInfo(st).total > 0);
      if (targets.length === 0) {
        toast.error("None of the selected students have unpaid fees");
        return;
      }
      if (targets.length < selectedStudents.length) {
        toast.info(`${selectedStudents.length - targets.length} student(s) with no dues were skipped`);
      }
    }

    // Parents with no contact number can't be messaged: tell the user first
    const missing = targets.filter((st) => !contactFor(st, messageType));
    if (missing.length > 0) {
      setNoContact({ missing, sendable: targets.filter((st) => !!contactFor(st, messageType)) });
      return;
    }

    await sendTo(targets);
  };

  // Sends the message to these students' parents (all have a number)
  const sendTo = async (targets: Student[]) => {
    setSending(true);

    try {
      // Prepare recipients with personalized messages
      const recipients = targets.map((student) => ({
        studentId: student.id,
        guardianName: student.guardianName,
        guardianPhone: student.guardianPhone,
        guardianWhatsapp: student.guardianWhatsapp,
        studentPhone: student.phone,
        personalizedMessage: personalizeMessage(student, message),
      }));

      const res = await fetch("/api/messaging", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: messageType.toUpperCase(),
          content: message, // Base message
          templateName: selectedTemplate || undefined,
          recipients,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        toast.success(data.message);
        setMessage("");
        setSelectedTemplate("");
        fetchMessageHistory(); // Refresh history
      } else {
        toast.error(data.error || "Failed to send messages");
      }
    } catch (error) {
      toast.error("Failed to send messages");
    } finally {
      setSending(false);
    }
  };

  const enableSms = async () => {
    setEnablingSms(true);
    try {
      const res = await fetch("/api/messaging/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...settingsForm, smsEnabled: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(res.status === 403 ? "Only an admin can turn on SMS" : data.error || "Could not turn on SMS");
        return;
      }
      setSettingsForm((f) => ({ ...f, smsEnabled: true }));
      setSettings((prev) => (prev ? { ...prev, smsEnabled: true } : prev));
      toast.success("SMS turned on");
    } catch {
      toast.error("Could not turn on SMS");
    } finally {
      setEnablingSms(false);
    }
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      const res = await fetch("/api/messaging/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settingsForm),
      });

      const data = await res.json();

      if (res.ok) {
        toast.success("Settings saved successfully");
        setSettings({
          whatsappNumber: data.whatsappNumber,
          whatsappEnabled: data.whatsappEnabled,
          whatsappConfigured: data.whatsappConfigured,
          smsNumber: data.smsNumber,
          smsEnabled: data.smsEnabled,
          smsConfigured: data.smsConfigured,
        });
        setSettingsDialogOpen(false);
      } else {
        toast.error(data.error || "Failed to save settings");
      }
    } catch (error) {
      toast.error("Failed to save settings");
    } finally {
      setSavingSettings(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "SENT":
      case "DELIVERED":
        return "success";
      case "PENDING":
        return "warning";
      case "FAILED":
        return "error";
      default:
        return "default";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "SENT":
      case "DELIVERED":
        return <CheckCircle fontSize="small" color="success" />;
      case "PENDING":
        return <ScheduleIcon fontSize="small" color="warning" />;
      case "FAILED":
        return <ErrorIcon fontSize="small" color="error" />;
      default:
        return null;
    }
  };

  const selectedIds = useMemo(() => new Set(selectedStudents.map((s) => s.id)), [selectedStudents]);
  const counter = smsParts(message);
  const previewStudent = selectedStudents[0];
  const preview = message ? (previewStudent ? personalizeMessage(previewStudent, message) : message) : "";
  const recipientsCount = selectedStudents.length + typed.length;
  const channels = [
    { key: "sms" as const, label: "SMS", icon: <SmsIcon sx={{ fontSize: 18 }} />, on: !!settings?.smsEnabled, note: settings?.smsEnabled ? "School phone" : "Turned off" },
    { key: "whatsapp" as const, label: "WhatsApp", icon: <WhatsAppIcon sx={{ fontSize: 18 }} />, on: !!settings?.whatsappEnabled, note: settings?.whatsappEnabled ? "CallMeBot" : "Not set up" },
  ];
  const card = { borderRadius: "20px", border: "1px solid rgba(13,42,92,0.08)", boxShadow: "0 6px 24px rgba(13,42,92,.05)" } as const;
  const label = { fontSize: 12, fontWeight: 800, letterSpacing: ".8px", color: "text.secondary" } as const;

  if (status === "loading") {
    return (
      <MainLayout>
        <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "60vh" }}>
          <CircularProgress />
        </Box>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        {/* Banner with the channel switch */}
        <Paper
          elevation={0}
          sx={{
            ...enter(0),
            position: "relative",
            overflow: "hidden",
            p: { xs: 2.5, md: 3 },
            mb: 3,
            borderRadius: "24px",
            color: "white",
            background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)",
            boxShadow: "0 18px 40px rgba(13,42,92,0.2)",
            "&::after": { content: '""', position: "absolute", right: -60, bottom: -140, width: 320, height: 320, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,255,255,.15), transparent 70%)", pointerEvents: "none" },
          }}
        >
          <Box sx={{ position: "relative", display: "grid", gap: 2.5, alignItems: "center", gridTemplateColumns: { xs: "1fr", lg: "minmax(0,1fr) auto auto" } }}>
            <Stack direction="row" spacing={2} alignItems="center" sx={{ minWidth: 0 }}>
              <Box sx={{ width: 56, height: 56, flexShrink: 0, borderRadius: "16px", display: "grid", placeItems: "center", bgcolor: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.3)" }}>
                <GroupsIcon />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: "1.7rem", fontWeight: 800, letterSpacing: "-0.4px", lineHeight: 1.2 }}>Messaging</Typography>
                <Typography sx={{ fontSize: 14, opacity: 0.88, mt: 0.5 }}>Fee reminders, notices and news to parents, by SMS or WhatsApp</Typography>
              </Box>
            </Stack>
            {/* Channel switch: the configured one opens first */}
            <Box sx={{ display: "flex", p: 0.5, gap: 0.5, borderRadius: "16px", bgcolor: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.2)" }}>
              {channels.map((c) => {
                const active = messageType === c.key;
                return (
                  <Box
                    key={c.key}
                    component="button"
                    onClick={() => chooseChannel(c.key)}
                    sx={{
                      border: 0,
                      cursor: "pointer",
                      fontFamily: "inherit",
                      textAlign: "left",
                      px: 1.75,
                      py: 1,
                      minWidth: 150,
                      borderRadius: "12px",
                      color: active ? "#0d2a5c" : "white",
                      bgcolor: active ? "white" : "transparent",
                      boxShadow: active ? "0 6px 18px rgba(0,0,0,.15)" : "none",
                      transition: "all .25s cubic-bezier(.2,.7,.2,1)",
                      display: "flex",
                      alignItems: "center",
                      gap: 1.25,
                      "&:hover": { bgcolor: active ? "white" : "rgba(255,255,255,.1)" },
                    }}
                  >
                    <Box sx={{ width: 32, height: 32, borderRadius: "10px", display: "grid", placeItems: "center", bgcolor: active ? (c.key === "sms" ? "#e8f0ff" : "#dcfce7") : "rgba(255,255,255,.14)", color: active ? (c.key === "sms" ? "#1a4fb0" : "#15803d") : "white" }}>
                      {c.icon}
                    </Box>
                    <Box>
                      <Typography sx={{ fontWeight: 800, fontSize: 14, lineHeight: 1.2 }}>{c.label}</Typography>
                      <Stack direction="row" spacing={0.6} alignItems="center">
                        <Box sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: c.on ? "#22c55e" : "#f59e0b" }} />
                        <Typography sx={{ fontSize: 11.5, opacity: 0.8 }}>{c.note}</Typography>
                      </Stack>
                    </Box>
                  </Box>
                );
              })}
            </Box>
            <Stack direction={{ xs: "row", lg: "column" }} spacing={1}>
              <Button startIcon={<OpenIcon />} onClick={() => router.push("/sms")} sx={{ height: 38, color: "white", border: "1px solid rgba(255,255,255,0.35)", borderRadius: "12px", fontWeight: 700, "&:hover": { bgcolor: "rgba(255,255,255,.1)" } }}>
                SMS Center
              </Button>
              <Button startIcon={<SettingsIcon />} onClick={() => setSettingsDialogOpen(true)} sx={{ height: 38, color: "white", border: "1px solid rgba(255,255,255,0.35)", borderRadius: "12px", fontWeight: 700, "&:hover": { bgcolor: "rgba(255,255,255,.1)" } }}>
                Settings
              </Button>
            </Stack>
          </Box>
        </Paper>

        {settings && !settings.whatsappEnabled && !settings.smsEnabled && (
          <Alert severity="warning" sx={{ ...enter(1), mb: 3, borderRadius: "14px" }} action={<Button onClick={enableSms} disabled={enablingSms}>Turn on SMS</Button>}>
            No messaging channel is on yet. SMS goes out from the school&apos;s own phone.
          </Alert>
        )}

        <Grid container spacing={2.5}>
          {/* Left: pick students */}
          <Grid size={{ xs: 12, md: 5 }}>
            <Paper elevation={0} sx={{ ...card, ...enter(1), p: 2, height: { md: "calc(100vh - 230px)" }, minHeight: 480, display: "flex", flexDirection: "column" }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
                <Typography sx={{ fontWeight: 800, fontSize: 17 }}>Students</Typography>
                <Box sx={{ px: 1.25, height: 26, borderRadius: "13px", display: "flex", alignItems: "center", fontSize: 12.5, fontWeight: 800, bgcolor: selectedStudents.length ? "primary.main" : "#eef2f7", color: selectedStudents.length ? "white" : "text.secondary", transition: "all .25s" }}>
                  {selectedStudents.length} selected
                </Box>
              </Stack>

              <TextField
                fullWidth
                size="small"
                placeholder="Search name, father, reg. no or phone"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                  endAdornment: searchQuery && (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => setSearchQuery("")}>
                        <ClearIcon fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
                sx={{ mb: 1.25, "& .MuiOutlinedInput-root": { borderRadius: "12px", bgcolor: "#fbfcfe" } }}
              />
              <Grid container spacing={1} sx={{ mb: 1.25 }}>
                <Grid size={{ xs: 6 }}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Class</InputLabel>
                    <Select
                      value={selectedClass}
                      label="Class"
                      onChange={(e) => {
                        setSelectedClass(e.target.value);
                        setSelectedSection("");
                      }}
                      sx={{ borderRadius: "12px" }}
                    >
                      <MenuItem value="">All classes</MenuItem>
                      {classes.map((c) => (
                        <MenuItem key={c.id} value={c.id}>
                          {c.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <FormControl fullWidth size="small" disabled={!selectedClass}>
                    <InputLabel>Section</InputLabel>
                    <Select value={selectedSection} label="Section" onChange={(e) => setSelectedSection(e.target.value)} sx={{ borderRadius: "12px" }}>
                      <MenuItem value="">All sections</MenuItem>
                      {sections.map((s) => (
                        <MenuItem key={s.id} value={s.id}>
                          {s.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              </Grid>

              {/* Quick picks */}
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
                <Chip
                  size="small"
                  icon={<Checkbox size="small" checked={selectAll} sx={{ p: 0, ml: "4px !important" }} />}
                  label={`All shown (${filteredStudents.length})`}
                  onClick={handleSelectAll}
                  variant={selectAll ? "filled" : "outlined"}
                  color={selectAll ? "primary" : "default"}
                  sx={{ fontWeight: 700, borderRadius: "10px" }}
                />
                <Chip
                  size="small"
                  label="With unpaid fees"
                  onClick={() => {
                    const withDues = filteredStudents.filter((st) => feeInfo(st).total > 0);
                    setSelectedStudents(withDues);
                    setSelectAll(false);
                    toast.info(`${withDues.length} student(s) with unpaid fees selected`);
                  }}
                  variant="outlined"
                  sx={{ fontWeight: 700, borderRadius: "10px" }}
                />
                {selectedStudents.length > 0 && (
                  <Chip size="small" label="Clear" onDelete={handleClearSelection} onClick={handleClearSelection} sx={{ fontWeight: 700, borderRadius: "10px", animation: `${pop} .2s ease both` }} />
                )}
              </Stack>
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.5, minHeight: 30 }}>
                <Typography variant="caption" color="text.secondary">
                  {studentsLoading ? "Loading..." : `Showing ${students.length} of ${studentsTotal}`}
                </Typography>
                {students.length < studentsTotal ? (
                  <Button size="small" onClick={() => setShowAllStudents(true)} disabled={studentsLoading}>
                    Load all {studentsTotal}
                  </Button>
                ) : showAllStudents ? (
                  <Button size="small" onClick={() => setShowAllStudents(false)}>
                    Show first 10
                  </Button>
                ) : null}
              </Stack>

              {/* Student list */}
              <Box sx={{ flex: 1, overflow: "auto", mx: -1, px: 1 }}>
                {studentsLoading && students.length === 0 ? (
                  [0, 1, 2, 3, 4, 5].map((i) => (
                    <Stack key={i} direction="row" spacing={1.5} alignItems="center" sx={{ py: 1.25 }}>
                      <Box sx={{ ...skeleton, width: 40, height: 40, borderRadius: "50%" }} />
                      <Box sx={{ flex: 1 }}>
                        <Box sx={{ ...skeleton, width: "45%", height: 13, mb: 0.75 }} />
                        <Box sx={{ ...skeleton, width: "75%", height: 11 }} />
                      </Box>
                    </Stack>
                  ))
                ) : filteredStudents.length === 0 ? (
                  <Box sx={{ ...enter(0), textAlign: "center", py: 5 }}>
                    <SchoolIcon sx={{ fontSize: 44, color: "#cbd5e1" }} />
                    <Typography color="text.secondary" fontWeight={700}>
                      No students found
                    </Typography>
                  </Box>
                ) : (
                  filteredStudents.map((student, i) => {
                    const on = selectedIds.has(student.id);
                    const contact = contactFor(student, messageType);
                    const due = feeInfo(student).total;
                    return (
                      <Box
                        key={student.id}
                        onClick={() => handleStudentSelect(student)}
                        sx={{
                          ...enter(i, 22),
                          display: "flex",
                          alignItems: "center",
                          gap: 1.5,
                          p: 1,
                          mb: 0.5,
                          borderRadius: "14px",
                          cursor: "pointer",
                          border: "1.5px solid",
                          borderColor: on ? "primary.main" : "transparent",
                          bgcolor: on ? "rgba(26,79,176,.06)" : "transparent",
                          transition: "background .15s, border-color .15s",
                          "&:hover": { bgcolor: on ? "rgba(26,79,176,.09)" : "#f6f8fc" },
                        }}
                      >
                        <Box sx={{ position: "relative" }}>
                          <Avatar src={student.photo || undefined} sx={{ width: 40, height: 40, transition: "transform .2s", transform: on ? "scale(.92)" : "none" }}>
                            {student.firstName.charAt(0)}
                          </Avatar>
                          {on && (
                            <Box sx={{ position: "absolute", right: -3, bottom: -3, width: 20, height: 20, borderRadius: "50%", bgcolor: "primary.main", color: "white", display: "grid", placeItems: "center", border: "2px solid white", animation: `${pop} .22s ease both` }}>
                              <CheckCircle sx={{ fontSize: 14 }} />
                            </Box>
                          )}
                        </Box>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Stack direction="row" spacing={0.75} alignItems="center">
                            <Typography noWrap sx={{ fontWeight: 700, fontSize: 14 }}>
                              {student.firstName} {student.lastName}
                            </Typography>
                            {due > 0 && <Box sx={{ px: 0.75, height: 18, borderRadius: "9px", fontSize: 10.5, fontWeight: 800, lineHeight: "18px", bgcolor: "#fef3c7", color: "#b45309", whiteSpace: "nowrap" }}>{rs(due)} due</Box>}
                          </Stack>
                          <Typography noWrap variant="caption" color="text.secondary" component="div">
                            {[student.class?.name, student.section?.name].filter(Boolean).join(" ")} · {student.registrationNo} · {student.guardianName || student.fatherName || "-"}
                          </Typography>
                          <Typography noWrap variant="caption" component="div" sx={{ color: contact ? "text.secondary" : "error.main", fontWeight: contact ? 400 : 700, fontVariantNumeric: "tabular-nums" }}>
                            {contact || "No contact number"}
                          </Typography>
                        </Box>
                      </Box>
                    );
                  })
                )}
              </Box>
            </Paper>
          </Grid>

          {/* Right: write and send */}
          <Grid size={{ xs: 12, md: 7 }}>
            <Paper elevation={0} sx={{ ...card, ...enter(2), p: { xs: 2, md: 2.5 }, mb: 2.5 }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
                <Typography sx={{ fontWeight: 800, fontSize: 17 }}>Write a message</Typography>
                <Box key={messageType} sx={{ display: "flex", alignItems: "center", gap: 0.75, px: 1.25, height: 28, borderRadius: "14px", fontSize: 12.5, fontWeight: 800, bgcolor: messageType === "sms" ? "#e8f0ff" : "#dcfce7", color: messageType === "sms" ? "#1a4fb0" : "#15803d", animation: `${pop} .25s ease both` }}>
                  {messageType === "sms" ? <SmsIcon sx={{ fontSize: 16 }} /> : <WhatsAppIcon sx={{ fontSize: 16 }} />}
                  {messageType === "sms" ? "SMS" : "WhatsApp"}
                </Box>
              </Stack>

              {/* The channel's state */}
              <Box key={`panel-${messageType}`} sx={{ animation: `${fadeUp} .3s ease both`, mb: 2 }}>
                {messageType === "whatsapp" ? (
                  <Alert severity={settings?.whatsappEnabled ? "info" : "warning"} sx={{ borderRadius: "14px" }} action={!settings?.whatsappEnabled ? <Button onClick={() => setSettingsDialogOpen(true)}>Set up</Button> : undefined}>
                    {settings?.whatsappEnabled
                      ? `Sent through CallMeBot from ${settings?.whatsappNumber || "the school number"}. Parents must register with CallMeBot first.`
                      : "WhatsApp is not set up yet."}
                  </Alert>
                ) : (
                  <>
                    {!settings?.smsEnabled && (
                      <Alert severity="warning" sx={{ mb: 1.5, borderRadius: "14px" }} action={<Button onClick={enableSms} disabled={enablingSms}>Turn on SMS</Button>}>
                        SMS is turned off for this school.
                      </Alert>
                    )}
                    <SmsPhonePanel onUpdated={fetchMessageHistory} />
                  </>
                )}
              </Box>

              {/* To */}
              <Typography sx={{ ...label, mb: 0.75 }}>TO</Typography>
              {selectedStudents.length > 0 ? (
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, maxHeight: 108, overflow: "auto", mb: 1 }}>
                  {selectedStudents.slice(0, 12).map((student) => (
                    <Chip
                      key={student.id}
                      avatar={<Avatar src={student.photo || undefined}>{student.firstName.charAt(0)}</Avatar>}
                      label={`${student.firstName} ${student.lastName}`}
                      onDelete={() => handleRemoveSelected(student.id)}
                      sx={{ fontWeight: 600, bgcolor: "#f1f5fb", animation: `${pop} .22s ease both` }}
                    />
                  ))}
                  {selectedStudents.length > 12 && <Chip label={`+${selectedStudents.length - 12} more`} color="primary" sx={{ fontWeight: 700 }} />}
                </Box>
              ) : (
                !showNumbers && (
                  <Box sx={{ ...enter(0), display: "flex", alignItems: "center", gap: 1.5, p: 1.5, mb: 1, borderRadius: "14px", border: "1.5px dashed rgba(13,42,92,0.18)", bgcolor: "#fbfcfe" }}>
                    <GroupsIcon sx={{ color: "#94a3b8" }} />
                    <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
                      Pick students on the left{messageType === "sms" ? ", or send to any phone number." : "."}
                    </Typography>
                    {messageType === "sms" && (
                      <Button size="small" startIcon={<DialpadIcon />} onClick={() => setShowNumbers(true)} sx={{ borderRadius: "10px", fontWeight: 700, whiteSpace: "nowrap" }}>
                        Enter a number
                      </Button>
                    )}
                  </Box>
                )
              )}
              {/* Typed numbers (SMS), revealed on request */}
              {messageType === "sms" && (
                <>
                  <Collapse in={showNumbers} unmountOnExit>
                    <Box sx={{ mb: 1 }}>
                      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.5 }}>
                        <Typography variant="caption" color="text.secondary">
                          Mobile numbers · Enter after each
                        </Typography>
                        <IconButton
                          size="small"
                          onClick={() => {
                            setShowNumbers(false);
                            setNumbers([]);
                          }}
                        >
                          <CloseIcon fontSize="small" />
                        </IconButton>
                      </Stack>
                      <PhoneNumbersField value={numbers} onChange={setNumbers} autoFocus />
                    </Box>
                  </Collapse>
                  {!showNumbers && selectedStudents.length > 0 && (
                    <Button size="small" startIcon={<DialpadIcon />} onClick={() => setShowNumbers(true)} sx={{ mb: 1, borderRadius: "10px" }}>
                      Also send to a number
                    </Button>
                  )}
                </>
              )}

              {/* Templates */}
              <Typography sx={{ ...label, mt: 1.5, mb: 0.75 }}>TEMPLATES</Typography>
              <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap", mb: 2 }}>
                {MESSAGE_TEMPLATES.map((template) => {
                  const on = selectedTemplate === template.id;
                  return (
                    <Chip
                      key={template.id}
                      label={template.title}
                      onClick={() => applyTemplate(template.id)}
                      icon={on ? <SparkIcon sx={{ fontSize: 15 }} /> : undefined}
                      sx={{ fontWeight: 700, borderRadius: "10px", transition: "all .2s", bgcolor: on ? "primary.main" : "#f1f5fb", color: on ? "white" : "#334155", "& .MuiChip-icon": { color: "white" }, "&:hover": { bgcolor: on ? "primary.dark" : "#e6ecf6" } }}
                    />
                  );
                })}
              </Box>

              {/* Message and preview */}
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, lg: preview ? 7 : 12 }}>
                  <Box sx={{ borderRadius: "14px", border: "1.5px solid rgba(13,42,92,0.14)", bgcolor: "#fbfcfe", transition: "border-color .2s, box-shadow .2s", "&:focus-within": { borderColor: "primary.main", boxShadow: "0 0 0 4px rgba(26,79,176,.10)", bgcolor: "white" } }}>
                    <TextField
                      fullWidth
                      multiline
                      minRows={6}
                      maxRows={14}
                      variant="standard"
                      placeholder="Type your message... {studentName}, {guardianName}, {className}, {date} and fee details are filled in for each student"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      InputProps={{ disableUnderline: true, sx: { p: 1.5, fontSize: 15 } }}
                    />
                    <Stack direction="row" justifyContent="space-between" sx={{ px: 1.5, pb: 1, color: "text.secondary", fontSize: 12 }}>
                      <span>{messageType === "sms" ? (counter.unicode ? "Urdu or emoji: 70 characters per SMS" : "160 characters per SMS") : "WhatsApp"}</span>
                      <span style={{ fontVariantNumeric: "tabular-nums", fontWeight: 700 }}>
                        {counter.n} chars{messageType === "sms" ? ` · ${counter.parts} SMS each` : ""}
                      </span>
                    </Stack>
                  </Box>
                  <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.75 }}>
                    Fee details {"{totalDue}"}, {"{dueMonths}"}, {"{dueDate}"} and {"{monthlyFee}"} are only sent to students who owe something.
                  </Typography>
                </Grid>
                {preview && (
                  <Grid size={{ xs: 12, lg: 5 }}>
                    <Fade in>
                      <Box sx={{ p: 1.5, borderRadius: "18px", bgcolor: messageType === "sms" ? "#eef2f7" : "#e7f7ec", height: "100%" }}>
                        <Typography sx={{ ...label, fontSize: 11, mb: 1 }}>
                          PREVIEW{previewStudent ? ` · ${previewStudent.firstName}` : ""}
                        </Typography>
                        <Box sx={{ p: 1.25, borderRadius: "14px 14px 14px 4px", bgcolor: "white", boxShadow: "0 2px 8px rgba(13,42,92,.08)", fontSize: 13.5, lineHeight: 1.5, whiteSpace: "pre-wrap", wordBreak: "break-word", maxHeight: 220, overflow: "auto", animation: `${fadeUp} .3s ease both` }}>
                          {preview}
                        </Box>
                      </Box>
                    </Fade>
                  </Grid>
                )}
              </Grid>

              {/* Send */}
              <Stack direction="row" alignItems="center" justifyContent="flex-end" spacing={1.5} sx={{ mt: 2 }}>
                {recipientsCount > 0 && (
                  <Typography variant="body2" color="text.secondary" sx={{ animation: `${fadeUp} .25s ease both` }}>
                    {[selectedStudents.length ? `${selectedStudents.length} parent${selectedStudents.length === 1 ? "" : "s"}` : null, typed.length ? `${typed.length} number${typed.length === 1 ? "" : "s"}` : null].filter(Boolean).join(" + ")}
                  </Typography>
                )}
                <Button
                  variant="contained"
                  startIcon={sending ? <CircularProgress size={18} color="inherit" /> : <SendIcon />}
                  onClick={handleSendMessage}
                  disabled={sending || recipientsCount === 0 || !message.trim()}
                  color={messageType === "whatsapp" ? "success" : "primary"}
                  sx={{ height: 44, px: 3, borderRadius: "12px", fontWeight: 800, boxShadow: recipientsCount && message.trim() ? "0 10px 24px rgba(26,79,176,.28)" : "none", transition: "all .2s", "&:hover": { transform: "translateY(-1px)" } }}
                >
                  {sending ? "Sending..." : `Send ${messageType === "whatsapp" ? "WhatsApp" : "SMS"}${recipientsCount ? ` (${recipientsCount})` : ""}`}
                </Button>
              </Stack>
            </Paper>

            {/* Recent messages */}
            <Paper elevation={0} sx={{ ...card, ...enter(3), p: { xs: 2, md: 2.5 } }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <HistoryIcon sx={{ color: "text.secondary" }} />
                  <Typography sx={{ fontWeight: 800, fontSize: 17 }}>Recent messages</Typography>
                </Stack>
                <Tooltip title="Refresh">
                  <IconButton onClick={fetchMessageHistory} disabled={historyLoading} sx={{ transition: "transform .4s", "&:active": { transform: "rotate(180deg)" } }}>
                    <RefreshIcon />
                  </IconButton>
                </Tooltip>
              </Stack>
              {historyLoading && messageHistory.length === 0 ? (
                [0, 1, 2].map((i) => (
                  <Stack key={i} direction="row" spacing={1.5} alignItems="center" sx={{ py: 1.25 }}>
                    <Box sx={{ ...skeleton, width: 34, height: 34, borderRadius: "10px" }} />
                    <Box sx={{ flex: 1 }}>
                      <Box sx={{ ...skeleton, width: "40%", height: 12, mb: 0.75 }} />
                      <Box sx={{ ...skeleton, width: "65%", height: 10 }} />
                    </Box>
                  </Stack>
                ))
              ) : messageHistory.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
                  No messages sent yet.
                </Typography>
              ) : (
                <Box sx={{ maxHeight: 360, overflow: "auto", mx: -1, px: 1 }}>
                  {messageHistory.map((msg, i) => {
                    const ok = msg.status === "SENT" || msg.status === "DELIVERED";
                    const tone = ok ? { c: "#15803d", b: "#dcfce7" } : msg.status === "FAILED" ? { c: "#b91c1c", b: "#fee2e2" } : { c: "#1d4ed8", b: "#dbeafe" };
                    return (
                      <Stack key={msg.id} direction="row" spacing={1.5} alignItems="center" sx={{ ...enter(i, 20), py: 1.1, borderTop: i ? "1px solid" : 0, borderColor: "divider" }}>
                        <Box sx={{ width: 34, height: 34, flexShrink: 0, borderRadius: "10px", display: "grid", placeItems: "center", bgcolor: msg.type === "WHATSAPP" ? "#dcfce7" : "#e8f0ff", color: msg.type === "WHATSAPP" ? "#15803d" : "#1a4fb0" }}>
                          {msg.type === "WHATSAPP" ? <WhatsAppIcon sx={{ fontSize: 18 }} /> : <SmsIcon sx={{ fontSize: 18 }} />}
                        </Box>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography noWrap sx={{ fontWeight: 700, fontSize: 14 }}>
                            {msg.recipientName || msg.recipientPhone}
                            <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                              {msg.student ? `${msg.student.firstName} ${msg.student.lastName}` : ""}
                            </Typography>
                          </Typography>
                          <Typography noWrap variant="caption" color={msg.status === "FAILED" ? "error" : "text.secondary"} component="div">
                            {msg.status === "FAILED" && msg.errorMessage ? msg.errorMessage : msg.content}
                          </Typography>
                        </Box>
                        <Stack alignItems="flex-end" spacing={0.4}>
                          <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, px: 0.9, height: 20, borderRadius: "10px", fontSize: 11, fontWeight: 800, color: tone.c, bgcolor: tone.b }}>
                            {getStatusIcon(msg.status) && <Box sx={{ display: "flex", "& svg": { fontSize: 13 } }}>{getStatusIcon(msg.status)}</Box>}
                            {msg.status === "PENDING" ? "Waiting" : msg.status.charAt(0) + msg.status.slice(1).toLowerCase()}
                          </Box>
                          <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>
                            {new Date(msg.createdAt).toLocaleString("en-PK", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                          </Typography>
                        </Stack>
                      </Stack>
                    );
                  })}
                </Box>
              )}
            </Paper>
          </Grid>
        </Grid>
      </Box>

      {/* Settings Dialog */}
      <Dialog open={settingsDialogOpen} onClose={() => setSettingsDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Messaging Settings</DialogTitle>
        <DialogContent dividers>
          {/* WhatsApp Settings */}
          <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
            <WhatsAppIcon sx={{ mr: 1, verticalAlign: "middle", color: "success.main" }} />
            WhatsApp Settings
          </Typography>
          <Alert severity="info" sx={{ mb: 2 }}>
            Using CallMeBot free WhatsApp API. Each recipient needs to register their number first at{" "}
            <a href="https://www.callmebot.com/blog/free-api-whatsapp-messages/" target="_blank" rel="noopener">
              callmebot.com
            </a>
          </Alert>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                size="small"
                label="School WhatsApp Number"
                placeholder="+92 300 1234567"
                value={settingsForm.whatsappNumber}
                onChange={(e) => setSettingsForm({ ...settingsForm, whatsappNumber: e.target.value })}
                helperText="The number used to send messages"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                size="small"
                label="CallMeBot API Key"
                type="password"
                value={settingsForm.whatsappApiKey}
                onChange={(e) => setSettingsForm({ ...settingsForm, whatsappApiKey: e.target.value })}
                helperText={settings?.whatsappConfigured ? "API key is configured (enter new to change)" : "Get from CallMeBot"}
              />
            </Grid>
            <Grid size={12}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={settingsForm.whatsappEnabled}
                    onChange={(e) => setSettingsForm({ ...settingsForm, whatsappEnabled: e.target.checked })}
                  />
                }
                label="Enable WhatsApp Messaging"
              />
            </Grid>
          </Grid>

          <Divider sx={{ my: 2 }} />

          {/* SMS Settings */}
          <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
            <SmsIcon sx={{ mr: 1, verticalAlign: "middle", color: "primary.main" }} />
            SMS Settings
          </Typography>
          <Alert severity="info" sx={{ mb: 2 }}>
            SMS is sent by the school&apos;s own phone with the Campusly SMS app (link it on the SMS tab). It works over
            the internet, with no SMS provider account. The phone number below is only shown for reference.
          </Alert>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                size="small"
                label="SMS phone number (optional)"
                placeholder="03XX-XXXXXXX"
                value={settingsForm.smsNumber}
                onChange={(e) => setSettingsForm({ ...settingsForm, smsNumber: e.target.value })}
                helperText="The SIM number of the connected phone"
              />
            </Grid>
            <Grid size={12}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={settingsForm.smsEnabled}
                    onChange={(e) => setSettingsForm({ ...settingsForm, smsEnabled: e.target.checked })}
                  />
                }
                label="Enable SMS Messaging"
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSettingsDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSaveSettings}
            disabled={savingSettings}
            startIcon={savingSettings ? <CircularProgress size={16} /> : null}
          >
            {savingSettings ? "Saving..." : "Save Settings"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Parents without a contact number */}
      <Dialog open={!!noContact} onClose={() => setNoContact(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <ErrorIcon color="warning" />
          Parent contact info not available
        </DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" sx={{ mb: 1.5 }}>
            {noContact && noContact.sendable.length === 0
              ? noContact.missing.length === 1
                ? "This student has no parent or guardian phone number saved, so the message can't be sent."
                : "None of the selected students have a parent or guardian phone number saved, so the message can't be sent."
              : `${noContact?.missing.length} of the selected students have no parent or guardian phone number saved. They will be skipped.`}
          </Typography>
          <List dense disablePadding sx={{ maxHeight: 220, overflow: "auto" }}>
            {noContact?.missing.slice(0, 20).map((st) => (
              <ListItem
                key={st.id}
                disableGutters
                secondaryAction={
                  <Button size="small" onClick={() => router.push(`/students/${st.id}/edit#guardian`)}>
                    Add number
                  </Button>
                }
              >
                <ListItemText
                  primary={`${st.firstName} ${st.lastName ?? ""}`.trim()}
                  secondary={`${st.class?.name ?? ""}${st.section ? ` - ${st.section.name}` : ""} · ${st.registrationNo}`}
                />
              </ListItem>
            ))}
            {noContact && noContact.missing.length > 20 && (
              <Typography variant="caption" color="text.secondary">
                and {noContact.missing.length - 20} more
              </Typography>
            )}
          </List>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNoContact(null)}>{noContact?.sendable.length ? "Cancel" : "OK"}</Button>
          {!!noContact?.sendable.length && (
            <Button
              variant="contained"
              onClick={() => {
                const list = noContact.sendable;
                setNoContact(null);
                void sendTo(list);
              }}
            >
              Send to the other {noContact.sendable.length}
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </MainLayout>
  );
}
