"use client";

import { useState, useEffect, use } from "react";
import AppControlPanel from "@/components/app/AppControlPanel";
import { PhonelinkSetup as AppControlTabIcon } from "@mui/icons-material";
import { useSession } from "next-auth/react";
import {
  Box,
  Paper,
  Typography,
  Grid,
  Avatar,
  Chip,
  Button,
  Tabs,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  InputAdornment,
  Card,
  CardContent,
  Divider,
  Stack,
  CircularProgress,
  Alert,
  Menu,
  ListItemIcon,
  ListItemText,
  ButtonGroup,
} from "@mui/material";
import {
  Edit,
  Print,
  Download,
  ArrowBack,
  Receipt,
  Add,
  Delete,
  School,
  Phone,
  Person,
  Badge,
  CalendarMonth,
  AttachMoney,
  PhotoCamera,
  Save,
  Check,
  Close,
  Payment as PaymentIcon,
  Visibility,
  AccountBalanceWallet,
  FamilyRestroom,
  OpenInNew,
  Email as EmailIcon,
  PhoneAndroid,
  Archive as ArchiveIcon,
  Unarchive as UnarchiveIcon,
  DeleteForever as DeleteForeverIcon,
  TrendingUp as PromoteIcon,
  ExitToApp as LeaveIcon,
  WorkspacePremium as CertificateIcon,
  EventAvailable as AttendanceTabIcon,
  Assessment as ResultsTabIcon,
  Description as DocumentsIcon,
  MoreHoriz as MoreIcon,
  KeyboardArrowDown as ArrowDownIcon,
  ChevronRight as ChevronRightIcon,
  Cake as PiCakeIcon,
  Wc as PiGenderIcon,
  Public as PiNationIcon,
  MenuBook as PiReligionIcon,
  LocationOn as PiAddressIcon,
  LocationCity as PiCityIcon,
  WhatsApp as PiWhatsAppIcon,
  FamilyRestroom as PiRelationIcon,
  HowToReg as PiAdmissionTypeIcon,
  Event as PiEventIcon,
  ContentCopy as PiCopyIcon,
} from "@mui/icons-material";
import { LeaveDialog, PromoteDialog } from "@/components/students/StudentProgressDialogs";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import ImageUpload from "@/components/common/ImageUpload";
import MainLayout from "@/components/layout/MainLayout";
import ReceivePaymentDialog from "@/components/dialogs/ReceivePaymentDialog";
import ResultCardsTab from "@/components/students/ResultCardsTab";
import StudentAttendanceView from "@/components/students/StudentAttendanceView";
import RemainingBalancePrint from "@/components/students/RemainingBalancePrint";
import { isOutstanding, periodLabel, round2, voucherCharge } from "@/lib/fee-utils";
import StudentLifecycleDialog, { LifecycleMode } from "@/components/students/StudentLifecycleDialog";
import FeePlanDialog from "@/components/students/FeePlanDialog";
import { usePermissions } from "@/hooks/usePermissions";
import { Permission } from "@/lib/permissions";

interface FeeVoucher {
  id: string;
  voucherNo: string;
  month: number;
  year: number;
  isOpeningBalance: boolean;
  subtotal: number;
  previousBalance: number;
  lateFee: number;
  discount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  status: string;
  dueDate: string;
  payments: Payment[];
}

interface Payment {
  id: string;
  receiptNo: string;
  receiptGroup?: string | null;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
}

interface Attendance {
  id: string;
  date: string;
  status: string;
  remarks?: string;
}

interface ExamResult {
  id: string;
  exam: {
    id: string;
    name: string;
    examDate: string;
    totalMarks: number;
    passingMarks: number;
  };
  subject: {
    id: string;
    name: string;
    code: string;
  };
  marksObtained: number | null;
  totalMarks: number;
  isAbsent: boolean;
  grade?: string;
  remarks?: string;
}

interface Sibling {
  id: string;
  registrationNo: string;
  firstName: string;
  lastName: string;
  photo?: string | null;
  status: string;
  class?: { id: string; name: string } | null;
  section?: { id: string; name: string } | null;
}

interface ParentRecord {
  id: string;
  name: string;
  cnic?: string | null;
  phone: string;
  whatsapp?: string | null;
  email?: string | null;
  occupation?: string | null;
  address?: string | null;
  city?: string | null;
  students: Sibling[];
}

interface StudentDetail {
  id: string;
  registrationNo: string;
  rollNo?: string;
  firstName: string;
  lastName: string;
  fatherName: string;
  motherName?: string;
  dateOfBirth: string;
  gender: string;
  bloodGroup?: string;
  religion: string;
  nationality: string;
  cnic?: string;
  photo?: string;
  phone?: string;
  email?: string;
  address: string;
  city: string;
  province?: string;
  postalCode?: string;
  guardianName: string;
  guardianRelation: string;
  guardianCnic?: string;
  guardianPhone: string;
  guardianWhatsapp?: string;
  guardianPhone2?: string;
  guardianEmail?: string;
  guardianOccupation?: string;
  guardianAddress?: string;
  guardianMonthlyIncome?: string;
  class?: { id: string; name: string };
  section?: { id: string; name: string };
  academicYear?: { id: string; name: string; startDate?: string; endDate?: string };
  admissionType: string;
  admissionDate: string;
  previousSchool?: string;
  previousClass?: string;
  monthlyFee: number;
  feePlan?: string; // "MONTHLY" | "SESSION"
  sessionFee?: number;
  openingBalance: number;
  status: string;
  statusReason?: string;
  statusDate?: string;
  remarks?: string;
  parent?: ParentRecord | null;
  feeVouchers: FeeVoucher[];
  attendance: Attendance[];
  studentMarks: ExamResult[];
}

interface FeeItem {
  feeType: string;
  description: string;
  amount: number;
}

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel({ children, value, index, ...other }: TabPanelProps) {
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`student-tabpanel-${index}`}
      {...other}
    >
      {value === index && (
        <Box
          sx={{
            py: 3,
            animation: "tabIn .35s cubic-bezier(.2,.8,.2,1) both",
            "@keyframes tabIn": { from: { opacity: 0, transform: "translateY(10px)" }, to: { opacity: 1, transform: "none" } },
          }}
        >
          {children}
        </Box>
      )}
    </div>
  );
}

const monthNames = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/* ---------- Personal info tab building blocks ---------- */
function InfoSection({
  title,
  subtitle,
  icon,
  accent,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  accent: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Paper
      className="info-section"
      sx={{
        height: "100%",
        borderRadius: "18px !important",
        overflow: "hidden",
        border: "1px solid rgba(13,42,92,0.08)",
        boxShadow: "0 8px 30px rgba(13,42,92,0.06)",
        position: "relative",
        transition: "transform .2s ease, box-shadow .2s ease",
        "&:hover": { transform: "translateY(-2px)", boxShadow: "0 14px 36px rgba(13,42,92,0.1)" },
        "&::before": { content: '""', position: "absolute", left: 0, top: 0, right: 0, height: 4, background: accent },
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, px: 2.5, pt: 2.5, pb: 1.5 }}>
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: "12px",
            display: "grid",
            placeItems: "center",
            color: "white",
            background: accent,
            boxShadow: "0 6px 14px rgba(13,42,92,0.18)",
            flexShrink: 0,
          }}
        >
          {icon}
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography sx={{ fontWeight: 800, color: "#0d2a5c", fontSize: "1.02rem", lineHeight: 1.2 }}>{title}</Typography>
          {subtitle && (
            <Typography variant="caption" color="text.secondary">
              {subtitle}
            </Typography>
          )}
        </Box>
        {action}
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1.25, px: 2.5, pb: 2.5 }}>
        {children}
      </Box>
    </Paper>
  );
}

function InfoField({
  label,
  value,
  icon,
  full,
  onCopy,
}: {
  label: string;
  value?: React.ReactNode;
  icon: React.ReactNode;
  full?: boolean;
  onCopy?: () => void;
}) {
  const empty = value === undefined || value === null || value === "";
  return (
    <Box
      sx={{
        gridColumn: full ? { sm: "1 / -1" } : undefined,
        display: "flex",
        alignItems: "center",
        gap: 1.25,
        p: 1.25,
        borderRadius: "12px",
        bgcolor: "#f6f8fc",
        border: "1px solid transparent",
        transition: "all .18s ease",
        "&:hover": { bgcolor: "white", borderColor: "rgba(26,74,156,0.18)" },
        "&:hover .copy-btn": { opacity: 1 },
        minWidth: 0,
      }}
    >
      <Box sx={{ color: "#1a4a9c", display: "grid", placeItems: "center", width: 32, height: 32, borderRadius: "10px", bgcolor: "rgba(26,74,156,0.08)", flexShrink: 0, "& svg": { fontSize: 18 } }}>
        {icon}
      </Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography sx={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.8px", textTransform: "uppercase", color: "text.secondary" }}>
          {label}
        </Typography>
        <Typography sx={{ fontWeight: 600, color: empty ? "text.disabled" : "#1b2433", wordBreak: "break-word", fontSize: "0.95rem" }}>
          {empty ? "Not provided" : value}
        </Typography>
      </Box>
      {onCopy && !empty && (
        <Tooltip title="Copy">
          <IconButton className="copy-btn" size="small" onClick={onCopy} sx={{ opacity: 0.4, transition: "opacity .15s" }}>
            <PiCopyIcon sx={{ fontSize: 16 }} />
          </IconButton>
        </Tooltip>
      )}
    </Box>
  );
}

export default function StudentProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: session } = useSession();
  const router = useRouter();

  const [student, setStudent] = useState<StudentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [tabValue, setTabValue] = useState(0);

  const [editingPhoto, setEditingPhoto] = useState(false);
  const [editingFee, setEditingFee] = useState(false);
  const [editingEmail, setEditingEmail] = useState(false);
  const [tempPhoto, setTempPhoto] = useState<string | null>(null);
  const [tempFee, setTempFee] = useState<string>("");
  const [tempEmail, setTempEmail] = useState<string>("");
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [savingFee, setSavingFee] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);

  const [voucherDialogOpen, setVoucherDialogOpen] = useState(false);
  const [voucherMonth, setVoucherMonth] = useState(new Date().getMonth() + 1);
  const [voucherYear, setVoucherYear] = useState(new Date().getFullYear());
  const [feeItems, setFeeItems] = useState<FeeItem[]>([
    { feeType: "MONTHLY_FEE", description: "Monthly Tuition Fee", amount: 0 },
  ]);
  const [generatingVoucher, setGeneratingVoucher] = useState(false);

  // Edit voucher state
  const [editVoucherDialogOpen, setEditVoucherDialogOpen] = useState(false);
  const [selectedVoucher, setSelectedVoucher] = useState<FeeVoucher | null>(
    null
  );
  const [editVoucherItems, setEditVoucherItems] = useState<FeeItem[]>([]);
  const [editVoucherDiscount, setEditVoucherDiscount] = useState<string>("0");
  const [editVoucherLateFee, setEditVoucherLateFee] = useState<string>("0");
  const [savingVoucher, setSavingVoucher] = useState(false);
  const [loadingVoucherItems, setLoadingVoucherItems] = useState(false);

  // Receive payment state
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  // Archive / restore / permanent delete
  const [lifecycleMode, setLifecycleMode] = useState<LifecycleMode | null>(null);
  const [progressDialog, setProgressDialog] = useState<"promote" | "leave" | null>(null);
  const [feePlanOpen, setFeePlanOpen] = useState(false);
  const [creatingSessionVoucher, setCreatingSessionVoucher] = useState(false);
  const { can } = usePermissions();
  const [paymentVoucher, setPaymentVoucher] = useState<FeeVoucher | null>(null);

  // Print remaining balance state
  const [showPrintView, setShowPrintView] = useState(false);

  // Opening balance dialog state
  const [openingBalanceDialogOpen, setOpeningBalanceDialogOpen] = useState(false);
  const [newOpeningBalance, setNewOpeningBalance] = useState<string>("0");
  const [savingOpeningBalance, setSavingOpeningBalance] = useState(false);
  const [editingOb, setEditingOb] = useState(false);
  // Top bar menus
  const [docsMenu, setDocsMenu] = useState<HTMLElement | null>(null);
  const [moreMenu, setMoreMenu] = useState<HTMLElement | null>(null);
  const [voucherFilter, setVoucherFilter] = useState<"ALL" | "OPEN" | "PAID" | "OTHER">("ALL");

  // Mobile access state
  const [mobileIdentityExists, setMobileIdentityExists] = useState<boolean | null>(null);
  const [provisioningAccess, setProvisioningAccess] = useState(false);

  useEffect(() => {
    fetchStudent();
    fetchMobileIdentity();
  }, [id]);

  useEffect(() => {
    if (student) {
      setTempPhoto(student.photo || null);
      setTempFee(student.monthlyFee?.toString() || "0");
      setTempEmail(student.email || "");
      setFeeItems([
        {
          feeType: "MONTHLY_FEE",
          description: "Monthly Tuition Fee",
          amount: student.monthlyFee || 0,
        },
      ]);
    }
  }, [student]);

  const fetchStudent = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/students/${id}`);
      if (!res.ok) throw new Error("Failed to fetch student");
      const data = await res.json();
      setStudent(data);
    } catch (error) {
      toast.error("Failed to load student details");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMobileIdentity = async () => {
    try {
      const res = await fetch(`/api/students/${id}/mobile-access`);
      if (res.ok) {
        const data = await res.json();
        setMobileIdentityExists(data.exists);
      }
    } catch {
      setMobileIdentityExists(false);
    }
  };

  const handleProvisionMobileAccess = async () => {
    setProvisioningAccess(true);
    try {
      const res = await fetch(`/api/students/${id}/mobile-access`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.message);
        setMobileIdentityExists(true);
      } else {
        toast.error(data.error || "Failed to provision mobile access");
      }
    } catch {
      toast.error("Failed to provision mobile access");
    } finally {
      setProvisioningAccess(false);
    }
  };

  const handlePhotoChange = async (photoPath: string | null) => {
    setTempPhoto(photoPath);
  };

  const savePhoto = async () => {
    if (!student) return;
    setSavingPhoto(true);
    try {
      const res = await fetch(`/api/students/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photo: tempPhoto }),
      });
      if (!res.ok) throw new Error("Failed to update photo");
      setStudent({ ...student, photo: tempPhoto || undefined });
      setEditingPhoto(false);
      toast.success("Photo updated successfully");
    } catch (error) {
      toast.error("Failed to update photo");
    } finally {
      setSavingPhoto(false);
    }
  };

  const saveEmail = async () => {
    if (!student) return;
    setSavingEmail(true);
    try {
      const res = await fetch(`/api/students/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: tempEmail }),
      });
      if (!res.ok) throw new Error("Failed to update email");
      setStudent({ ...student, email: tempEmail });
      setEditingEmail(false);
      toast.success("Email updated successfully");
    } catch (error) {
      toast.error("Failed to update email");
    } finally {
      setSavingEmail(false);
    }
  };

  const saveMonthlyFee = async () => {
    if (!student) return;
    const newFee = parseFloat(tempFee) || 0;
    setSavingFee(true);
    try {
      const res = await fetch(`/api/students/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ monthlyFee: newFee }),
      });
      if (!res.ok) throw new Error("Failed to update monthly fee");
      setStudent({ ...student, monthlyFee: newFee });
      setEditingFee(false);
      setFeeItems((items) =>
        items.map((item) =>
          item.feeType === "MONTHLY_FEE" ? { ...item, amount: newFee } : item
        )
      );
      toast.success("Monthly fee updated successfully");
    } catch (error) {
      toast.error("Failed to update monthly fee");
    } finally {
      setSavingFee(false);
    }
  };

  const handleOpenVoucherDialog = () => {
    // Initialize feeItems with student's monthly fee
    if (student) {
      setFeeItems([
        {
          feeType: "MONTHLY_FEE",
          description: "Monthly Tuition Fee",
          amount: student.monthlyFee || 0,
        },
      ]);
    } else {
      setFeeItems([
        {
          feeType: "MONTHLY_FEE",
          description: "Monthly Tuition Fee",
          amount: 0,
        },
      ]);
    }
    setVoucherDialogOpen(true);
  };

  const addFeeItem = () => {
    setFeeItems([
      ...feeItems,
      { feeType: "OTHER", description: "", amount: 0 },
    ]);
  };

  const removeFeeItem = (index: number) => {
    if (feeItems.length === 1) {
      toast.error("At least one fee item is required");
      return;
    }
    setFeeItems(feeItems.filter((_, i) => i !== index));
  };

  const updateFeeItem = (
    index: number,
    field: keyof FeeItem,
    value: string | number
  ) => {
    setFeeItems((items) =>
      items.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  };

  const getTotalVoucherAmount = () => {
    return feeItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  };

  const handleGenerateVoucher = async () => {
    if (!student) return;

    // Filter out items with zero or negative amounts
    const validFeeItems = feeItems.filter((item) => (item.amount || 0) > 0);

    // Validate that there's at least one valid item
    if (validFeeItems.length === 0) {
      toast.error(
        "Please add at least one fee item with amount greater than 0"
      );
      return;
    }

    // Validate total amount
    const totalAmount = validFeeItems.reduce(
      (sum, item) => sum + (item.amount || 0),
      0
    );
    if (totalAmount <= 0) {
      toast.error(
        "Please add at least one fee item with amount greater than 0"
      );
      return;
    }

    setGeneratingVoucher(true);
    try {
      const res = await fetch("/api/fee-vouchers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: student.id,
          month: voucherMonth,
          year: voucherYear,
          feeItems: validFeeItems, // Send only valid fee items
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate voucher");
      toast.success(data.message || "Voucher generated successfully");
      setVoucherDialogOpen(false);
      // Reset feeItems for next time
      setFeeItems([
        {
          feeType: "MONTHLY_FEE",
          description: "Monthly Tuition Fee",
          amount: student.monthlyFee || 0,
        },
      ]);
      fetchStudent();
    } catch (error: any) {
      toast.error(error.message || "Failed to generate voucher");
    } finally {
      setGeneratingVoucher(false);
    }
  };

  // Edit voucher functions
  const canEditVoucher = (status: string) => {
    return status === "UNPAID" || status === "PARTIAL" || status === "OVERDUE";
  };

  const handleOpenEditVoucher = (voucher: FeeVoucher) => {
    setSelectedVoucher(voucher);
    setEditVoucherDiscount(voucher.discount.toString());
    setEditVoucherLateFee(voucher.lateFee.toString());
    // Start with the subtotal, then load the voucher's real fee items
    setEditVoucherItems([
      {
        feeType: "MONTHLY_FEE",
        description: "Monthly Fee",
        amount: voucher.subtotal,
      },
    ]);
    setEditVoucherDialogOpen(true);
    setLoadingVoucherItems(true);
    fetch(`/api/fee-vouchers/${voucher.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const items = (data?.feeItems || []) as FeeItem[];
        if (items.length) {
          setEditVoucherItems(items.map((i) => ({ feeType: i.feeType, description: i.description, amount: i.amount })));
        }
      })
      .catch(() => undefined)
      .finally(() => setLoadingVoucherItems(false));
  };

  const addEditVoucherItem = () => {
    setEditVoucherItems([
      ...editVoucherItems,
      { feeType: "OTHER", description: "", amount: 0 },
    ]);
  };

  const removeEditVoucherItem = (index: number) => {
    if (editVoucherItems.length === 1) return;
    setEditVoucherItems(editVoucherItems.filter((_, i) => i !== index));
  };

  const updateEditVoucherItem = (
    index: number,
    field: keyof FeeItem,
    value: string | number
  ) => {
    setEditVoucherItems((items) =>
      items.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  };

  const getEditVoucherTotal = () => {
    const subtotal = editVoucherItems.reduce(
      (sum, item) => sum + (item.amount || 0),
      0
    );
    const discount = parseFloat(editVoucherDiscount) || 0;
    const lateFee = parseFloat(editVoucherLateFee) || 0;
    const previousBalance = selectedVoucher?.previousBalance || 0;
    return subtotal + previousBalance + lateFee - discount;
  };

  const handleSaveVoucher = async () => {
    if (!selectedVoucher) return;
    setSavingVoucher(true);
    try {
      const res = await fetch(`/api/fee-vouchers/${selectedVoucher.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          feeItems: editVoucherItems,
          discount: parseFloat(editVoucherDiscount) || 0,
          lateFee: parseFloat(editVoucherLateFee) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update voucher");
      toast.success("Voucher updated successfully");
      setEditVoucherDialogOpen(false);
      fetchStudent();
    } catch (error: any) {
      toast.error(error.message || "Failed to update voucher");
    } finally {
      setSavingVoucher(false);
    }
  };

  // Payment handling functions
  const handleReceivePayment = (voucher: FeeVoucher) => {
    setPaymentVoucher(voucher);
    setShowPaymentDialog(true);
  };

  const handlePaymentSuccess = () => {
    setShowPaymentDialog(false);
    setPaymentVoucher(null);
    fetchStudent();
  };

  const handlePrintRemainingBalance = () => {
    setShowPrintView(true);
    setTimeout(() => {
      window.print();
      // The slip is copied as a picture before printing; keep it mounted
      // until the print dialog has closed
      const done = () => {
        setShowPrintView(false);
        window.removeEventListener("afterprint", done);
      };
      window.addEventListener("afterprint", done);
      setTimeout(done, 60000);
    }, 100);
  };

  const getVoucherPeriod = (v: FeeVoucher): string => {
    // Opening balance, session fee ("Session fee 2026-27") or month
    return periodLabel(v);
  };

  const openOpeningBalanceDialog = () => {
    const existingOb = student?.feeVouchers?.find((v) => v.isOpeningBalance && v.status !== "CANCELLED");
    setNewOpeningBalance(existingOb ? String(existingOb.totalAmount) : "0");
    setOpeningBalanceDialogOpen(true);
  };

  const handleSaveOpeningBalance = async () => {
    if (!student) return;
    const amount = parseFloat(newOpeningBalance) || 0;
    if (amount < 0) { toast.error("Opening balance cannot be negative"); return; }
    setSavingOpeningBalance(true);
    try {
      const res = await fetch("/api/fee-vouchers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: student.id,
          isOpeningBalance: true,
          month: 0,
          year: 0,
          feeItems: [{ feeType: "OTHER", description: "Opening Balance (Previous Dues)", amount }],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to set opening balance");
      toast.success(data.message || "Opening balance saved");
      setOpeningBalanceDialogOpen(false);
      setEditingOb(false);
      fetchStudent();
    } catch (e: any) {
      toast.error(e.message || "Failed to set opening balance");
    } finally {
      setSavingOpeningBalance(false);
    }
  };

  // Build ledger: charges (vouchers) and payments in date order with a running
  // balance. One row per receipt, so a payment that cleared several months
  // shows once with the months it covered. Cancelled/waived vouchers are left out.
  type LedgerEntry = {
    date: Date;
    type: "VOUCHER" | "PAYMENT";
    reference: string;
    link: string;
    description: string;
    debit: number;
    credit: number;
    balance: number;
  };
  const buildLedgerData = (): LedgerEntry[] => {
    if (!student) return [];
    const counted = (student.feeVouchers || []).filter(
      (v) => v.status !== "CANCELLED" && v.status !== "WAIVED"
    );

    const charges = counted.map((v) => ({
      date: new Date(v.isOpeningBalance ? 0 : v.dueDate),
      sortKey: v.isOpeningBalance ? 0 : 1,
      type: "VOUCHER" as const,
      reference: v.voucherNo,
      link: `/fees/vouchers/${v.id}`,
      description: v.isOpeningBalance
        ? "Opening Balance (Previous Dues)"
        : `Fee Voucher - ${getVoucherPeriod(v)}${v.discount > 0 ? " (after discount)" : ""}${v.lateFee > 0 ? " + late fee" : ""}`,
      amount: voucherCharge(v),
    }));

    const receipts = new Map<string, { date: Date; amount: number; method: string; periods: string[] }>();
    for (const v of student.feeVouchers || []) {
      for (const pay of v.payments || []) {
        const key = pay.receiptGroup || pay.receiptNo;
        const r = receipts.get(key) ?? { date: new Date(pay.paymentDate), amount: 0, method: pay.paymentMethod, periods: [] };
        r.amount = round2(r.amount + pay.amount);
        r.periods.push(getVoucherPeriod(v));
        receipts.set(key, r);
      }
    }
    const payments = [...receipts.entries()].map(([receiptNo, r]) => ({
      date: r.date,
      sortKey: 2,
      type: "PAYMENT" as const,
      reference: receiptNo,
      link: `/fees/receipts/${encodeURIComponent(receiptNo)}`,
      description: `Payment (${r.method.replace(/_/g, " ").toLowerCase()}) for ${r.periods.join(", ")}`,
      amount: r.amount,
    }));

    let running = 0;
    return [...charges, ...payments]
      .sort((a, b) => a.date.getTime() - b.date.getTime() || a.sortKey - b.sortKey)
      .map((tx) => {
        running = round2(running + (tx.type === "VOUCHER" ? tx.amount : -tx.amount));
        return {
          date: tx.date,
          type: tx.type,
          reference: tx.reference,
          link: tx.link,
          description: tx.description,
          debit: tx.type === "VOUCHER" ? tx.amount : 0,
          credit: tx.type === "PAYMENT" ? tx.amount : 0,
          balance: running,
        };
      });
  };

  const ledgerData = buildLedgerData();

  // Totals (cancelled/waived vouchers don't count)
  const totalInvoiced = round2(
    (student?.feeVouchers || [])
      .filter((v) => v.status !== "CANCELLED" && v.status !== "WAIVED")
      .reduce((sum, v) => sum + voucherCharge(v), 0)
  );
  const totalPaid = round2(
    (student?.feeVouchers || []).reduce(
      (sum, v) => sum + (v.payments?.reduce((pSum, p) => pSum + p.amount, 0) || 0),
      0
    )
  );
  // What is still owed: balances on unpaid / partial / overdue vouchers
  const totalBalance = round2(
    (student?.feeVouchers || []).filter((v) => isOutstanding(v.status)).reduce((sum, v) => sum + v.balanceDue, 0)
  );

  const getStatusColor = (status: string) => {
    switch (status) {
      case "ACTIVE":
        return "success";
      case "INACTIVE":
        return "default";
      case "SUSPENDED":
        return "warning";
      case "EXPELLED":
        return "error";
      case "GRADUATED":
        return "info";
      case "TRANSFERRED":
        return "secondary";
      default:
        return "default";
    }
  };

  const getVoucherStatusColor = (status: string) => {
    switch (status) {
      case "PAID":
        return "success";
      case "PARTIAL":
        return "warning";
      case "UNPAID":
        return "error";
      case "OVERDUE":
        return "error";
      case "CANCELLED":
        return "default";
      default:
        return "default";
    }
  };

  const getAttendanceColor = (status: string) => {
    switch (status) {
      case "PRESENT":
        return "success";
      case "ABSENT":
        return "error";
      case "LATE":
        return "warning";
      case "LEAVE":
        return "info";
      case "HALF_DAY":
        return "warning";
      default:
        return "default";
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-PK", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-PK", {
      style: "currency",
      currency: "PKR",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  // Check if student is a defaulter (has unpaid fees older than 2 months)
  const isDefaulter = (): boolean => {
    if (!student?.feeVouchers || student.feeVouchers.length === 0) {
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

  if (loading) {
    return (
      <MainLayout>
        <Box
          display="flex"
          justifyContent="center"
          alignItems="center"
          minHeight="60vh"
        >
          <CircularProgress />
        </Box>
      </MainLayout>
    );
  }

  if (!student) {
    return (
      <MainLayout>
        <Box textAlign="center" py={5}>
          <Typography variant="h6" color="text.secondary">
            Student not found
          </Typography>
          <Button
            startIcon={<ArrowBack />}
            onClick={() => router.push("/students")}
            sx={{ mt: 2 }}
          >
            Back to Students
          </Button>
        </Box>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <Box
        sx={{
          p: { xs: 2, md: 3 },
          // Modern look for every card, table and tab section on the profile
          "& .MuiPaper-root.MuiPaper-elevation:not(.profile-hero):not(.profile-tabs)": {
            borderRadius: "18px",
            boxShadow: "0 8px 30px rgba(13,42,92,0.06)",
            border: "1px solid rgba(13,42,92,0.06)",
          },
          "& .MuiCard-root": {
            borderRadius: "18px !important",
            transition: "transform .25s ease, box-shadow .25s ease",
            "&:hover": { transform: "translateY(-3px)", boxShadow: "0 14px 34px rgba(13,42,92,0.12) !important" },
          },
          "& .MuiTableHead-root .MuiTableCell-root": {
            bgcolor: "#f3f6fb",
            color: "text.secondary",
            fontSize: 12,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: 0.5,
            borderBottom: "1px solid rgba(13,42,92,0.08)",
          },
          "& .MuiTableBody-root .MuiTableRow-root": {
            transition: "background-color .15s ease",
            "&:hover": { bgcolor: "#f7f9fd" },
          },
          "& .MuiButton-root": { borderRadius: "10px" },
          "& .MuiChip-root": { fontWeight: 600 },
          "& [role=tabpanel] .MuiTypography-h6": { fontWeight: 800, color: "#0d2a5c" },
        }}
      >
        {/* Top bar: breadcrumb on the left, grouped actions on the right */}
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 1.5,
            flexWrap: "wrap",
            mb: 2,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, color: "text.secondary", minWidth: 0, flex: "1 1 240px" }}>
            <IconButton
              size="small"
              onClick={() => router.push("/students")}
              sx={{ bgcolor: "white", border: "1px solid rgba(13,42,92,0.12)", mr: 0.75, "&:hover": { bgcolor: "#f3f6fb" } }}
            >
              <ArrowBack fontSize="small" />
            </IconButton>
            <Typography
              variant="body2"
              onClick={() => router.push("/students")}
              sx={{ cursor: "pointer", fontWeight: 600, "&:hover": { color: "#1a4a9c" } }}
            >
              Students
            </Typography>
            <ChevronRightIcon fontSize="small" />
            <Typography variant="body2" fontWeight={700} color="text.primary" noWrap sx={{ minWidth: 0 }} title={`${student.firstName} ${student.lastName}`}>
              {student.firstName} {student.lastName}
            </Typography>
          </Box>

          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
            {can(Permission.PROMOTE_STUDENT) && student.status === "ACTIVE" && (
              <Button
                variant="outlined"
                color="success"
                startIcon={<PromoteIcon />}
                onClick={() => setProgressDialog("promote")}
                sx={{ bgcolor: "white" }}
              >
                Promote
              </Button>
            )}
            <Button
              variant="outlined"
              startIcon={<DocumentsIcon />}
              endIcon={<ArrowDownIcon />}
              onClick={(e) => setDocsMenu(e.currentTarget)}
              sx={{ bgcolor: "white" }}
            >
              Documents
            </Button>
            <ButtonGroup variant="contained" sx={{ boxShadow: "0 8px 20px rgba(26,74,156,0.28)", borderRadius: "10px", overflow: "hidden" }}>
              <Button
                startIcon={<Edit />}
                onClick={() => router.push(`/students/${id}/edit`)}
                sx={{ background: "linear-gradient(120deg, var(--hero-from), var(--hero-mid))", borderRadius: "10px 0 0 10px !important" }}
              >
                Edit Student
              </Button>
              <Button
                size="small"
                aria-label="More actions"
                onClick={(e) => setMoreMenu(e.currentTarget)}
                sx={{ background: "var(--hero-mid)", px: 1, borderRadius: "0 10px 10px 0 !important" }}
              >
                <MoreIcon />
              </Button>
            </ButtonGroup>
          </Box>

          {/* Documents */}
          <Menu
            anchorEl={docsMenu}
            open={!!docsMenu}
            onClose={() => setDocsMenu(null)}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            transformOrigin={{ vertical: "top", horizontal: "right" }}
            slotProps={{ paper: { sx: { mt: 1, borderRadius: 3, minWidth: 250, boxShadow: "0 16px 40px rgba(13,42,92,0.18)" } } }}
          >
            {[
              { label: "Print profile", icon: <Print fontSize="small" />, act: () => window.print() },
              { label: "Admission form", icon: <Print fontSize="small" />, act: () => router.push(`/students/${id}/admission-form`) },
              { label: "Character certificate", icon: <CertificateIcon fontSize="small" />, act: () => router.push(`/students/certificates/character?students=${id}`) },
              { label: "Birth certificate", icon: <CertificateIcon fontSize="small" />, act: () => router.push(`/students/certificates/birth?students=${id}`) },
              { label: "All certificates", icon: <CertificateIcon fontSize="small" />, act: () => router.push(`/students/certificates?students=${id}`) },
            ].map((m) => (
              <MenuItem
                key={m.label}
                onClick={() => {
                  setDocsMenu(null);
                  m.act();
                }}
              >
                <ListItemIcon sx={{ color: "#1a4a9c" }}>{m.icon}</ListItemIcon>
                <ListItemText primary={m.label} />
              </MenuItem>
            ))}
          </Menu>

          {/* More actions */}
          <Menu
            anchorEl={moreMenu}
            open={!!moreMenu}
            onClose={() => setMoreMenu(null)}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            transformOrigin={{ vertical: "top", horizontal: "right" }}
            slotProps={{ paper: { sx: { mt: 1, borderRadius: 3, minWidth: 250, boxShadow: "0 16px 40px rgba(13,42,92,0.18)" } } }}
          >
            {student.email && (
              <MenuItem
                disabled={provisioningAccess || mobileIdentityExists === null}
                onClick={() => {
                  setMoreMenu(null);
                  handleProvisionMobileAccess();
                }}
              >
                <ListItemIcon>{provisioningAccess ? <CircularProgress size={18} /> : <PhoneAndroid fontSize="small" />}</ListItemIcon>
                <ListItemText primary={mobileIdentityExists ? "Update mobile access" : "Enable mobile access"} />
              </MenuItem>
            )}
            {can(Permission.PROMOTE_STUDENT) && student.status === "ACTIVE" && (
              <MenuItem
                onClick={() => {
                  setMoreMenu(null);
                  setProgressDialog("promote");
                }}
              >
                <ListItemIcon sx={{ color: "success.main" }}>
                  <PromoteIcon fontSize="small" />
                </ListItemIcon>
                <ListItemText primary="Promote / graduate" />
              </MenuItem>
            )}
            {can(Permission.UPDATE_STUDENT) && student.status === "ACTIVE" && (
              <MenuItem
                onClick={() => {
                  setMoreMenu(null);
                  setProgressDialog("leave");
                }}
              >
                <ListItemIcon sx={{ color: "error.main" }}>
                  <LeaveIcon fontSize="small" />
                </ListItemIcon>
                <ListItemText primary="Leaving school" />
              </MenuItem>
            )}
            {can(Permission.UPDATE_STUDENT) && <Divider />}
            {can(Permission.UPDATE_STUDENT) &&
              (student.status === "INACTIVE" ? (
                <MenuItem
                  onClick={() => {
                    setMoreMenu(null);
                    setLifecycleMode("restore");
                  }}
                >
                  <ListItemIcon sx={{ color: "success.main" }}>
                    <UnarchiveIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText primary="Restore" />
                </MenuItem>
              ) : (
                <MenuItem
                  onClick={() => {
                    setMoreMenu(null);
                    setLifecycleMode("archive");
                  }}
                >
                  <ListItemIcon sx={{ color: "warning.main" }}>
                    <ArchiveIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText primary="Archive (keep records)" />
                </MenuItem>
              ))}
            {can(Permission.DELETE_STUDENT) && (
              <MenuItem
                onClick={() => {
                  setMoreMenu(null);
                  setLifecycleMode("delete");
                }}
                sx={{ color: "error.main" }}
              >
                <ListItemIcon sx={{ color: "error.main" }}>
                  <DeleteForeverIcon fontSize="small" />
                </ListItemIcon>
                <ListItemText primary="Delete permanently" />
              </MenuItem>
            )}
          </Menu>
        </Box>

        {student.status === "INACTIVE" && (
          <Alert
            severity="warning"
            sx={{ mb: 3 }}
            action={
              can(Permission.UPDATE_STUDENT) && (
                <Button color="inherit" size="small" onClick={() => setLifecycleMode("restore")}>
                  Restore
                </Button>
              )
            }
          >
            This student is archived
            {student.statusDate ? ` since ${new Date(student.statusDate).toLocaleDateString("en-PK")}` : ""}
            {student.statusReason ? ` (${student.statusReason})` : ""}. No new monthly fees are generated and mobile
            app login is blocked. Existing dues can still be received.
          </Alert>
        )}

        <PromoteDialog
          open={progressDialog === "promote"}
          student={student}
          onClose={() => setProgressDialog(null)}
          onDone={() => {
            setProgressDialog(null);
            fetchStudent();
          }}
        />
        <LeaveDialog
          open={progressDialog === "leave"}
          student={{ ...student, outstanding: totalBalance }}
          onClose={() => setProgressDialog(null)}
          onDone={() => {
            setProgressDialog(null);
            fetchStudent();
          }}
        />

        <StudentLifecycleDialog
          open={!!lifecycleMode}
          mode={lifecycleMode ?? "archive"}
          student={student}
          onClose={() => setLifecycleMode(null)}
          onModeChange={setLifecycleMode}
          onDone={(mode) => {
            setLifecycleMode(null);
            if (mode === "delete") router.push("/students");
            else fetchStudent();
          }}
        />

        {/* Profile Header Card */}
        <Paper
          className="profile-hero"
          elevation={0}
          sx={{
            p: { xs: 2, md: 2.5 },
            mb: 3,
            borderRadius: "22px",
            color: "white",
            position: "relative",
            overflow: "hidden",
            background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)",
            boxShadow: "0 18px 40px rgba(13,42,92,0.25)",
            animation: "heroIn .5s cubic-bezier(.2,.8,.2,1) both",
            "@keyframes heroIn": { from: { opacity: 0, transform: "translateY(12px)" }, to: { opacity: 1, transform: "none" } },
            "&::before": {
              content: '""',
              position: "absolute",
              right: -80,
              top: -80,
              width: 300,
              height: 300,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(255,255,255,0.16), transparent 70%)",
            },
            "&::after": {
              content: '""',
              position: "absolute",
              left: -60,
              bottom: -100,
              width: 260,
              height: 260,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(79,140,255,0.25), transparent 70%)",
            },
            "& > *": { position: "relative", zIndex: 1 },
            "& .MuiAvatar-root": { boxShadow: "0 10px 30px rgba(0,0,0,0.25)" },
          }}
        >
          <Grid container spacing={2.5} alignItems="center" sx={{ minWidth: 0 }}>
            <Grid size={{ xs: 12, md: "auto" }}>
              <Box sx={{ textAlign: "center" }}>
                {editingPhoto ? (
                  <Box>
                    <ImageUpload
                      value={tempPhoto}
                      onChange={handlePhotoChange}
                      type="student"
                      size={110}
                      name={`${student.firstName} ${student.lastName}`}
                    />
                    <Box
                      sx={{
                        mt: 2,
                        display: "flex",
                        justifyContent: "center",
                        gap: 1,
                      }}
                    >
                      <Button
                        size="small"
                        variant="contained"
                        color="success"
                        startIcon={
                          savingPhoto ? (
                            <CircularProgress size={16} />
                          ) : (
                            <Save />
                          )
                        }
                        onClick={savePhoto}
                        disabled={savingPhoto}
                        sx={{
                          bgcolor: "rgba(255,255,255,0.9)",
                          color: "success.main",
                        }}
                      >
                        Save
                      </Button>
                      <Button
                        size="small"
                        variant="contained"
                        color="error"
                        startIcon={<Close />}
                        onClick={() => {
                          setEditingPhoto(false);
                          setTempPhoto(student.photo || null);
                        }}
                        sx={{
                          bgcolor: "rgba(255,255,255,0.9)",
                          color: "error.main",
                        }}
                      >
                        Cancel
                      </Button>
                    </Box>
                  </Box>
                ) : (
                  <Box sx={{ position: "relative", display: "inline-block" }}>
                    <Avatar
                      src={student.photo ? student.photo : undefined}
                      sx={{
                        width: 112,
                        height: 112,
                        fontSize: "2.4rem",
                        bgcolor: "rgba(255,255,255,0.2)",
                        border: "4px solid rgba(255,255,255,0.5)",
                      }}
                    >
                      {student.firstName[0]}
                      {student.lastName[0]}
                    </Avatar>
                    <Tooltip title="Change Photo">
                      <IconButton
                        onClick={() => setEditingPhoto(true)}
                        sx={{
                          position: "absolute",
                          bottom: 0,
                          right: 0,
                          bgcolor: "white",
                          "&:hover": { bgcolor: "grey.100" },
                        }}
                        size="small"
                      >
                        <PhotoCamera fontSize="small" color="primary" />
                      </IconButton>
                    </Tooltip>
                  </Box>
                )}
              </Box>
            </Grid>
            <Grid size={{ xs: 12, md: "grow" }} sx={{ minWidth: 0 }}>
              <Box
                sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1, flexWrap: "wrap", minWidth: 0 }}
              >
                <Typography
                  variant="h4"
                  fontWeight={800}
                  title={`${student.firstName} ${student.lastName}`}
                  sx={{
                    letterSpacing: "-0.5px",
                    lineHeight: 1.15,
                    minWidth: 0,
                    overflowWrap: "anywhere",
                    // Long names get a little smaller and wrap onto a second line at most
                    fontSize: `${student.firstName.length + (student.lastName?.length ?? 0) > 28 ? "clamp(1.35rem, 2.2vw, 1.75rem)" : "clamp(1.6rem, 2.6vw, 2.125rem)"}`,
                    display: "-webkit-box",
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: "vertical",
                    overflow: "hidden",
                  }}
                >
                  {student.firstName} {student.lastName}
                </Typography>
                {isDefaulter() && (
                  <Chip
                    label="DEFAULTER"
                    size="small"
                    sx={{
                      bgcolor: "#c62828",
                      color: "white",
                      fontWeight: 700,
                      fontSize: "0.68rem",
                      letterSpacing: "0.6px",
                      height: "22px",
                      borderRadius: "4px",
                    }}
                  />
                )}
              </Box>
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                sx={{ mb: 1 }}
              >
                <Chip
                  icon={<Badge sx={{ color: "rgba(255,255,255,0.85) !important" }} />}
                  label={student.registrationNo}
                  sx={{
                    bgcolor: "rgba(255,255,255,0.15)",
                    color: "white",
                    border: "1px solid rgba(255,255,255,0.3)",
                    fontWeight: 600,
                    fontSize: "0.78rem",
                    letterSpacing: "0.3px",
                  }}
                />
                <Chip
                  label={student.status}
                  color={getStatusColor(student.status) as any}
                  size="small"
                  sx={{ fontWeight: 600, fontSize: "0.72rem", letterSpacing: "0.4px" }}
                />
              </Stack>
              <Typography variant="body1" sx={{ opacity: 0.9 }}>
                <School sx={{ fontSize: 18, mr: 1, verticalAlign: "middle" }} />
                {student.class?.name || "N/A"} -{" "}
                {student.section?.name || "N/A"}
              </Typography>
              <Typography variant="body2" sx={{ opacity: 0.8, mt: 0.5 }}>
                Academic Year: {student.academicYear?.name || "N/A"}
              </Typography>
              <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mt: 0.75, minWidth: 0 }}>
                <EmailIcon sx={{ fontSize: 16, opacity: 0.8, flexShrink: 0 }} />
                {editingEmail ? (
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                    <TextField
                      value={tempEmail}
                      onChange={(e) => setTempEmail(e.target.value)}
                      size="small"
                      type="email"
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          color: "white",
                          fontSize: "0.8rem",
                          "& fieldset": { borderColor: "rgba(255,255,255,0.5)" },
                          "&:hover fieldset": { borderColor: "rgba(255,255,255,0.8)" },
                        },
                        "& .MuiOutlinedInput-input": { py: 0.4, px: 1 },
                      }}
                    />
                    <IconButton
                      onClick={saveEmail}
                      disabled={savingEmail}
                      size="small"
                      sx={{ bgcolor: "success.main", color: "white", p: 0.4, "&:hover": { bgcolor: "success.dark" } }}
                    >
                      {savingEmail ? (
                        <CircularProgress size={13} color="inherit" />
                      ) : (
                        <Check sx={{ fontSize: 14 }} />
                      )}
                    </IconButton>
                    <IconButton
                      onClick={() => { setEditingEmail(false); setTempEmail(student.email || ""); }}
                      size="small"
                      sx={{ bgcolor: "error.main", color: "white", p: 0.4, "&:hover": { bgcolor: "error.dark" } }}
                    >
                      <Close sx={{ fontSize: 14 }} />
                    </IconButton>
                  </Box>
                ) : (
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, minWidth: 0 }}>
                    <Typography variant="body2" noWrap title={student.email || undefined} sx={{ opacity: 0.85, minWidth: 0 }}>
                      {student.email || "No email assigned"}
                    </Typography>
                    <Tooltip title="Edit Email">
                      <IconButton
                        onClick={() => setEditingEmail(true)}
                        size="small"
                        sx={{ color: "rgba(255,255,255,0.7)", p: 0.25, "&:hover": { color: "white" } }}
                      >
                        <Edit sx={{ fontSize: 13 }} />
                      </IconButton>
                    </Tooltip>
                  </Box>
                )}
              </Box>
            </Grid>
            <Grid size={{ xs: 12, lg: 6 }}>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                  gap: 1.25,
                  "& > .fee-tile": {
                    p: 1.75,
                    borderRadius: "14px",
                    bgcolor: "rgba(255,255,255,0.13)",
                    border: "1px solid rgba(255,255,255,0.2)",
                    backdropFilter: "blur(10px)",
                  },
                  "& .tile-label": {
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: "1px",
                    textTransform: "uppercase",
                    color: "rgba(255,255,255,0.75)",
                    mb: 0.5,
                    display: "block",
                  },
                }}
              >
                <Box className="fee-tile">
                  <Typography className="tile-label">
                    Monthly Tuition Fee
                  </Typography>
                  {editingFee ? (
                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                      <TextField
                        value={tempFee}
                        onChange={(e) => setTempFee(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveMonthlyFee();
                          if (e.key === "Escape") {
                            setEditingFee(false);
                            setTempFee(student.monthlyFee?.toString() || "0");
                          }
                        }}
                        autoFocus
                        type="number"
                        size="small"
                        placeholder="0"
                        slotProps={{
                          input: {
                            startAdornment: (
                              <InputAdornment position="start">
                                <Typography sx={{ fontWeight: 800, color: "#1a4a9c", fontSize: 14 }}>Rs</Typography>
                              </InputAdornment>
                            ),
                          },
                        }}
                        sx={{
                          flex: 1,
                          minWidth: 0,
                          "& .MuiOutlinedInput-root": {
                            bgcolor: "white",
                            borderRadius: "10px",
                            fontWeight: 800,
                            fontSize: "1.1rem",
                            color: "#0d2a5c",
                            boxShadow: "0 0 0 3px rgba(255,255,255,0.25)",
                            "& fieldset": { border: "none" },
                          },
                          "& input": { py: 0.9 },
                          "& input::-webkit-outer-spin-button, & input::-webkit-inner-spin-button": { WebkitAppearance: "none", margin: 0 },
                          "& input[type=number]": { MozAppearance: "textfield" },
                        }}
                      />
                      <IconButton
                        onClick={saveMonthlyFee}
                        disabled={savingFee}
                        sx={{
                          width: 36,
                          height: 36,
                          borderRadius: "10px",
                          bgcolor: "#22c55e",
                          color: "white",
                          boxShadow: "0 6px 14px rgba(34,197,94,0.35)",
                          "&:hover": { bgcolor: "#16a34a" },
                        }}
                        size="small"
                      >
                        {savingFee ? (
                          <CircularProgress size={16} color="inherit" />
                        ) : (
                          <Check />
                        )}
                      </IconButton>
                      <IconButton
                        onClick={() => {
                          setEditingFee(false);
                          setTempFee(student.monthlyFee?.toString() || "0");
                        }}
                        sx={{
                          width: 36,
                          height: 36,
                          borderRadius: "10px",
                          bgcolor: "rgba(255,255,255,0.16)",
                          color: "white",
                          border: "1px solid rgba(255,255,255,0.35)",
                          "&:hover": { bgcolor: "rgba(239,68,68,0.85)", borderColor: "transparent" },
                        }}
                        size="small"
                      >
                        <Close />
                      </IconButton>
                    </Box>
                  ) : (
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <Typography sx={{ fontSize: "1.6rem", fontWeight: 800, lineHeight: 1.2 }}>
                        {formatCurrency(student.monthlyFee || 0)}
                      </Typography>
                      <Tooltip title="Edit monthly fee">
                        <Button
                          onClick={() => setEditingFee(true)}
                          size="small"
                          startIcon={<Edit sx={{ fontSize: "15px !important" }} />}
                          sx={{
                            ml: "auto",
                            minWidth: 0,
                            px: 1.25,
                            py: 0.25,
                            fontSize: 12,
                            fontWeight: 700,
                            color: "white",
                            borderRadius: "999px !important",
                            bgcolor: "rgba(255,255,255,0.14)",
                            border: "1px solid rgba(255,255,255,0.3)",
                            textTransform: "none",
                            "&:hover": { bgcolor: "rgba(255,255,255,0.26)" },
                          }}
                        >
                          Edit
                        </Button>
                      </Tooltip>
                    </Box>
                  )}
                </Box>

                  {/* Fee plan: monthly tuition or one fee for the whole session */}
                  {(() => {
                    const startYear = student.academicYear?.startDate
                      ? new Date(student.academicYear.startDate).getFullYear()
                      : null;
                    const sessionVoucher = student.feeVouchers?.find(
                      (v) => v.month === 13 && v.year === startYear && v.status !== "CANCELLED"
                    );
                    const onSessionPlan = student.feePlan === "SESSION";
                    return (
                      <Box className="fee-tile">
                        <Typography className="tile-label">Fee plan</Typography>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                          <Box
                            component="span"
                            sx={{
                              px: 1.25,
                              py: 0.25,
                              borderRadius: "8px",
                              fontSize: 13,
                              fontWeight: 800,
                              letterSpacing: "0.5px",
                              bgcolor: onSessionPlan ? "#ffc857" : "rgba(255,255,255,0.92)",
                              color: onSessionPlan ? "#3d2c00" : "#0d2a5c",
                            }}
                          >
                            {onSessionPlan ? "PER SESSION" : "MONTHLY"}
                          </Box>
                          {onSessionPlan && (
                            <Typography sx={{ fontSize: "1.35rem", fontWeight: 800 }}>{formatCurrency(student.sessionFee || 0)}</Typography>
                          )}
                        </Box>
                        {onSessionPlan && (
                          <Typography sx={{ fontSize: 13, fontWeight: 600, mt: 0.75, color: "rgba(255,255,255,0.95)" }}>
                            {sessionVoucher
                              ? `${student.academicYear?.name ?? "This session"}: ${
                                  sessionVoucher.balanceDue > 0
                                    ? `${formatCurrency(sessionVoucher.balanceDue)} still due`
                                    : "paid in full"
                                }`
                              : `No session fee voucher for ${student.academicYear?.name ?? "this session"} yet`}
                            {" · monthly tuition not charged"}
                          </Typography>
                        )}
                        <Box sx={{ display: "flex", gap: 1, mt: 1, flexWrap: "wrap" }}>
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => setFeePlanOpen(true)}
                            sx={{ color: "white", borderColor: "rgba(255,255,255,0.6)", py: 0.25 }}
                          >
                            Change plan
                          </Button>
                          {onSessionPlan && !sessionVoucher && (student.sessionFee || 0) > 0 && (
                            <Button
                              size="small"
                              variant="contained"
                              disabled={creatingSessionVoucher}
                              onClick={async () => {
                                setCreatingSessionVoucher(true);
                                try {
                                  const r = await fetch("/api/fee-vouchers/session", {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ studentId: student.id, academicYearId: student.academicYear?.id }),
                                  });
                                  const d = await r.json();
                                  if (!r.ok) throw new Error(d.error || "Failed");
                                  toast.success(d.message);
                                  fetchStudent();
                                } catch (e) {
                                  toast.error((e as Error).message);
                                } finally {
                                  setCreatingSessionVoucher(false);
                                }
                              }}
                              sx={{ bgcolor: "white", color: "primary.main", "&:hover": { bgcolor: "grey.100" } }}
                            >
                              Create session fee voucher
                            </Button>
                          )}
                        </Box>
                        <FeePlanDialog
                          open={feePlanOpen}
                          student={{
                            id: student.id,
                            feePlan: student.feePlan,
                            monthlyFee: student.monthlyFee,
                            sessionFee: student.sessionFee,
                            hasSessionVoucher: !!sessionVoucher,
                            sessionName: student.academicYear?.name,
                          }}
                          onClose={() => setFeePlanOpen(false)}
                          onSaved={() => {
                            setFeePlanOpen(false);
                            fetchStudent();
                          }}
                        />
                      </Box>
                    );
                  })()}

                  {/* Opening balance */}
                  {student.feeVouchers?.some((v) => v.isOpeningBalance && v.status !== "CANCELLED") && (
                    <Box className="fee-tile" sx={{ gridColumn: { sm: "1 / -1" } }}>
                      <Typography className="tile-label">Opening Balance</Typography>
                      {(() => {
                        const ob = student.feeVouchers?.find((v) => v.isOpeningBalance && v.status !== "CANCELLED");
                        if (!ob) return null;
                        return editingOb ? (
                          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                            <TextField
                              value={newOpeningBalance}
                              onChange={(e) => setNewOpeningBalance(e.target.value)}
                              onKeyDown={(e) => e.key === "Enter" && handleSaveOpeningBalance()}
                              type="number"
                              size="small"
                              autoFocus
                              inputProps={{ min: ob.paidAmount }}
                              InputProps={{
                                startAdornment: <InputAdornment position="start">Rs.</InputAdornment>,
                              }}
                              sx={{
                                bgcolor: "white",
                                borderRadius: 1,
                                "& .MuiOutlinedInput-root": { borderRadius: 1 },
                              }}
                            />
                            <IconButton
                              onClick={handleSaveOpeningBalance}
                              disabled={savingOpeningBalance || (parseFloat(newOpeningBalance) || 0) < 0}
                              sx={{ bgcolor: "success.main", color: "white", "&:hover": { bgcolor: "success.dark" } }}
                              size="small"
                            >
                              {savingOpeningBalance ? <CircularProgress size={16} color="inherit" /> : <Check />}
                            </IconButton>
                            <IconButton
                              onClick={() => setEditingOb(false)}
                              sx={{ bgcolor: "error.main", color: "white", "&:hover": { bgcolor: "error.dark" } }}
                              size="small"
                            >
                              <Close />
                            </IconButton>
                          </Box>
                        ) : (
                          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                            <Typography variant="body1" fontWeight={600}>
                              {formatCurrency(ob.totalAmount)}
                              {ob.paidAmount > 0 && (
                                <Typography component="span" variant="caption" sx={{ opacity: 0.75, ml: 0.75 }}>
                                  ({formatCurrency(ob.balanceDue)} remaining)
                                </Typography>
                              )}
                            </Typography>
                            <Tooltip title="Edit Opening Balance">
                              <IconButton
                                onClick={() => {
                                  setNewOpeningBalance(String(ob.totalAmount));
                                  setEditingOb(true);
                                }}
                                size="small"
                                sx={{ color: "rgba(255,255,255,0.8)" }}
                              >
                                <Edit fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </Box>
                        );
                      })()}
                    </Box>
                  )}
              </Box>
            </Grid>
          </Grid>

          {/* Quick actions and account summary */}
          <Box
            sx={{
              mt: 2.25,
              pt: 2,
              borderTop: "1px solid rgba(255,255,255,0.18)",
              display: "flex",
              alignItems: "center",
              gap: 1.25,
              flexWrap: "wrap",
              "& .hero-btn": {
                borderRadius: "12px",
                px: 2,
                py: 0.85,
                fontWeight: 700,
                textTransform: "none",
                color: "white",
                bgcolor: "rgba(255,255,255,0.12)",
                border: "1px solid rgba(255,255,255,0.28)",
                backdropFilter: "blur(6px)",
                transition: "all .2s ease",
                "&:hover": { bgcolor: "rgba(255,255,255,0.22)", transform: "translateY(-1px)" },
              },
            }}
          >
            <Button
              className="hero-btn"
              startIcon={<PaymentIcon />}
              onClick={() => {
                setPaymentVoucher(null);
                setShowPaymentDialog(true);
              }}
              disabled={totalBalance <= 0}
              sx={{
                bgcolor: "#22c55e !important",
                borderColor: "transparent !important",
                boxShadow: "0 8px 20px rgba(34,197,94,0.35)",
                "&:hover": { bgcolor: "#16a34a !important" },
                "&.Mui-disabled": { opacity: 0.55, color: "white" },
              }}
            >
              Receive Payment
            </Button>
            <Button className="hero-btn" startIcon={<Add />} onClick={() => setVoucherDialogOpen(true)}>
              Generate Voucher
            </Button>
            <Button className="hero-btn" startIcon={<AccountBalanceWallet />} onClick={openOpeningBalanceDialog}>
              {student.feeVouchers?.some((v) => v.isOpeningBalance && v.status !== "CANCELLED") ? "Opening Balance" : "Set Opening Balance"}
            </Button>

            <Box sx={{ display: "flex", gap: 1, ml: { lg: "auto" }, flexWrap: "wrap" }}>
              {[
                { label: "Invoiced", value: totalInvoiced, dot: "#93c5fd" },
                { label: "Paid", value: totalPaid, dot: "#86efac" },
                { label: "Balance", value: totalBalance, dot: totalBalance > 0 ? "#fca5a5" : "#86efac", strong: true },
              ].map((m) => (
                <Box
                  key={m.label}
                  sx={{
                    px: 1.75,
                    py: 0.75,
                    borderRadius: "12px",
                    bgcolor: m.strong ? "white" : "rgba(255,255,255,0.1)",
                    color: m.strong ? (totalBalance > 0 ? "#b91c1c" : "#15803d") : "white",
                    border: "1px solid rgba(255,255,255,0.2)",
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                  }}
                >
                  <Box>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.6 }}>
                      <Box sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: m.dot }} />
                      <Typography sx={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "0.8px", opacity: m.strong ? 0.75 : 0.8 }}>
                        {m.label.toUpperCase()}
                      </Typography>
                    </Box>
                    <Typography sx={{ fontWeight: 800, fontSize: "1.05rem", lineHeight: 1.25 }}>{formatCurrency(m.value)}</Typography>
                  </Box>
                  {m.strong && totalBalance > 0 && (
                    <Tooltip title="Print fee statement">
                      <IconButton size="small" onClick={handlePrintRemainingBalance} sx={{ color: "#b91c1c", bgcolor: "#fee2e2", "&:hover": { bgcolor: "#fecaca" } }}>
                        <Print sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Tooltip>
                  )}
                </Box>
              ))}
            </Box>
          </Box>
        </Paper>

        {/* Tabs */}
        <Paper
          className="profile-tabs"
          elevation={0}
          sx={{
            mb: 1,
            p: 0.75,
            borderRadius: "16px",
            position: "sticky",
            top: 72,
            zIndex: 5,
            bgcolor: "rgba(255,255,255,0.9)",
            backdropFilter: "blur(10px)",
            border: "1px solid rgba(13,42,92,0.08)",
            boxShadow: "0 8px 24px rgba(13,42,92,0.06)",
          }}
        >
          <Tabs
            value={tabValue}
            onChange={(_, v) => setTabValue(v)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              minHeight: 44,
              "& .MuiTabs-indicator": { display: "none" },
              "& .MuiTab-root": {
                minHeight: 44,
                fontWeight: 700,
                textTransform: "none",
                fontSize: 14,
                borderRadius: "12px",
                mx: 0.25,
                px: 2,
                color: "text.secondary",
                transition: "all .25s ease",
                "&:hover": { bgcolor: "rgba(26,74,156,0.07)", color: "#1a4a9c" },
              },
              "& .MuiTab-root.Mui-selected": {
                color: "white",
                background: "linear-gradient(120deg, var(--hero-from), var(--hero-mid))",
                boxShadow: "0 6px 16px rgba(26,74,156,0.3)",
              },
            }}
          >
            <Tab
              label="Ledger"
              icon={<AccountBalanceWallet sx={{ fontSize: 18 }} />}
              iconPosition="start"
            />
            <Tab
              label={`Vouchers (${student.feeVouchers?.length || 0})`}
              icon={<Receipt sx={{ fontSize: 18 }} />}
              iconPosition="start"
            />
            <Tab
              label="Payments"
              icon={<PaymentIcon sx={{ fontSize: 18 }} />}
              iconPosition="start"
            />
            <Tab
              label="Personal Info"
              icon={<Person sx={{ fontSize: 18 }} />}
              iconPosition="start"
            />
            <Tab label="Attendance" icon={<AttendanceTabIcon sx={{ fontSize: 18 }} />} iconPosition="start" />
            <Tab label="Results" icon={<ResultsTabIcon sx={{ fontSize: 18 }} />} iconPosition="start" />
            <Tab
              label="Family"
              icon={<FamilyRestroom sx={{ fontSize: 18 }} />}
              iconPosition="start"
            />
            <Tab label="App control" icon={<AppControlTabIcon sx={{ fontSize: 18 }} />} iconPosition="start" />
          </Tabs>
        </Paper>

        {/* Ledger Tab */}
        <TabPanel value={tabValue} index={0}>
          <Paper elevation={0} sx={{ borderRadius: "18px !important", overflow: "hidden", border: "1px solid rgba(13,42,92,0.08)", boxShadow: "0 8px 30px rgba(13,42,92,0.06)" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap", px: { xs: 2, md: 3 }, py: 2, borderBottom: "1px solid rgba(13,42,92,0.07)", background: "linear-gradient(180deg, #f7f9fd, #fff)" }}>
              <Box sx={{ width: 40, height: 40, borderRadius: "12px", display: "grid", placeItems: "center", color: "white", background: "linear-gradient(120deg, var(--hero-from), var(--hero-to))", boxShadow: "0 6px 14px rgba(26,74,156,0.25)" }}>
                <AccountBalanceWallet />
              </Box>
              <Box sx={{ flex: 1, minWidth: 160 }}>
                <Typography sx={{ fontWeight: 800, color: "#0d2a5c", fontSize: "1.05rem", lineHeight: 1.2 }}>Account ledger</Typography>
                <Typography variant="caption" color="text.secondary">
                  {ledgerData.length} transaction{ledgerData.length === 1 ? "" : "s"}, oldest first with running balance
                </Typography>
              </Box>
              <Button
                size="small"
                variant="outlined"
                startIcon={<Print />}
                onClick={handlePrintRemainingBalance}
                sx={{ borderRadius: "10px", fontWeight: 700, bgcolor: "white" }}
              >
                Print statement
              </Button>
            </Box>

            {/* Summary strip */}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" }, borderBottom: "1px solid rgba(13,42,92,0.07)" }}>
              {[
                { label: "Total charged", value: totalInvoiced, color: "#0d2a5c", bar: "#1a4a9c" },
                { label: "Total received", value: totalPaid, color: "#15803d", bar: "#22c55e" },
                { label: "Balance due", value: totalBalance, color: totalBalance > 0 ? "#b91c1c" : "#15803d", bar: totalBalance > 0 ? "#ef4444" : "#22c55e" },
              ].map((m, i) => (
                <Box key={m.label} sx={{ px: { xs: 2, md: 3 }, py: 1.75, borderLeft: { sm: i ? "1px solid rgba(13,42,92,0.07)" : 0 }, position: "relative" }}>
                  <Box sx={{ position: "absolute", left: 0, top: 14, bottom: 14, width: 3, borderRadius: 2, bgcolor: m.bar, display: { xs: "block", sm: i ? "none" : "block" } }} />
                  <Typography sx={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "0.9px", color: "text.secondary" }}>{m.label.toUpperCase()}</Typography>
                  <Typography sx={{ fontSize: "1.35rem", fontWeight: 800, color: m.color }}>{formatCurrency(m.value)}</Typography>
                </Box>
              ))}
            </Box>

            <TableContainer>
              <Table size="small" sx={{ "& td, & th": { borderColor: "rgba(13,42,92,0.06)" }, "& td": { py: 1.4 } }}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ pl: { md: 3 } }}>Date</TableCell>
                    <TableCell>Details</TableCell>
                    <TableCell align="right">Charged</TableCell>
                    <TableCell align="right">Received</TableCell>
                    <TableCell align="right" sx={{ pr: { md: 3 } }}>
                      Balance
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {ledgerData.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} align="center" sx={{ py: 6 }}>
                        <AccountBalanceWallet sx={{ fontSize: 44, color: "text.disabled" }} />
                        <Typography color="text.secondary" fontWeight={600}>
                          No transactions yet
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    ledgerData.map((entry, index) => {
                      const isPay = entry.type === "PAYMENT";
                      return (
                        <TableRow key={index} hover sx={{ "&:hover .ref-link": { textDecoration: "underline" } }}>
                          <TableCell sx={{ pl: { md: 3 }, whiteSpace: "nowrap" }}>
                            {entry.date.getTime() === 0 ? (
                              <Typography variant="body2" color="text.secondary">
                                Opening
                              </Typography>
                            ) : (
                              <>
                                <Typography variant="body2" fontWeight={700}>
                                  {entry.date.toLocaleDateString("en-PK", { day: "2-digit", month: "short" })}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  {entry.date.getFullYear()}
                                </Typography>
                              </>
                            )}
                          </TableCell>
                          <TableCell sx={{ minWidth: 220 }}>
                            <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
                              <Box
                                sx={{
                                  width: 34,
                                  height: 34,
                                  borderRadius: "10px",
                                  flexShrink: 0,
                                  display: "grid",
                                  placeItems: "center",
                                  bgcolor: isPay ? "#dcfce7" : "#e0eaff",
                                  color: isPay ? "#15803d" : "#1a4a9c",
                                }}
                              >
                                {isPay ? <PaymentIcon sx={{ fontSize: 18 }} /> : <Receipt sx={{ fontSize: 18 }} />}
                              </Box>
                              <Box sx={{ minWidth: 0 }}>
                                <Typography variant="body2" fontWeight={600} sx={{ lineHeight: 1.3 }}>
                                  {entry.description}
                                </Typography>
                                <Typography
                                  className="ref-link"
                                  variant="caption"
                                  onClick={() => router.push(entry.link)}
                                  sx={{ cursor: "pointer", fontWeight: 700, color: isPay ? "#15803d" : "#1a4a9c", fontFamily: "monospace" }}
                                >
                                  {entry.reference}
                                </Typography>
                              </Box>
                            </Box>
                          </TableCell>
                          <TableCell align="right" sx={{ fontWeight: 700, color: "#0d2a5c", whiteSpace: "nowrap" }}>
                            {entry.debit > 0 ? formatCurrency(entry.debit) : <Box component="span" sx={{ color: "text.disabled" }}>-</Box>}
                          </TableCell>
                          <TableCell align="right" sx={{ fontWeight: 700, color: "#15803d", whiteSpace: "nowrap" }}>
                            {entry.credit > 0 ? `- ${formatCurrency(entry.credit)}` : <Box component="span" sx={{ color: "text.disabled" }}>-</Box>}
                          </TableCell>
                          <TableCell align="right" sx={{ pr: { md: 3 } }}>
                            <Box
                              component="span"
                              sx={{
                                display: "inline-block",
                                px: 1.25,
                                py: 0.4,
                                borderRadius: "8px",
                                fontWeight: 800,
                                fontSize: 13,
                                whiteSpace: "nowrap",
                                bgcolor: entry.balance > 0 ? "#fef2f2" : "#f0fdf4",
                                color: entry.balance > 0 ? "#b91c1c" : "#15803d",
                              }}
                            >
                              {formatCurrency(entry.balance)}
                            </Box>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
                {ledgerData.length > 0 && (
                  <TableBody>
                    <TableRow sx={{ "& td": { bgcolor: "#f3f6fb", borderBottom: 0, py: 1.5 } }}>
                      <TableCell colSpan={2} sx={{ pl: { md: 3 }, fontWeight: 800, color: "#0d2a5c" }}>
                        Closing balance
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 800, color: "#0d2a5c", whiteSpace: "nowrap" }}>
                        {formatCurrency(totalInvoiced)}
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 800, color: "#15803d", whiteSpace: "nowrap" }}>
                        - {formatCurrency(totalPaid)}
                      </TableCell>
                      <TableCell align="right" sx={{ pr: { md: 3 }, fontWeight: 900, fontSize: 15, whiteSpace: "nowrap", color: totalBalance > 0 ? "#b91c1c" : "#15803d" }}>
                        {formatCurrency(totalBalance)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                )}
              </Table>
            </TableContainer>
          </Paper>
        </TabPanel>

        {/* Fee Vouchers Tab */}
        <TabPanel value={tabValue} index={1}>
          {(() => {
            const VSTATUS: Record<string, { bg: string; fg: string; label: string }> = {
              PAID: { bg: "#dcfce7", fg: "#15803d", label: "Paid" },
              PARTIAL: { bg: "#fef3c7", fg: "#b45309", label: "Partial" },
              UNPAID: { bg: "#e0eaff", fg: "#1a4a9c", label: "Unpaid" },
              OVERDUE: { bg: "#fee2e2", fg: "#b91c1c", label: "Overdue" },
              CANCELLED: { bg: "#f1f5f9", fg: "#64748b", label: "Cancelled" },
              WAIVED: { bg: "#ede9fe", fg: "#6d28d9", label: "Waived" },
            };
            const all = student.feeVouchers || [];
            const isOpen = (s: string) => s === "UNPAID" || s === "PARTIAL" || s === "OVERDUE";
            const counts = {
              ALL: all.length,
              OPEN: all.filter((v) => isOpen(v.status)).length,
              PAID: all.filter((v) => v.status === "PAID").length,
              OTHER: all.filter((v) => v.status === "CANCELLED" || v.status === "WAIVED").length,
            };
            const list = all.filter((v) =>
              voucherFilter === "ALL"
                ? true
                : voucherFilter === "OPEN"
                ? isOpen(v.status)
                : voucherFilter === "PAID"
                ? v.status === "PAID"
                : v.status === "CANCELLED" || v.status === "WAIVED"
            );
            return (
              <Paper elevation={0} sx={{ borderRadius: "18px !important", overflow: "hidden", border: "1px solid rgba(13,42,92,0.08)", boxShadow: "0 8px 30px rgba(13,42,92,0.06)" }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap", px: { xs: 2, md: 3 }, py: 2, borderBottom: "1px solid rgba(13,42,92,0.07)", background: "linear-gradient(180deg, #f7f9fd, #fff)" }}>
                  <Box sx={{ width: 40, height: 40, borderRadius: "12px", display: "grid", placeItems: "center", color: "white", background: "linear-gradient(120deg, var(--hero-from), var(--hero-to))", boxShadow: "0 6px 14px rgba(26,74,156,0.25)" }}>
                    <Receipt />
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 160 }}>
                    <Typography sx={{ fontWeight: 800, color: "#0d2a5c", fontSize: "1.05rem", lineHeight: 1.2 }}>Fee vouchers</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {counts.OPEN ? `${counts.OPEN} still open, ${formatCurrency(totalBalance)} outstanding` : "Everything is cleared"}
                    </Typography>
                  </Box>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<Add />}
                    onClick={() => setVoucherDialogOpen(true)}
                    sx={{ borderRadius: "10px", fontWeight: 700, background: "linear-gradient(120deg, var(--hero-from), var(--hero-mid))", boxShadow: "0 6px 16px rgba(26,74,156,0.28)" }}
                  >
                    New voucher
                  </Button>
                </Box>

                {/* Filter pills */}
                <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", px: { xs: 2, md: 3 }, py: 1.5, borderBottom: "1px solid rgba(13,42,92,0.07)" }}>
                  {([
                    ["ALL", "All"],
                    ["OPEN", "Open"],
                    ["PAID", "Paid"],
                    ["OTHER", "Cancelled / waived"],
                  ] as const).map(([k, label]) => {
                    const on = voucherFilter === k;
                    return (
                      <Box
                        key={k}
                        onClick={() => setVoucherFilter(k)}
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          gap: 0.75,
                          px: 1.5,
                          py: 0.6,
                          borderRadius: "999px",
                          cursor: "pointer",
                          fontSize: 13,
                          fontWeight: 700,
                          transition: "all .18s ease",
                          color: on ? "white" : "#334155",
                          bgcolor: on ? "#1a4a9c" : "#f3f6fb",
                          "&:hover": { bgcolor: on ? "#1a4a9c" : "#e7edf7" },
                        }}
                      >
                        {label}
                        <Box component="span" sx={{ px: 0.75, borderRadius: "999px", fontSize: 11, bgcolor: on ? "rgba(255,255,255,0.25)" : "white" }}>
                          {counts[k]}
                        </Box>
                      </Box>
                    );
                  })}
                </Box>

                {list.length > 0 ? (
                  <TableContainer>
                    <Table size="small" sx={{ "& td, & th": { borderColor: "rgba(13,42,92,0.06)" }, "& td": { py: 1.4 } }}>
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ pl: { md: 3 } }}>Voucher</TableCell>
                          <TableCell>Due date</TableCell>
                          <TableCell align="right">Amount</TableCell>
                          <TableCell sx={{ minWidth: 150 }}>Paid</TableCell>
                          <TableCell>Status</TableCell>
                          <TableCell align="right" sx={{ pr: { md: 3 } }}>
                            Actions
                          </TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {list.map((voucher) => {
                          const st = VSTATUS[voucher.status] ?? { bg: "#f1f5f9", fg: "#334155", label: voucher.status };
                          const pct = voucher.totalAmount > 0 ? Math.min(100, (voucher.paidAmount / voucher.totalAmount) * 100) : 0;
                          const overdue = isOpen(voucher.status) && new Date(voucher.dueDate) < new Date() && !voucher.isOpeningBalance;
                          const muted = voucher.status === "CANCELLED" || voucher.status === "WAIVED";
                          return (
                            <TableRow key={voucher.id} hover sx={{ opacity: muted ? 0.65 : 1 }}>
                              <TableCell sx={{ pl: { md: 3 }, minWidth: 200 }}>
                                <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
                                  <Box sx={{ width: 34, height: 34, borderRadius: "10px", flexShrink: 0, display: "grid", placeItems: "center", bgcolor: st.bg, color: st.fg }}>
                                    <Receipt sx={{ fontSize: 18 }} />
                                  </Box>
                                  <Box sx={{ minWidth: 0 }}>
                                    <Typography variant="body2" fontWeight={700} sx={{ lineHeight: 1.3, textDecoration: muted ? "line-through" : "none" }}>
                                      {getVoucherPeriod(voucher)}
                                    </Typography>
                                    <Typography
                                      variant="caption"
                                      onClick={() => router.push(`/fees/vouchers/${voucher.id}`)}
                                      sx={{ cursor: "pointer", fontWeight: 700, color: "#1a4a9c", fontFamily: "monospace", "&:hover": { textDecoration: "underline" } }}
                                    >
                                      {voucher.voucherNo}
                                    </Typography>
                                  </Box>
                                </Box>
                              </TableCell>
                              <TableCell sx={{ whiteSpace: "nowrap" }}>
                                {voucher.isOpeningBalance ? (
                                  <Typography variant="body2" color="text.secondary">
                                    Opening
                                  </Typography>
                                ) : (
                                  <>
                                    <Typography variant="body2" fontWeight={600} sx={{ color: overdue ? "#b91c1c" : "inherit" }}>
                                      {formatDate(voucher.dueDate)}
                                    </Typography>
                                    {overdue && (
                                      <Typography variant="caption" sx={{ color: "#b91c1c", fontWeight: 700 }}>
                                        Past due
                                      </Typography>
                                    )}
                                  </>
                                )}
                              </TableCell>
                              <TableCell align="right" sx={{ fontWeight: 700, color: "#0d2a5c", whiteSpace: "nowrap" }}>
                                {formatCurrency(voucher.totalAmount)}
                              </TableCell>
                              <TableCell>
                                <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, mb: 0.5 }}>
                                  <Typography variant="caption" fontWeight={700} sx={{ color: "#15803d" }}>
                                    {formatCurrency(voucher.paidAmount)}
                                  </Typography>
                                  {voucher.balanceDue > 0 && !muted && (
                                    <Typography variant="caption" fontWeight={700} sx={{ color: "#b91c1c" }}>
                                      {formatCurrency(voucher.balanceDue)} left
                                    </Typography>
                                  )}
                                </Box>
                                <Box sx={{ height: 6, borderRadius: 3, bgcolor: "#eef2f8", overflow: "hidden" }}>
                                  <Box sx={{ width: `${pct}%`, height: "100%", borderRadius: 3, bgcolor: pct >= 100 ? "#22c55e" : "#f59e0b", transition: "width .6s ease" }} />
                                </Box>
                              </TableCell>
                              <TableCell>
                                <Box component="span" sx={{ display: "inline-block", px: 1.25, py: 0.4, borderRadius: "8px", fontSize: 12, fontWeight: 800, bgcolor: st.bg, color: st.fg, whiteSpace: "nowrap" }}>
                                  {st.label}
                                </Box>
                              </TableCell>
                              <TableCell align="right" sx={{ pr: { md: 3 }, whiteSpace: "nowrap" }}>
                                {voucher.status !== "PAID" && voucher.status !== "CANCELLED" && voucher.status !== "WAIVED" && (
                                  <Tooltip title="Receive payment">
                                    <IconButton
                                      size="small"
                                      onClick={() => handleReceivePayment(voucher)}
                                      sx={{ mr: 0.5, bgcolor: "#dcfce7", color: "#15803d", "&:hover": { bgcolor: "#bbf7d0" } }}
                                    >
                                      <PaymentIcon fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                )}
                                {canEditVoucher(voucher.status) && (
                                  <Tooltip title="Edit voucher">
                                    <IconButton
                                      size="small"
                                      onClick={() => handleOpenEditVoucher(voucher)}
                                      sx={{ mr: 0.5, bgcolor: "#e0eaff", color: "#1a4a9c", "&:hover": { bgcolor: "#cddcff" } }}
                                    >
                                      <Edit fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                )}
                                <Tooltip title="Open voucher">
                                  <IconButton
                                    size="small"
                                    onClick={() => router.push(`/fees/vouchers/${voucher.id}`)}
                                    sx={{ bgcolor: "#f3f6fb", color: "#334155", "&:hover": { bgcolor: "#e7edf7" } }}
                                  >
                                    <OpenInNew fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </TableContainer>
                ) : (
                  <Box sx={{ textAlign: "center", py: 6 }}>
                    <Receipt sx={{ fontSize: 48, color: "#94a3b8" }} />
                    <Typography fontWeight={700} color="#334155">
                      {all.length ? "No vouchers in this view" : "No fee vouchers yet"}
                    </Typography>
                    {!all.length && (
                      <Button
                        variant="contained"
                        size="small"
                        startIcon={<Add />}
                        onClick={() => setVoucherDialogOpen(true)}
                        sx={{ mt: 1.5, borderRadius: "10px", background: "linear-gradient(120deg, var(--hero-from), var(--hero-mid))" }}
                      >
                        Generate first voucher
                      </Button>
                    )}
                  </Box>
                )}
              </Paper>
            );
          })()}
        </TabPanel>

        {/* Payments Tab */}
        <TabPanel value={tabValue} index={2}>
          {(() => {
            const payments = (student.feeVouchers || [])
              .flatMap((v) => (v.payments || []).map((p) => ({ p, v })))
              .sort((a, b) => new Date(b.p.paymentDate).getTime() - new Date(a.p.paymentDate).getTime());
            const received = round2(payments.reduce((s, x) => s + x.p.amount, 0));
            const last = payments[0];
            const method = (m: string) => m.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
            return (
              <Paper elevation={0} sx={{ borderRadius: "18px !important", overflow: "hidden", border: "1px solid rgba(13,42,92,0.08)", boxShadow: "0 8px 30px rgba(13,42,92,0.06)" }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap", px: { xs: 2, md: 3 }, py: 2, borderBottom: "1px solid rgba(13,42,92,0.07)", background: "linear-gradient(180deg, #f4fbf6, #fff)" }}>
                  <Box sx={{ width: 40, height: 40, borderRadius: "12px", display: "grid", placeItems: "center", color: "white", background: "linear-gradient(120deg, #15803d, #22c55e)", boxShadow: "0 6px 14px rgba(34,197,94,0.3)" }}>
                    <PaymentIcon />
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 160 }}>
                    <Typography sx={{ fontWeight: 800, color: "#0d2a5c", fontSize: "1.05rem", lineHeight: 1.2 }}>Payment history</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {payments.length ? `Newest first. Last payment on ${formatDate(last.p.paymentDate)}` : "No payments received yet"}
                    </Typography>
                  </Box>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<PaymentIcon />}
                    disabled={totalBalance <= 0}
                    onClick={() => {
                      setPaymentVoucher(null);
                      setShowPaymentDialog(true);
                    }}
                    sx={{ borderRadius: "10px", fontWeight: 700, bgcolor: "#16a34a", boxShadow: "0 6px 16px rgba(34,197,94,0.3)", "&:hover": { bgcolor: "#15803d" } }}
                  >
                    Receive payment
                  </Button>
                </Box>

                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" }, borderBottom: "1px solid rgba(13,42,92,0.07)" }}>
                  {[
                    { label: "Total received", value: formatCurrency(received), color: "#15803d" },
                    { label: "Payments", value: String(payments.length), color: "#0d2a5c" },
                    { label: "Last payment", value: last ? formatCurrency(last.p.amount) : "-", color: "#0d2a5c" },
                  ].map((m, i) => (
                    <Box key={m.label} sx={{ px: { xs: 2, md: 3 }, py: 1.75, borderLeft: { sm: i ? "1px solid rgba(13,42,92,0.07)" : 0 } }}>
                      <Typography sx={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "0.9px", color: "text.secondary" }}>{m.label.toUpperCase()}</Typography>
                      <Typography sx={{ fontSize: "1.35rem", fontWeight: 800, color: m.color }}>{m.value}</Typography>
                    </Box>
                  ))}
                </Box>

                {payments.length ? (
                  <TableContainer>
                    <Table size="small" sx={{ "& td, & th": { borderColor: "rgba(13,42,92,0.06)" }, "& td": { py: 1.4 } }}>
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ pl: { md: 3 } }}>Receipt</TableCell>
                          <TableCell>Date</TableCell>
                          <TableCell>For</TableCell>
                          <TableCell>Method</TableCell>
                          <TableCell align="right" sx={{ pr: { md: 3 } }}>
                            Amount
                          </TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {payments.map(({ p, v }) => {
                          const receiptKey = p.receiptGroup || p.receiptNo;
                          return (
                            <TableRow key={p.id} hover>
                              <TableCell sx={{ pl: { md: 3 } }}>
                                <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
                                  <Box sx={{ width: 34, height: 34, borderRadius: "10px", flexShrink: 0, display: "grid", placeItems: "center", bgcolor: "#dcfce7", color: "#15803d" }}>
                                    <PaymentIcon sx={{ fontSize: 18 }} />
                                  </Box>
                                  <Typography
                                    variant="body2"
                                    onClick={() => router.push(`/fees/receipts/${encodeURIComponent(receiptKey)}`)}
                                    sx={{ cursor: "pointer", fontWeight: 700, color: "#15803d", fontFamily: "monospace", "&:hover": { textDecoration: "underline" } }}
                                  >
                                    {p.receiptNo}
                                  </Typography>
                                </Box>
                              </TableCell>
                              <TableCell sx={{ whiteSpace: "nowrap" }}>
                                <Typography variant="body2" fontWeight={700}>
                                  {new Date(p.paymentDate).toLocaleDateString("en-PK", { day: "2-digit", month: "short" })}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  {new Date(p.paymentDate).getFullYear()}
                                </Typography>
                              </TableCell>
                              <TableCell>
                                <Typography variant="body2" fontWeight={600}>
                                  {getVoucherPeriod(v)}
                                </Typography>
                                <Typography
                                  variant="caption"
                                  onClick={() => router.push(`/fees/vouchers/${v.id}`)}
                                  sx={{ cursor: "pointer", color: "#1a4a9c", fontWeight: 700, fontFamily: "monospace", "&:hover": { textDecoration: "underline" } }}
                                >
                                  {v.voucherNo}
                                </Typography>
                              </TableCell>
                              <TableCell>
                                <Box component="span" sx={{ display: "inline-block", px: 1.1, py: 0.35, borderRadius: "8px", fontSize: 12, fontWeight: 700, bgcolor: "#f3f6fb", color: "#334155", whiteSpace: "nowrap" }}>
                                  {method(p.paymentMethod)}
                                </Box>
                              </TableCell>
                              <TableCell align="right" sx={{ pr: { md: 3 }, fontWeight: 800, color: "#15803d", whiteSpace: "nowrap" }}>
                                {formatCurrency(p.amount)}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </TableContainer>
                ) : (
                  <Box sx={{ textAlign: "center", py: 6 }}>
                    <PaymentIcon sx={{ fontSize: 48, color: "#94a3b8" }} />
                    <Typography fontWeight={700} color="#334155">
                      No payments yet
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Payments appear here as soon as they are received.
                    </Typography>
                  </Box>
                )}
              </Paper>
            );
          })()}
        </TabPanel>

        {/* Personal Info Tab */}
        <TabPanel value={tabValue} index={3}>
          {(() => {
            const copy = (text?: string | null) => { if (text) { navigator.clipboard.writeText(text); toast.success("Copied to clipboard"); } };
            return (
              <Grid container spacing={2.5}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <InfoSection
                    title="Personal Details"
                    subtitle="Basic identity information"
                    icon={<Person />}
                    accent="linear-gradient(120deg, var(--hero-from), var(--hero-to))"
                  >
                    <InfoField label="Full name" icon={<Person />} value={`${student.firstName} ${student.lastName || ""}`.trim()} full />
                    <InfoField label="Father name" icon={<PiRelationIcon />} value={student.fatherName} />
                    <InfoField label="Date of birth" icon={<PiCakeIcon />} value={student.dateOfBirth ? formatDate(student.dateOfBirth) : ""} />
                    <InfoField label="Gender" icon={<PiGenderIcon />} value={student.gender} />
                    <InfoField label="Religion" icon={<PiReligionIcon />} value={student.religion} />
                    <InfoField label="Nationality" icon={<PiNationIcon />} value={student.nationality} full />
                  </InfoSection>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <InfoSection
                    title="Contact Details"
                    subtitle="How to reach the student"
                    icon={<Phone />}
                    accent="linear-gradient(120deg, #0f766e, #14b8a6)"
                  >
                    <InfoField label="Phone" icon={<Phone />} value={student.phone} onCopy={() => copy(student.phone)} />
                    <InfoField label="Official email" icon={<EmailIcon />} value={student.email} onCopy={() => copy(student.email)} />
                    <InfoField label="Address" icon={<PiAddressIcon />} value={student.address} full />
                    <InfoField label="City" icon={<PiCityIcon />} value={student.city} full />
                  </InfoSection>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <InfoSection
                    title="Guardian Details"
                    subtitle="Primary contact for the family"
                    icon={<PiRelationIcon />}
                    accent="linear-gradient(120deg, #7c3aed, #a78bfa)"
                    action={
                      <Tooltip title="Edit guardian details">
                        <IconButton
                          size="small"
                          onClick={() => router.push(`/students/${id}/edit#guardian`)}
                          sx={{ bgcolor: "rgba(124,58,237,0.08)", color: "#6d28d9", "&:hover": { bgcolor: "rgba(124,58,237,0.16)" } }}
                        >
                          <Edit fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    }
                  >
                    <InfoField label="Guardian name" icon={<Person />} value={student.guardianName} />
                    <InfoField label="Relationship" icon={<PiRelationIcon />} value={student.guardianRelation} />
                    <InfoField label="Phone" icon={<Phone />} value={student.guardianPhone} onCopy={() => copy(student.guardianPhone)} />
                    <InfoField
                      label="WhatsApp"
                      icon={<PiWhatsAppIcon />}
                      value={student.guardianWhatsapp || student.guardianPhone}
                      onCopy={() => copy(student.guardianWhatsapp || student.guardianPhone)}
                    />
                  </InfoSection>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <InfoSection
                    title="Admission Details"
                    subtitle="Enrollment record"
                    icon={<CalendarMonth />}
                    accent="linear-gradient(120deg, #c2410c, #f59e0b)"
                  >
                    <InfoField label="Admission type" icon={<PiAdmissionTypeIcon />} value={student.admissionType} />
                    <InfoField label="Admission date" icon={<PiEventIcon />} value={student.admissionDate ? formatDate(student.admissionDate) : ""} />
                  </InfoSection>
                </Grid>
              </Grid>
            );
          })()}
        </TabPanel>

        {/* Attendance Tab */}
        <TabPanel value={tabValue} index={4}>
          <StudentAttendanceView attendance={student.attendance || []} />
        </TabPanel>

        {/* Results Tab */}
        <TabPanel value={tabValue} index={5}>
          <ResultCardsTab
            studentId={student.id}
            studentMarks={student.studentMarks || []}
            onRefresh={fetchStudent}
          />
        </TabPanel>

        {/* Family Tab */}
        <TabPanel value={tabValue} index={6}>
          {(() => {
            const fam = student.parent;
            const siblings = fam?.students ?? [];
            const rel = (student.guardianRelation || "").toLowerCase();
            return (
              <Grid container spacing={2.5}>
                <Grid size={{ xs: 12, md: 5 }}>
                  <InfoSection
                    title={fam ? fam.name : student.guardianName || "Parent / guardian"}
                    subtitle={fam ? "Linked family record" : `Guardian${rel ? ` (${rel})` : ""}, not linked to a family yet`}
                    icon={<Person />}
                    accent={fam ? "linear-gradient(120deg, #7c3aed, #a78bfa)" : "linear-gradient(120deg, #64748b, #94a3b8)"}
                    action={
                      <Tooltip title={fam ? "Edit family details" : "Link to a family"}>
                        <IconButton
                          size="small"
                          onClick={() => router.push(`/students/${id}/edit#guardian`)}
                          sx={{ bgcolor: "rgba(124,58,237,0.08)", color: "#6d28d9", "&:hover": { bgcolor: "rgba(124,58,237,0.16)" } }}
                        >
                          <Edit fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    }
                  >
                    {fam ? (
                      <>
                        <InfoField label="CNIC" icon={<Badge />} value={fam.cnic} full />
                        <InfoField label="Phone" icon={<Phone />} value={fam.phone} />
                        <InfoField label="WhatsApp" icon={<PiWhatsAppIcon />} value={fam.whatsapp} />
                        <InfoField label="Email" icon={<EmailIcon />} value={fam.email} full />
                        <InfoField label="Occupation" icon={<Person />} value={fam.occupation} full />
                        <InfoField label="Address" icon={<PiAddressIcon />} value={fam.address ? `${fam.address}${fam.city ? `, ${fam.city}` : ""}` : ""} full />
                      </>
                    ) : (
                      <>
                        <InfoField label="Relationship" icon={<PiRelationIcon />} value={student.guardianRelation} />
                        <InfoField label="CNIC" icon={<Badge />} value={student.guardianCnic} />
                        <InfoField label="Phone" icon={<Phone />} value={student.guardianPhone} />
                        <InfoField label="Email" icon={<EmailIcon />} value={student.guardianEmail} />
                      </>
                    )}
                  </InfoSection>
                </Grid>

                <Grid size={{ xs: 12, md: 7 }}>
                  <Paper
                    elevation={0}
                    sx={{
                      height: "100%",
                      borderRadius: "18px !important",
                      border: "1px solid rgba(13,42,92,0.08)",
                      boxShadow: "0 8px 30px rgba(13,42,92,0.06)",
                      overflow: "hidden",
                      position: "relative",
                      "&::before": { content: '""', position: "absolute", left: 0, top: 0, right: 0, height: 4, background: "linear-gradient(120deg, #0f766e, #14b8a6)" },
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, px: 2.5, pt: 2.5, pb: 1.5 }}>
                      <Box sx={{ width: 40, height: 40, borderRadius: "12px", display: "grid", placeItems: "center", color: "white", background: "linear-gradient(120deg, #0f766e, #14b8a6)", boxShadow: "0 6px 14px rgba(13,42,92,0.18)" }}>
                        <FamilyRestroom />
                      </Box>
                      <Box sx={{ flex: 1 }}>
                        <Typography sx={{ fontWeight: 800, color: "#0d2a5c", fontSize: "1.02rem", lineHeight: 1.2 }}>Siblings in this school</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {siblings.length ? `${siblings.length} brother${siblings.length === 1 ? "" : "s"} or sister${siblings.length === 1 ? "" : "s"} share this family` : "Students linked to the same family"}
                        </Typography>
                      </Box>
                      {siblings.length > 0 && (
                        <Box sx={{ px: 1.25, py: 0.25, borderRadius: "999px", bgcolor: "#ccfbf1", color: "#0f766e", fontWeight: 800, fontSize: 13 }}>{siblings.length}</Box>
                      )}
                    </Box>

                    <Box sx={{ px: 2.5, pb: 2.5 }}>
                      {siblings.length > 0 ? (
                        <Box sx={{ display: "grid", gap: 1.25, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
                          {siblings.map((sibling) => (
                            <Box
                              key={sibling.id}
                              onClick={() => router.push(`/students/${sibling.id}`)}
                              sx={{
                                display: "flex",
                                alignItems: "center",
                                gap: 1.5,
                                p: 1.5,
                                borderRadius: "14px",
                                bgcolor: "#f6f8fc",
                                border: "1px solid transparent",
                                cursor: "pointer",
                                transition: "all .18s ease",
                                "&:hover": { bgcolor: "white", borderColor: "rgba(15,118,110,0.3)", transform: "translateY(-2px)", boxShadow: "0 8px 20px rgba(13,42,92,0.08)" },
                                "&:hover .go": { opacity: 1, transform: "translateX(0)" },
                              }}
                            >
                              <Avatar src={sibling.photo ?? undefined} sx={{ width: 46, height: 46, fontWeight: 800, bgcolor: "#0f766e", border: "2px solid white", boxShadow: "0 4px 10px rgba(13,42,92,0.12)" }}>
                                {sibling.firstName[0]}
                                {sibling.lastName?.[0]}
                              </Avatar>
                              <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Typography fontWeight={700} noWrap>
                                  {sibling.firstName} {sibling.lastName}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" noWrap component="div">
                                  {sibling.class ? `${sibling.class.name}${sibling.section ? ` ${sibling.section.name}` : ""}` : "No class"}
                                  {" · "}
                                  {sibling.registrationNo}
                                </Typography>
                                <Box
                                  component="span"
                                  sx={{
                                    display: "inline-block",
                                    mt: 0.4,
                                    px: 0.9,
                                    borderRadius: "6px",
                                    fontSize: 10.5,
                                    fontWeight: 800,
                                    bgcolor: sibling.status === "ACTIVE" ? "#dcfce7" : "#f1f5f9",
                                    color: sibling.status === "ACTIVE" ? "#15803d" : "#64748b",
                                  }}
                                >
                                  {sibling.status}
                                </Box>
                              </Box>
                              <OpenInNew className="go" sx={{ fontSize: 18, color: "#0f766e", opacity: 0, transform: "translateX(-4px)", transition: "all .18s ease" }} />
                            </Box>
                          ))}
                        </Box>
                      ) : (
                        <Box sx={{ textAlign: "center", py: 4, px: 2, borderRadius: "14px", border: "1.5px dashed rgba(13,42,92,0.15)", bgcolor: "#fafbfe" }}>
                          <FamilyRestroom sx={{ fontSize: 48, color: "#94a3b8" }} />
                          <Typography fontWeight={700} color="#334155">
                            {fam ? "No siblings enrolled at this school" : "Not linked to a family yet"}
                          </Typography>
                          <Typography variant="body2" color="text.secondary" sx={{ mb: fam ? 0 : 1.5 }}>
                            {fam ? "Brothers and sisters appear here once they are linked to this family." : "Link this student to an existing family to see brothers and sisters here."}
                          </Typography>
                          {!fam && (
                            <Button
                              variant="contained"
                              size="small"
                              startIcon={<FamilyRestroom />}
                              onClick={() => router.push(`/students/${id}/edit#guardian`)}
                              sx={{ borderRadius: "10px", background: "linear-gradient(120deg, #0f766e, #14b8a6)" }}
                            >
                              Link family
                            </Button>
                          )}
                        </Box>
                      )}
                    </Box>
                  </Paper>
                </Grid>
              </Grid>
            );
          })()}
        </TabPanel>

        {/* App control: app emails and access, messages and alerts to their phones */}
        <TabPanel value={tabValue} index={7}>
          <AppControlPanel kind="student" id={id} name={`${student.firstName} ${student.lastName ?? ""}`.trim()} />
        </TabPanel>

        {/* Receive Payment Dialog */}
        {student && (
          <ReceivePaymentDialog
            open={showPaymentDialog}
            onClose={() => {
              setShowPaymentDialog(false);
              setPaymentVoucher(null);
            }}
            studentId={student.id}
            focusVoucherId={paymentVoucher?.id}
            onSuccess={handlePaymentSuccess}
          />
        )}

        {/* Generate Voucher Dialog */}
        <Dialog
          open={voucherDialogOpen}
          onClose={() => setVoucherDialogOpen(false)}
          maxWidth="sm"
          fullWidth
        >
          <DialogTitle>
            Generate Fee Voucher
            <Typography variant="body2" color="text.secondary">
              for {student.firstName} {student.lastName} (
              {student.registrationNo})
            </Typography>
          </DialogTitle>
          <DialogContent dividers>
            <Grid container spacing={2}>
              <Grid size={6}>
                <FormControl fullWidth size="small">
                  <InputLabel>Month</InputLabel>
                  <Select
                    value={voucherMonth}
                    label="Month"
                    onChange={(e) => setVoucherMonth(e.target.value as number)}
                  >
                    {monthNames.map((name, index) => (
                      <MenuItem key={index} value={index + 1}>
                        {name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="Year"
                  type="number"
                  value={voucherYear}
                  onChange={(e) => setVoucherYear(parseInt(e.target.value))}
                />
              </Grid>
            </Grid>

            <Typography variant="subtitle1" sx={{ mt: 3, mb: 2 }}>
              Fee Items
            </Typography>

            {feeItems.map((item, index) => (
              <Box
                key={index}
                sx={{
                  display: "flex",
                  gap: 2,
                  mb: 2,
                  alignItems: "center",
                }}
              >
                <TextField
                  size="small"
                  label="Description"
                  value={item.description}
                  onChange={(e) =>
                    updateFeeItem(index, "description", e.target.value)
                  }
                  sx={{ flex: 2 }}
                />
                <TextField
                  size="small"
                  label="Amount"
                  type="number"
                  value={item.amount}
                  onChange={(e) =>
                    updateFeeItem(
                      index,
                      "amount",
                      parseFloat(e.target.value) || 0
                    )
                  }
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">Rs.</InputAdornment>
                    ),
                  }}
                  sx={{ flex: 1 }}
                />
                {feeItems.length > 1 && (
                  <IconButton
                    onClick={() => removeFeeItem(index)}
                    color="error"
                    size="small"
                  >
                    <Delete />
                  </IconButton>
                )}
              </Box>
            ))}

            <Button
              startIcon={<Add />}
              onClick={addFeeItem}
              size="small"
              sx={{ mt: 1 }}
            >
              Add Another Fee
            </Button>

            <Divider sx={{ my: 2 }} />

            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Typography variant="h6">Total Amount</Typography>
              <Typography variant="h5" fontWeight="bold" color="primary">
                {formatCurrency(getTotalVoucherAmount())}
              </Typography>
            </Box>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setVoucherDialogOpen(false)}>Cancel</Button>
            <Button
              variant="contained"
              onClick={handleGenerateVoucher}
              disabled={generatingVoucher || getTotalVoucherAmount() === 0}
              startIcon={
                generatingVoucher ? <CircularProgress size={16} /> : <Receipt />
              }
            >
              {generatingVoucher ? "Generating..." : "Generate Voucher"}
            </Button>
          </DialogActions>
        </Dialog>

        {/* Edit Voucher Dialog */}
        <Dialog
          open={editVoucherDialogOpen}
          onClose={() => !savingVoucher && setEditVoucherDialogOpen(false)}
          maxWidth="sm"
          fullWidth
          slotProps={{ paper: { sx: { borderRadius: "20px", overflow: "hidden" } } }}
        >
          {/* Header */}
          <Box
            sx={{
              px: 3,
              py: 2.25,
              color: "white",
              background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 60%, var(--hero-to) 100%)",
              display: "flex",
              alignItems: "center",
              gap: 1.5,
            }}
          >
            <Box sx={{ width: 42, height: 42, borderRadius: "12px", display: "grid", placeItems: "center", bgcolor: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.25)" }}>
              <Receipt />
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontWeight: 800, fontSize: "1.15rem", lineHeight: 1.2 }}>Edit fee voucher</Typography>
              {selectedVoucher && (
                <Typography sx={{ fontSize: 13, opacity: 0.8 }} noWrap>
                  {getVoucherPeriod(selectedVoucher)} · <span style={{ fontFamily: "monospace" }}>{selectedVoucher.voucherNo}</span>
                </Typography>
              )}
            </Box>
            <IconButton onClick={() => setEditVoucherDialogOpen(false)} disabled={savingVoucher} sx={{ color: "white", bgcolor: "rgba(255,255,255,0.1)", "&:hover": { bgcolor: "rgba(255,255,255,0.2)" } }}>
              <Close fontSize="small" />
            </IconButton>
          </Box>

          <DialogContent
            sx={{
              p: 3,
              "& .MuiOutlinedInput-root": { borderRadius: "12px", bgcolor: "#fbfcfe", "&.Mui-focused": { bgcolor: "white" } },
            }}
          >
            {/* Fee items */}
            <Box sx={{ display: "flex", alignItems: "center", mb: 1.25, mt: 1 }}>
              <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: "1px", color: "text.secondary", flex: 1 }}>FEE ITEMS</Typography>
              <Button size="small" startIcon={<Add />} onClick={addEditVoucherItem} disabled={loadingVoucherItems} sx={{ borderRadius: "10px", fontWeight: 700 }}>
                Add item
              </Button>
            </Box>

            {loadingVoucherItems ? (
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, p: 2, borderRadius: "12px", bgcolor: "#f6f8fc" }}>
                <CircularProgress size={18} />
                <Typography variant="body2" color="text.secondary">
                  Loading voucher items...
                </Typography>
              </Box>
            ) : (
              <Stack spacing={1}>
                {editVoucherItems.map((item, index) => (
                  <Box
                    key={index}
                    sx={{
                      display: "flex",
                      gap: 1,
                      alignItems: "center",
                      p: 1,
                      borderRadius: "14px",
                      bgcolor: "#f6f8fc",
                      border: "1px solid rgba(13,42,92,0.06)",
                    }}
                  >
                    <Box sx={{ width: 26, height: 26, borderRadius: "8px", display: "grid", placeItems: "center", bgcolor: "white", color: "#1a4a9c", fontSize: 12, fontWeight: 800, flexShrink: 0 }}>
                      {index + 1}
                    </Box>
                    <TextField
                      size="small"
                      placeholder="Description"
                      value={item.description}
                      onChange={(e) => updateEditVoucherItem(index, "description", e.target.value)}
                      sx={{ flex: 2, minWidth: 0 }}
                    />
                    <TextField
                      size="small"
                      type="number"
                      value={item.amount}
                      onChange={(e) => updateEditVoucherItem(index, "amount", parseFloat(e.target.value) || 0)}
                      slotProps={{ input: { startAdornment: <InputAdornment position="start">Rs</InputAdornment> } }}
                      sx={{ flex: 1, minWidth: 110, "& input": { fontWeight: 700, textAlign: "right" } }}
                    />
                    <IconButton
                      onClick={() => removeEditVoucherItem(index)}
                      size="small"
                      disabled={editVoucherItems.length === 1}
                      sx={{ color: "#dc2626", "&:hover": { bgcolor: "#fee2e2" } }}
                    >
                      <Delete fontSize="small" />
                    </IconButton>
                  </Box>
                ))}
              </Stack>
            )}

            {/* Adjustments */}
            <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: "1px", color: "text.secondary", mt: 3, mb: 1.25 }}>ADJUSTMENTS</Typography>
            <Grid container spacing={1.5}>
              <Grid size={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="Discount"
                  type="number"
                  value={editVoucherDiscount}
                  onChange={(e) => setEditVoucherDiscount(e.target.value)}
                  slotProps={{ input: { startAdornment: <InputAdornment position="start">Rs</InputAdornment> } }}
                />
              </Grid>
              <Grid size={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="Late fee"
                  type="number"
                  value={editVoucherLateFee}
                  onChange={(e) => setEditVoucherLateFee(e.target.value)}
                  slotProps={{ input: { startAdornment: <InputAdornment position="start">Rs</InputAdornment> } }}
                />
              </Grid>
            </Grid>

            {/* Summary */}
            {selectedVoucher &&
              (() => {
                const subtotal = editVoucherItems.reduce((s, i) => s + (i.amount || 0), 0);
                const discount = parseFloat(editVoucherDiscount) || 0;
                const late = parseFloat(editVoucherLateFee) || 0;
                const total = getEditVoucherTotal();
                const due = total - selectedVoucher.paidAmount;
                const line = (label: string, value: string, color?: string) => (
                  <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.5 }}>
                    <Typography variant="body2" color="text.secondary" fontWeight={600}>
                      {label}
                    </Typography>
                    <Typography variant="body2" fontWeight={700} sx={{ color }}>
                      {value}
                    </Typography>
                  </Box>
                );
                return (
                  <Box sx={{ mt: 3, borderRadius: "16px", border: "1px solid rgba(13,42,92,0.1)", overflow: "hidden" }}>
                    <Box sx={{ px: 2, py: 1.25 }}>
                      {line("Fee items", formatCurrency(subtotal))}
                      {selectedVoucher.previousBalance > 0 && line("Previous balance", `+ ${formatCurrency(selectedVoucher.previousBalance)}`, "#b45309")}
                      {late > 0 && line("Late fee", `+ ${formatCurrency(late)}`, "#b45309")}
                      {discount > 0 && line("Discount", `- ${formatCurrency(discount)}`, "#15803d")}
                    </Box>
                    <Box sx={{ px: 2, py: 1.5, display: "flex", alignItems: "center", justifyContent: "space-between", bgcolor: "var(--hero-from)", color: "white" }}>
                      <Box>
                        <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: "1px", opacity: 0.75 }}>NEW TOTAL</Typography>
                        {selectedVoucher.totalAmount !== total && (
                          <Typography sx={{ fontSize: 12, opacity: 0.7 }}>was {formatCurrency(selectedVoucher.totalAmount)}</Typography>
                        )}
                      </Box>
                      <Typography sx={{ fontSize: "1.5rem", fontWeight: 800 }}>{formatCurrency(total)}</Typography>
                    </Box>
                    {selectedVoucher.paidAmount > 0 && (
                      <Box sx={{ px: 2, py: 1.25, display: "flex", justifyContent: "space-between", alignItems: "center", bgcolor: due > 0 ? "#fef2f2" : "#f0fdf4" }}>
                        <Typography variant="body2" fontWeight={600} color="text.secondary">
                          Already paid {formatCurrency(selectedVoucher.paidAmount)}
                        </Typography>
                        <Typography variant="body2" fontWeight={800} sx={{ color: due > 0 ? "#b91c1c" : "#15803d" }}>
                          {due > 0 ? `${formatCurrency(due)} left to pay` : "Fully paid"}
                        </Typography>
                      </Box>
                    )}
                  </Box>
                );
              })()}
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2, borderTop: "1px solid rgba(13,42,92,0.07)" }}>
            <Button onClick={() => setEditVoucherDialogOpen(false)} disabled={savingVoucher} sx={{ borderRadius: "10px" }}>
              Cancel
            </Button>
            <Button
              variant="contained"
              onClick={handleSaveVoucher}
              disabled={savingVoucher || loadingVoucherItems}
              startIcon={savingVoucher ? <CircularProgress size={16} color="inherit" /> : <Save />}
              sx={{ borderRadius: "10px", px: 2.5, fontWeight: 800, background: "linear-gradient(120deg, var(--hero-from), var(--hero-mid))", boxShadow: "0 8px 20px rgba(26,74,156,0.3)" }}
            >
              {savingVoucher ? "Saving..." : "Save changes"}
            </Button>
          </DialogActions>
        </Dialog>

        {/* Opening Balance Dialog */}
        <Dialog
          open={openingBalanceDialogOpen}
          onClose={() => setOpeningBalanceDialogOpen(false)}
          maxWidth="xs"
          fullWidth
        >
          <DialogTitle>
            {student.feeVouchers?.some((v) => v.isOpeningBalance && v.status !== "CANCELLED")
              ? "Edit Opening Balance"
              : "Set Opening Balance"}
            <Typography variant="body2" color="text.secondary">
              for {student.firstName} {student.lastName}
            </Typography>
          </DialogTitle>
          <DialogContent dividers>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Enter the student&apos;s outstanding balance from before they were added to this system.
              This creates a financial ledger entry that is cleared <strong>first</strong> when
              payments are received (FIFO).
            </Typography>
            {(() => {
              const ob = student.feeVouchers?.find((v) => v.isOpeningBalance && v.status !== "CANCELLED");
              return ob ? (
                <Alert severity="info" sx={{ mb: 2 }}>
                  Current opening balance is {formatCurrency(ob.totalAmount)}
                  {ob.paidAmount > 0 ? ` (${formatCurrency(ob.paidAmount)} already received, so it can't go below that)` : ""}.
                  Saving replaces this amount{ob.paidAmount > 0 ? "" : "; enter 0 to remove it"}.
                </Alert>
              ) : null;
            })()}
            <TextField
              label="Opening Balance (Rs.)"
              type="number"
              fullWidth
              value={newOpeningBalance}
              onChange={(e) => setNewOpeningBalance(e.target.value)}
              inputProps={{ min: 0 }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">Rs.</InputAdornment>
                ),
              }}
              helperText={
                student.feeVouchers?.some((v) => v.isOpeningBalance && v.status !== "CANCELLED")
                  ? "The total previous dues (not what is left)"
                  : "Must be greater than 0 to create a ledger entry"
              }
              autoFocus
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpeningBalanceDialogOpen(false)}>Cancel</Button>
            <Button
              variant="contained"
              color="warning"
              onClick={handleSaveOpeningBalance}
              disabled={
                savingOpeningBalance ||
                (parseFloat(newOpeningBalance) || 0) < 0 ||
                ((parseFloat(newOpeningBalance) || 0) <= 0 &&
                  !student.feeVouchers?.some((v) => v.isOpeningBalance && v.status !== "CANCELLED"))
              }
              startIcon={
                savingOpeningBalance ? <CircularProgress size={16} /> : <AccountBalanceWallet />
              }
            >
              {savingOpeningBalance ? "Saving..." : "Save Opening Balance"}
            </Button>
          </DialogActions>
        </Dialog>

        {/* Print View for Remaining Balance - Hidden until printing */}
        {showPrintView && student && (
          <Box
            className="print-only"
            sx={{
              position: "fixed",
              left: "-9999px",
              top: 0,
              "@media print": {
                position: "static",
                left: "auto",
                width: "100%",
                background: "white",
              },
            }}
          >
            <RemainingBalancePrint
              student={{
                registrationNo: student.registrationNo,
                firstName: student.firstName,
                lastName: student.lastName,
                fatherName: student.fatherName,
                class: student.class,
                section: student.section,
                rollNo: student.rollNo,
                feePlan: student.feePlan,
                monthlyFee: student.monthlyFee,
                sessionFee: student.sessionFee,
                sessionName: student.academicYear?.name,
              }}
              vouchers={student.feeVouchers || []}
              totalBalance={totalBalance}
            />
          </Box>
        )}
      </Box>
    </MainLayout>
  );
}
