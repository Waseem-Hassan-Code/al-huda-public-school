"use client";

import { useState, useEffect, use } from "react";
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
import AttendanceCalendar from "@/components/common/AttendanceCalendar";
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
    // Set fee items - we'll load from subtotal since we don't have items in the list
    setEditVoucherItems([
      {
        feeType: "MONTHLY_FEE",
        description: "Monthly Fee",
        amount: voucher.subtotal,
      },
    ]);
    setEditVoucherDialogOpen(true);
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
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, color: "text.secondary" }}>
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
            <Typography variant="body2" fontWeight={700} color="text.primary" noWrap>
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
                sx={{ background: "linear-gradient(120deg, #0d2a5c, #1a4a9c)", borderRadius: "10px 0 0 10px !important" }}
              >
                Edit Student
              </Button>
              <Button
                size="small"
                aria-label="More actions"
                onClick={(e) => setMoreMenu(e.currentTarget)}
                sx={{ background: "#1a4a9c", px: 1, borderRadius: "0 10px 10px 0 !important" }}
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
            background: "linear-gradient(120deg, #0d2a5c 0%, #1a4a9c 55%, #2f6fd1 100%)",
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
          <Grid container spacing={2.5} alignItems="center">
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
            <Grid size={{ xs: 12, md: "grow" }}>
              <Box
                sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}
              >
                <Typography variant="h4" fontWeight={800} sx={{ letterSpacing: "-0.5px" }}>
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
              <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mt: 0.75 }}>
                <EmailIcon sx={{ fontSize: 16, opacity: 0.8 }} />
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
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                    <Typography variant="body2" sx={{ opacity: 0.85 }}>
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
        </Paper>

        {/* Summary Cards */}
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Card
              sx={{
                borderRadius: 2,
                boxShadow: "0 1px 8px rgba(0,0,0,0.07)",
                borderLeft: "4px solid #1a237e",
              }}
            >
              <CardContent sx={{ p: 2.5, "&:last-child": { pb: 2.5 } }}>
                <Typography
                  variant="caption"
                  sx={{
                    color: "text.secondary",
                    fontWeight: 600,
                    letterSpacing: "0.5px",
                    textTransform: "uppercase",
                    display: "block",
                    mb: 0.75,
                  }}
                >
                  Total Invoiced
                </Typography>
                <Typography variant="h5" fontWeight="bold" color="#1a237e">
                  {formatCurrency(totalInvoiced)}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Card
              sx={{
                borderRadius: 2,
                boxShadow: "0 1px 8px rgba(0,0,0,0.07)",
                borderLeft: "4px solid #2e7d32",
              }}
            >
              <CardContent sx={{ p: 2.5, "&:last-child": { pb: 2.5 } }}>
                <Typography
                  variant="caption"
                  sx={{
                    color: "text.secondary",
                    fontWeight: 600,
                    letterSpacing: "0.5px",
                    textTransform: "uppercase",
                    display: "block",
                    mb: 0.75,
                  }}
                >
                  Total Paid
                </Typography>
                <Typography variant="h5" fontWeight="bold" color="success.dark">
                  {formatCurrency(totalPaid)}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Card
              sx={{
                borderRadius: 2,
                boxShadow: "0 1px 8px rgba(0,0,0,0.07)",
                borderLeft: `4px solid ${totalBalance > 0 ? "#c62828" : "#2e7d32"}`,
              }}
            >
              <CardContent sx={{ p: 2.5, "&:last-child": { pb: 2.5 } }}>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    mb: 0.75,
                  }}
                >
                  <Typography
                    variant="caption"
                    sx={{
                      color: "text.secondary",
                      fontWeight: 600,
                      letterSpacing: "0.5px",
                      textTransform: "uppercase",
                    }}
                  >
                    Balance Due
                  </Typography>
                  {totalBalance > 0 && (
                    <Tooltip title="Print Remaining Balance">
                      <IconButton
                        size="small"
                        onClick={handlePrintRemainingBalance}
                        sx={{ color: "primary.main", p: 0.25 }}
                      >
                        <Print sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Tooltip>
                  )}
                </Box>
                <Typography
                  variant="h5"
                  fontWeight="bold"
                  color={totalBalance > 0 ? "error.dark" : "success.dark"}
                >
                  {formatCurrency(totalBalance)}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Card
              sx={{
                borderRadius: 2,
                boxShadow: "0 1px 8px rgba(0,0,0,0.07)",
                borderLeft: "4px solid #5c6bc0",
              }}
            >
              <CardContent sx={{ p: 2.5, "&:last-child": { pb: 2.5 } }}>
                <Typography
                  variant="caption"
                  sx={{
                    color: "text.secondary",
                    fontWeight: 600,
                    letterSpacing: "0.5px",
                    textTransform: "uppercase",
                    display: "block",
                    mb: 0.75,
                  }}
                >
                  Enrollment Status
                </Typography>
                <Chip
                  label={student.status}
                  color={getStatusColor(student.status) as any}
                  sx={{
                    fontWeight: 700,
                    fontSize: "0.75rem",
                    letterSpacing: "0.3px",
                    height: 28,
                  }}
                />
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Action Buttons */}
        <Box sx={{ display: "flex", gap: 1.5, mb: 3, flexWrap: "wrap" }}>
          <Button
            variant="contained"
            color="success"
            startIcon={<PaymentIcon />}
            onClick={() => {
              setPaymentVoucher(null);
              setShowPaymentDialog(true);
            }}
            disabled={totalBalance <= 0}
            size="medium"
            sx={{ px: 2.5, background: "linear-gradient(120deg, #1b5e20, #2e7d32)", boxShadow: "0 8px 20px rgba(46,125,50,0.28)" }}
          >
            Receive Payment
          </Button>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => setVoucherDialogOpen(true)}
            sx={{ px: 2.5, background: "linear-gradient(120deg, #0d2a5c, #1a4a9c)", boxShadow: "0 8px 20px rgba(26,74,156,0.28)" }}
            size="medium"
          >
            Generate Voucher
          </Button>
          <Button
            variant="outlined"
            color="warning"
            startIcon={<AccountBalanceWallet />}
            onClick={openOpeningBalanceDialog}
            size="medium"
          >
            {student.feeVouchers?.some((v) => v.isOpeningBalance && v.status !== "CANCELLED")
              ? "Edit Opening Balance"
              : "Set Opening Balance"}
          </Button>
        </Box>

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
                background: "linear-gradient(120deg, #0d2a5c, #1a4a9c)",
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
          </Tabs>
        </Paper>

        {/* Ledger Tab */}
        <TabPanel value={tabValue} index={0}>
          <Paper sx={{ p: 3, borderRadius: 3 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mb: 2 }}>
              <Typography variant="h6" sx={{ color: "#1a237e", flex: 1 }}>
                Account Ledger
              </Typography>
              <Chip label={`Charged ${formatCurrency(totalInvoiced)}`} variant="outlined" />
              <Chip label={`Paid ${formatCurrency(totalPaid)}`} color="success" variant="outlined" />
              <Chip
                label={`Balance ${formatCurrency(totalBalance)}`}
                color={totalBalance > 0 ? "error" : "success"}
              />
              <Button
                size="small"
                variant="contained"
                color="success"
                startIcon={<PaymentIcon />}
                disabled={totalBalance <= 0}
                onClick={() => {
                  setPaymentVoucher(null);
                  setShowPaymentDialog(true);
                }}
              >
                Receive
              </Button>
              <Button size="small" variant="outlined" startIcon={<Print />} onClick={handlePrintRemainingBalance}>
                Print statement
              </Button>
            </Box>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: "bold" }}>Date</TableCell>
                    <TableCell sx={{ fontWeight: "bold" }}>Reference</TableCell>
                    <TableCell sx={{ fontWeight: "bold" }}>
                      Description
                    </TableCell>
                    <TableCell sx={{ fontWeight: "bold" }} align="right">
                      Debit
                    </TableCell>
                    <TableCell sx={{ fontWeight: "bold" }} align="right">
                      Credit
                    </TableCell>
                    <TableCell sx={{ fontWeight: "bold" }} align="right">
                      Balance
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {ledgerData.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} align="center">
                        No transactions yet
                      </TableCell>
                    </TableRow>
                  ) : (
                    ledgerData.map((entry, index) => (
                      <TableRow key={index} hover>
                        <TableCell>
                          {entry.date.getTime() === 0 ? "-" : entry.date.toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={entry.reference}
                            size="small"
                            color={
                              entry.type === "VOUCHER" ? "primary" : "success"
                            }
                            variant="outlined"
                            clickable
                            onClick={() => router.push(entry.link)}
                          />
                        </TableCell>
                        <TableCell>{entry.description}</TableCell>
                        <TableCell align="right">
                          {entry.debit > 0 ? formatCurrency(entry.debit) : "-"}
                        </TableCell>
                        <TableCell align="right" sx={{ color: "success.main" }}>
                          {entry.credit > 0
                            ? formatCurrency(entry.credit)
                            : "-"}
                        </TableCell>
                        <TableCell
                          align="right"
                          sx={{
                            fontWeight: "bold",
                            color:
                              entry.balance > 0 ? "error.main" : "success.main",
                          }}
                        >
                          {formatCurrency(entry.balance)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </TabPanel>

        {/* Fee Vouchers Tab */}
        <TabPanel value={tabValue} index={1}>
          <Paper sx={{ p: 3, borderRadius: 3 }}>
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                mb: 2,
              }}
            >
              <Typography variant="h6" sx={{ color: "#1a237e" }}>
                Fee Vouchers
              </Typography>
              <Button
                variant="contained"
                startIcon={<Add />}
                onClick={() => setVoucherDialogOpen(true)}
                sx={{ bgcolor: "#1a237e" }}
              >
                Generate New Voucher
              </Button>
            </Box>

            {student.feeVouchers && student.feeVouchers.length > 0 ? (
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: "bold" }}>
                        Voucher #
                      </TableCell>
                      <TableCell sx={{ fontWeight: "bold" }}>Period</TableCell>
                      <TableCell sx={{ fontWeight: "bold" }}>
                        Due Date
                      </TableCell>
                      <TableCell sx={{ fontWeight: "bold" }} align="right">
                        Total
                      </TableCell>
                      <TableCell sx={{ fontWeight: "bold" }} align="right">
                        Paid
                      </TableCell>
                      <TableCell sx={{ fontWeight: "bold" }} align="right">
                        Balance
                      </TableCell>
                      <TableCell sx={{ fontWeight: "bold" }}>Status</TableCell>
                      <TableCell sx={{ fontWeight: "bold" }} align="center">
                        Actions
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {student.feeVouchers.map((voucher) => (
                      <TableRow key={voucher.id} hover>
                        <TableCell>
                          <Typography fontWeight={500}>
                            {voucher.voucherNo}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          {getVoucherPeriod(voucher)}
                        </TableCell>
                        <TableCell>{formatDate(voucher.dueDate)}</TableCell>
                        <TableCell align="right">
                          {formatCurrency(voucher.totalAmount)}
                        </TableCell>
                        <TableCell align="right" sx={{ color: "success.main" }}>
                          {formatCurrency(voucher.paidAmount)}
                        </TableCell>
                        <TableCell
                          align="right"
                          sx={{
                            color:
                              voucher.balanceDue > 0
                                ? "error.main"
                                : "success.main",
                            fontWeight: 500,
                          }}
                        >
                          {formatCurrency(voucher.balanceDue)}
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={voucher.status}
                            size="small"
                            color={getVoucherStatusColor(voucher.status) as any}
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Box
                            sx={{
                              display: "flex",
                              gap: 1,
                              justifyContent: "center",
                            }}
                          >
                            {voucher.status !== "PAID" &&
                              voucher.status !== "CANCELLED" && (
                                <Tooltip title="Receive Payment">
                                  <IconButton
                                    size="small"
                                    color="success"
                                    onClick={() =>
                                      handleReceivePayment(voucher)
                                    }
                                  >
                                    <PaymentIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              )}
                            {canEditVoucher(voucher.status) && (
                              <Tooltip title="Edit Voucher">
                                <IconButton
                                  size="small"
                                  onClick={() => handleOpenEditVoucher(voucher)}
                                  color="primary"
                                >
                                  <Edit fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            )}
                          </Box>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : (
              <Box sx={{ textAlign: "center", py: 5 }}>
                <Receipt sx={{ fontSize: 60, color: "text.disabled", mb: 2 }} />
                <Typography color="text.secondary">
                  No fee vouchers found
                </Typography>
                <Button
                  variant="outlined"
                  startIcon={<Add />}
                  onClick={() => setVoucherDialogOpen(true)}
                  sx={{ mt: 2 }}
                >
                  Generate First Voucher
                </Button>
              </Box>
            )}
          </Paper>
        </TabPanel>

        {/* Payments Tab */}
        <TabPanel value={tabValue} index={2}>
          <Paper sx={{ p: 3, borderRadius: 3 }}>
            <Typography variant="h6" gutterBottom sx={{ color: "#1a237e" }}>
              Payment History
            </Typography>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: "bold" }}>Receipt #</TableCell>
                    <TableCell sx={{ fontWeight: "bold" }}>Date</TableCell>
                    <TableCell sx={{ fontWeight: "bold" }}>Voucher</TableCell>
                    <TableCell sx={{ fontWeight: "bold" }}>Method</TableCell>
                    <TableCell sx={{ fontWeight: "bold" }} align="right">
                      Amount
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {student.feeVouchers?.flatMap((v) =>
                    (v.payments || []).map((payment) => (
                      <TableRow key={payment.id} hover>
                        <TableCell>
                          <Typography fontWeight={500}>
                            {payment.receiptNo}
                          </Typography>
                        </TableCell>
                        <TableCell>{formatDate(payment.paymentDate)}</TableCell>
                        <TableCell>
                          <Chip
                            label={v.voucherNo}
                            size="small"
                            color="primary"
                            variant="outlined"
                          />
                        </TableCell>
                        <TableCell>{payment.paymentMethod}</TableCell>
                        <TableCell
                          align="right"
                          sx={{ color: "success.main", fontWeight: 500 }}
                        >
                          {formatCurrency(payment.amount)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                  {(!student.feeVouchers ||
                    student.feeVouchers.every(
                      (v) => !v.payments || v.payments.length === 0
                    )) && (
                    <TableRow>
                      <TableCell colSpan={5} align="center">
                        No payments yet
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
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
                    accent="linear-gradient(120deg, #0d2a5c, #2f6fd1)"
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
          <Paper sx={{ p: 3, borderRadius: 3 }}>
            <Typography variant="h6" sx={{ mb: 2, color: "#1a237e" }}>
              Attendance Calendar
            </Typography>
            <AttendanceCalendar attendance={student.attendance || []} />
          </Paper>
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
          <Grid container spacing={3}>
            {/* Parent / Guardian Info */}
            <Grid size={{ xs: 12, md: 5 }}>
              <Paper sx={{ p: 3, borderRadius: 3 }}>
                <Typography
                  variant="h6"
                  gutterBottom
                  sx={{ display: "flex", alignItems: "center", gap: 1, color: "#1a237e" }}
                >
                  <Person color="primary" /> Parent / Guardian
                </Typography>
                <Divider sx={{ mb: 2 }} />

                {student.parent ? (
                  <Grid container spacing={2}>
                    <Grid size={12}>
                      <Typography variant="caption" color="text.secondary">
                        Full Name
                      </Typography>
                      <Typography variant="body1" fontWeight={500}>
                        {student.parent.name}
                      </Typography>
                    </Grid>
                    {student.parent.cnic && (
                      <Grid size={12}>
                        <Typography variant="caption" color="text.secondary">
                          CNIC
                        </Typography>
                        <Typography variant="body1">{student.parent.cnic}</Typography>
                      </Grid>
                    )}
                    <Grid size={6}>
                      <Typography variant="caption" color="text.secondary">
                        Phone
                      </Typography>
                      <Typography variant="body1">{student.parent.phone}</Typography>
                    </Grid>
                    {student.parent.whatsapp && (
                      <Grid size={6}>
                        <Typography variant="caption" color="text.secondary">
                          WhatsApp
                        </Typography>
                        <Typography variant="body1">{student.parent.whatsapp}</Typography>
                      </Grid>
                    )}
                    {student.parent.email && (
                      <Grid size={12}>
                        <Typography variant="caption" color="text.secondary">
                          Email
                        </Typography>
                        <Typography variant="body1">{student.parent.email}</Typography>
                      </Grid>
                    )}
                    {student.parent.occupation && (
                      <Grid size={6}>
                        <Typography variant="caption" color="text.secondary">
                          Occupation
                        </Typography>
                        <Typography variant="body1">{student.parent.occupation}</Typography>
                      </Grid>
                    )}
                    {student.parent.address && (
                      <Grid size={12}>
                        <Typography variant="caption" color="text.secondary">
                          Address
                        </Typography>
                        <Typography variant="body1">
                          {student.parent.address}
                          {student.parent.city ? `, ${student.parent.city}` : ""}
                        </Typography>
                      </Grid>
                    )}
                  </Grid>
                ) : (
                  // Legacy fallback — no Parent record yet, show guardian fields from Student
                  <Grid container spacing={2}>
                    <Grid size={12}>
                      <Typography variant="caption" color="text.secondary">
                        Guardian Name
                      </Typography>
                      <Typography variant="body1" fontWeight={500}>
                        {student.guardianName || "N/A"}
                      </Typography>
                    </Grid>
                    <Grid size={6}>
                      <Typography variant="caption" color="text.secondary">
                        Relationship
                      </Typography>
                      <Typography variant="body1">{student.guardianRelation || "N/A"}</Typography>
                    </Grid>
                    {student.guardianCnic && (
                      <Grid size={6}>
                        <Typography variant="caption" color="text.secondary">
                          CNIC
                        </Typography>
                        <Typography variant="body1">{student.guardianCnic}</Typography>
                      </Grid>
                    )}
                    <Grid size={6}>
                      <Typography variant="caption" color="text.secondary">
                        Phone
                      </Typography>
                      <Typography variant="body1">{student.guardianPhone || "N/A"}</Typography>
                    </Grid>
                    {student.guardianEmail && (
                      <Grid size={6}>
                        <Typography variant="caption" color="text.secondary">
                          Email
                        </Typography>
                        <Typography variant="body1">{student.guardianEmail}</Typography>
                      </Grid>
                    )}
                    <Grid size={12}>
                      <Box
                        sx={{
                          mt: 1,
                          p: 1.5,
                          bgcolor: "warning.50",
                          border: "1px solid",
                          borderColor: "warning.200",
                          borderRadius: 1,
                        }}
                      >
                        <Typography variant="caption" color="warning.dark">
                          Family link not established. Sibling detection requires guardian CNIC
                          to be matched via the parents table.
                        </Typography>
                      </Box>
                    </Grid>
                  </Grid>
                )}
              </Paper>
            </Grid>

            {/* Siblings */}
            <Grid size={{ xs: 12, md: 7 }}>
              <Paper sx={{ p: 3, borderRadius: 3 }}>
                <Typography
                  variant="h6"
                  gutterBottom
                  sx={{ display: "flex", alignItems: "center", gap: 1, color: "#1a237e" }}
                >
                  <FamilyRestroom color="primary" /> Siblings
                  {student.parent && student.parent.students.length > 0 && (
                    <Chip
                      label={student.parent.students.length}
                      size="small"
                      color="primary"
                      sx={{ ml: 1 }}
                    />
                  )}
                </Typography>
                <Divider sx={{ mb: 2 }} />

                {student.parent && student.parent.students.length > 0 ? (
                  <Stack spacing={2}>
                    {student.parent.students.map((sibling) => (
                      <Box
                        key={sibling.id}
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          gap: 2,
                          p: 2,
                          border: "1px solid",
                          borderColor: "divider",
                          borderRadius: 2,
                          "&:hover": { bgcolor: "action.hover" },
                        }}
                      >
                        <Avatar
                          src={sibling.photo ?? undefined}
                          sx={{ width: 48, height: 48, bgcolor: "primary.light" }}
                        >
                          {sibling.firstName[0]}
                          {sibling.lastName[0]}
                        </Avatar>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="body1" fontWeight={500} noWrap>
                            {sibling.firstName} {sibling.lastName}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {sibling.registrationNo}
                            {sibling.class
                              ? ` · ${sibling.class.name}${sibling.section ? " – " + sibling.section.name : ""}`
                              : ""}
                          </Typography>
                        </Box>
                        <Chip
                          label={sibling.status}
                          size="small"
                          color={sibling.status === "ACTIVE" ? "success" : "default"}
                          sx={{ mr: 1 }}
                        />
                        <Tooltip title="View Profile">
                          <IconButton
                            size="small"
                            onClick={() => router.push(`/students/${sibling.id}`)}
                          >
                            <OpenInNew fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    ))}
                  </Stack>
                ) : (
                  <Box sx={{ textAlign: "center", py: 5 }}>
                    <FamilyRestroom sx={{ fontSize: 56, color: "text.disabled", mb: 1 }} />
                    <Typography color="text.secondary">
                      {student.parent
                        ? "No siblings enrolled at this school"
                        : "Sibling data unavailable — family record not linked"}
                    </Typography>
                  </Box>
                )}
              </Paper>
            </Grid>
          </Grid>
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
          onClose={() => setEditVoucherDialogOpen(false)}
          maxWidth="sm"
          fullWidth
        >
          <DialogTitle>
            Edit Fee Voucher
            {selectedVoucher && (
              <Typography variant="body2" color="text.secondary">
                {selectedVoucher.voucherNo} -{" "}
                {getVoucherPeriod(selectedVoucher)}
              </Typography>
            )}
          </DialogTitle>
          <DialogContent dividers>
            <Typography variant="subtitle2" sx={{ mb: 2 }}>
              Fee Items
            </Typography>

            {editVoucherItems.map((item, index) => (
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
                    updateEditVoucherItem(index, "description", e.target.value)
                  }
                  sx={{ flex: 2 }}
                />
                <TextField
                  size="small"
                  label="Amount"
                  type="number"
                  value={item.amount}
                  onChange={(e) =>
                    updateEditVoucherItem(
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
                {editVoucherItems.length > 1 && (
                  <IconButton
                    onClick={() => removeEditVoucherItem(index)}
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
              onClick={addEditVoucherItem}
              size="small"
              sx={{ mb: 3 }}
            >
              Add Fee Item
            </Button>

            <Divider sx={{ my: 2 }} />

            <Grid container spacing={2}>
              <Grid size={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="Discount"
                  type="number"
                  value={editVoucherDiscount}
                  onChange={(e) => setEditVoucherDiscount(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">Rs.</InputAdornment>
                    ),
                  }}
                />
              </Grid>
              <Grid size={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="Late Fee"
                  type="number"
                  value={editVoucherLateFee}
                  onChange={(e) => setEditVoucherLateFee(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">Rs.</InputAdornment>
                    ),
                  }}
                />
              </Grid>
            </Grid>

            {selectedVoucher && selectedVoucher.previousBalance > 0 && (
              <Box
                sx={{
                  mt: 2,
                  p: 1.5,
                  bgcolor: "warning.light",
                  borderRadius: 1,
                }}
              >
                <Typography variant="body2">
                  Previous Balance:{" "}
                  {formatCurrency(selectedVoucher.previousBalance)}
                </Typography>
              </Box>
            )}

            <Divider sx={{ my: 2 }} />

            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Typography variant="h6">New Total</Typography>
              <Typography variant="h5" fontWeight="bold" color="primary">
                {formatCurrency(getEditVoucherTotal())}
              </Typography>
            </Box>

            {selectedVoucher && selectedVoucher.paidAmount > 0 && (
              <Box
                sx={{
                  mt: 2,
                  p: 1.5,
                  bgcolor: "success.light",
                  borderRadius: 1,
                }}
              >
                <Typography variant="body2">
                  Already Paid: {formatCurrency(selectedVoucher.paidAmount)}
                </Typography>
                <Typography variant="body2" fontWeight="bold">
                  New Balance Due:{" "}
                  {formatCurrency(
                    getEditVoucherTotal() - selectedVoucher.paidAmount
                  )}
                </Typography>
              </Box>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setEditVoucherDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="contained"
              onClick={handleSaveVoucher}
              disabled={savingVoucher}
              startIcon={
                savingVoucher ? <CircularProgress size={16} /> : <Save />
              }
            >
              {savingVoucher ? "Saving..." : "Save Changes"}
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
