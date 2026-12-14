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
      {value === index && <Box sx={{ py: 3 }}>{children}</Box>}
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
      setTimeout(() => {
        setShowPrintView(false);
      }, 100);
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
      <Box sx={{ p: 3 }}>
        {/* Header */}
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            mb: 3,
          }}
        >
          <Box>
            <Button
              startIcon={<ArrowBack />}
              onClick={() => router.push("/students")}
              sx={{ mb: 1 }}
            >
              Back to Students
            </Button>
            <Typography variant="h4" fontWeight="bold">
              Student Profile
            </Typography>
          </Box>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            {student.email && (
              <Button
                variant="outlined"
                color={mobileIdentityExists ? "success" : "primary"}
                startIcon={
                  provisioningAccess ? (
                    <CircularProgress size={18} color="inherit" />
                  ) : (
                    <PhoneAndroid />
                  )
                }
                onClick={handleProvisionMobileAccess}
                disabled={provisioningAccess || mobileIdentityExists === null}
              >
                {mobileIdentityExists
                  ? "Update Mobile Access"
                  : "Enable Mobile Access"}
              </Button>
            )}
            <Button
              variant="outlined"
              startIcon={<Print />}
              onClick={() => window.print()}
            >
              Print
            </Button>
            <Button
              variant="outlined"
              startIcon={<Print />}
              onClick={() => router.push(`/students/${id}/admission-form`)}
            >
              Admission Form
            </Button>
            <Button
              variant="outlined"
              startIcon={<CertificateIcon />}
              onClick={() => router.push(`/students/certificates/character?students=${id}`)}
            >
              Character Certificate
            </Button>
            <Button
              variant="outlined"
              startIcon={<CertificateIcon />}
              onClick={() => router.push(`/students/certificates?students=${id}`)}
            >
              Certificates
            </Button>
            {can(Permission.PROMOTE_STUDENT) && student.status === "ACTIVE" && (
              <Button variant="outlined" color="success" startIcon={<PromoteIcon />} onClick={() => setProgressDialog("promote")}>
                Promote / Graduate
              </Button>
            )}
            {can(Permission.UPDATE_STUDENT) && student.status === "ACTIVE" && (
              <Button variant="outlined" color="error" startIcon={<LeaveIcon />} onClick={() => setProgressDialog("leave")}>
                Leaving School
              </Button>
            )}
            <Button
              variant="contained"
              startIcon={<Edit />}
              onClick={() => router.push(`/students/${id}/edit`)}
            >
              Edit Student
            </Button>
            {can(Permission.UPDATE_STUDENT) &&
              (student.status === "INACTIVE" ? (
                <Button
                  variant="outlined"
                  color="success"
                  startIcon={<UnarchiveIcon />}
                  onClick={() => setLifecycleMode("restore")}
                >
                  Restore
                </Button>
              ) : (
                <Button
                  variant="outlined"
                  color="warning"
                  startIcon={<ArchiveIcon />}
                  onClick={() => setLifecycleMode("archive")}
                >
                  Archive
                </Button>
              ))}
            {can(Permission.DELETE_STUDENT) && (
              <Button
                variant="outlined"
                color="error"
                startIcon={<DeleteForeverIcon />}
                onClick={() => setLifecycleMode("delete")}
              >
                Delete
              </Button>
            )}
          </Box>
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
          sx={{
            p: 3,
            mb: 3,
            background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
            color: "white",
          }}
        >
          <Grid container spacing={3} alignItems="center">
            <Grid size={{ xs: 12, md: 3 }}>
              <Box sx={{ textAlign: "center" }}>
                {editingPhoto ? (
                  <Box>
                    <ImageUpload
                      value={tempPhoto}
                      onChange={handlePhotoChange}
                      type="student"
                      size={150}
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
                        width: 150,
                        height: 150,
                        fontSize: "3rem",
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
            <Grid size={{ xs: 12, md: 5 }}>
              <Box
                sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}
              >
                <Typography variant="h4" fontWeight="bold">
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
            <Grid size={{ xs: 12, md: 4 }}>
              <Card
                sx={{
                  bgcolor: "rgba(255,255,255,0.15)",
                  backdropFilter: "blur(10px)",
                }}
              >
                <CardContent>
                  <Typography
                    variant="subtitle2"
                    sx={{ color: "rgba(255,255,255,0.8)", mb: 1 }}
                  >
                    Monthly Tuition Fee
                  </Typography>
                  {editingFee ? (
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <TextField
                        value={tempFee}
                        onChange={(e) => setTempFee(e.target.value)}
                        type="number"
                        size="small"
                        InputProps={{
                          startAdornment: (
                            <InputAdornment position="start">
                              Rs.
                            </InputAdornment>
                          ),
                        }}
                        sx={{
                          bgcolor: "white",
                          borderRadius: 1,
                          "& .MuiOutlinedInput-root": { borderRadius: 1 },
                        }}
                      />
                      <IconButton
                        onClick={saveMonthlyFee}
                        disabled={savingFee}
                        sx={{
                          bgcolor: "success.main",
                          color: "white",
                          "&:hover": { bgcolor: "success.dark" },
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
                          bgcolor: "error.main",
                          color: "white",
                          "&:hover": { bgcolor: "error.dark" },
                        }}
                        size="small"
                      >
                        <Close />
                      </IconButton>
                    </Box>
                  ) : (
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <Typography variant="h4" fontWeight="bold">
                        {formatCurrency(student.monthlyFee || 0)}
                      </Typography>
                      <Tooltip title="Edit Monthly Fee">
                        <IconButton
                          onClick={() => setEditingFee(true)}
                          size="small"
                          sx={{ color: "rgba(255,255,255,0.8)" }}
                        >
                          <Edit fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  )}
                  <Button
                    variant="contained"
                    size="small"
                    startIcon={<Receipt />}
                    onClick={handleOpenVoucherDialog}
                    sx={{
                      mt: 2,
                      bgcolor: "white",
                      color: "primary.main",
                      "&:hover": { bgcolor: "grey.100" },
                    }}
                  >
                    Generate Voucher
                  </Button>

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
                      <Box sx={{ mt: 2, pt: 2, borderTop: "1px solid rgba(255,255,255,0.3)" }}>
                        <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.75)", display: "block", mb: 0.5 }}>
                          Fee plan
                        </Typography>
                        <Typography variant="body1" fontWeight={600}>
                          {onSessionPlan
                            ? `Per session: ${formatCurrency(student.sessionFee || 0)}`
                            : "Monthly"}
                        </Typography>
                        {onSessionPlan && (
                          <Typography variant="caption" sx={{ opacity: 0.8, display: "block" }}>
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
                            sx={{ color: "white", borderColor: "rgba(255,255,255,0.6)" }}
                          >
                            Change fee plan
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
                    <Box sx={{ mt: 2, pt: 2, borderTop: "1px solid rgba(255,255,255,0.3)" }}>
                      <Typography
                        variant="caption"
                        sx={{ color: "rgba(255,255,255,0.75)", display: "block", mb: 0.5 }}
                      >
                        Opening Balance
                      </Typography>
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
                </CardContent>
              </Card>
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
          >
            Receive Payment
          </Button>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => setVoucherDialogOpen(true)}
            sx={{ bgcolor: "#1a237e", "&:hover": { bgcolor: "#283593" } }}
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
        <Paper sx={{ mb: 3, borderRadius: 3 }}>
          <Tabs
            value={tabValue}
            onChange={(_, v) => setTabValue(v)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              "& .MuiTab-root": { fontWeight: 600 },
              "& .Mui-selected": { color: "#1a237e" },
              "& .MuiTabs-indicator": { bgcolor: "#1a237e" },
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
            <Tab label="Attendance" />
            <Tab label="Results" />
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
          <Grid container spacing={3}>
            {/* Personal Details */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Paper sx={{ p: 3, height: "100%", borderRadius: 3 }}>
                <Typography
                  variant="h6"
                  gutterBottom
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    color: "#1a237e",
                  }}
                >
                  <Person color="primary" /> Personal Details
                </Typography>
                <Divider sx={{ mb: 2 }} />
                <Grid container spacing={2}>
                  <Grid size={6}>
                    <Typography variant="caption" color="text.secondary">
                      Full Name
                    </Typography>
                    <Typography variant="body1">
                      {student.firstName} {student.lastName}
                    </Typography>
                  </Grid>
                  <Grid size={6}>
                    <Typography variant="caption" color="text.secondary">
                      Father Name
                    </Typography>
                    <Typography variant="body1">
                      {student.fatherName}
                    </Typography>
                  </Grid>
                  <Grid size={6}>
                    <Typography variant="caption" color="text.secondary">
                      Date of Birth
                    </Typography>
                    <Typography variant="body1">
                      {formatDate(student.dateOfBirth)}
                    </Typography>
                  </Grid>
                  <Grid size={6}>
                    <Typography variant="caption" color="text.secondary">
                      Gender
                    </Typography>
                    <Typography variant="body1">{student.gender}</Typography>
                  </Grid>
                  <Grid size={6}>
                    <Typography variant="caption" color="text.secondary">
                      Religion
                    </Typography>
                    <Typography variant="body1">{student.religion}</Typography>
                  </Grid>
                  <Grid size={6}>
                    <Typography variant="caption" color="text.secondary">
                      Nationality
                    </Typography>
                    <Typography variant="body1">
                      {student.nationality}
                    </Typography>
                  </Grid>
                </Grid>
              </Paper>
            </Grid>

            {/* Contact Details */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Paper sx={{ p: 3, height: "100%", borderRadius: 3 }}>
                <Typography
                  variant="h6"
                  gutterBottom
                  sx={{ display: "flex", alignItems: "center", gap: 1, color: "#1a237e" }}
                >
                  <Phone color="primary" /> Contact Details
                </Typography>
                <Divider sx={{ mb: 2 }} />
                <Grid container spacing={2}>
                  <Grid size={6}>
                    <Typography variant="caption" color="text.secondary">
                      Phone
                    </Typography>
                    <Typography variant="body1">
                      {student.phone || "N/A"}
                    </Typography>
                  </Grid>
                  <Grid size={6}>
                    <Typography variant="caption" color="text.secondary">
                      Official Email
                    </Typography>
                    <Box sx={{ mt: 0.5 }}>
                      {student.email ? (
                        <Chip 
                          label={student.email} 
                          size="small" 
                          color="primary" 
                          variant="outlined"
                          onClick={() => {
                            navigator.clipboard.writeText(student.email || "");
                            toast.success("Email copied to clipboard");
                          }}
                          sx={{ cursor: "pointer" }}
                        />
                      ) : (
                        <Typography variant="body1">N/A</Typography>
                      )}
                    </Box>
                  </Grid>
                  <Grid size={12}>
                    <Typography variant="caption" color="text.secondary">
                      Address
                    </Typography>
                    <Typography variant="body1">{student.address}</Typography>
                  </Grid>
                  <Grid size={6}>
                    <Typography variant="caption" color="text.secondary">
                      City
                    </Typography>
                    <Typography variant="body1">{student.city}</Typography>
                  </Grid>
                </Grid>
              </Paper>
            </Grid>

            {/* Guardian Details */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Paper sx={{ p: 3, borderRadius: 3 }}>
                <Typography
                  variant="h6"
                  gutterBottom
                  sx={{ display: "flex", alignItems: "center", gap: 1, color: "#1a237e" }}
                >
                  <Person color="primary" /> Guardian Details
                  <Tooltip title="Edit guardian details">
                    <IconButton
                      size="small"
                      sx={{ ml: "auto" }}
                      onClick={() => router.push(`/students/${id}/edit#guardian`)}
                    >
                      <Edit fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Typography>
                <Divider sx={{ mb: 2 }} />
                <Grid container spacing={2}>
                  <Grid size={6}>
                    <Typography variant="caption" color="text.secondary">
                      Guardian Name
                    </Typography>
                    <Typography variant="body1">
                      {student.guardianName}
                    </Typography>
                  </Grid>
                  <Grid size={6}>
                    <Typography variant="caption" color="text.secondary">
                      Relationship
                    </Typography>
                    <Typography variant="body1">
                      {student.guardianRelation}
                    </Typography>
                  </Grid>
                  <Grid size={6}>
                    <Typography variant="caption" color="text.secondary">
                      Phone
                    </Typography>
                    <Typography variant="body1">
                      {student.guardianPhone}
                    </Typography>
                  </Grid>
                  <Grid size={6}>
                    <Typography variant="caption" color="text.secondary">
                      WhatsApp
                    </Typography>
                    <Typography variant="body1">
                      {student.guardianWhatsapp || student.guardianPhone}
                    </Typography>
                  </Grid>
                </Grid>
              </Paper>
            </Grid>

            {/* Admission Details */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Paper sx={{ p: 3, borderRadius: 3 }}>
                <Typography
                  variant="h6"
                  gutterBottom
                  sx={{ display: "flex", alignItems: "center", gap: 1, color: "#1a237e" }}
                >
                  <CalendarMonth color="primary" /> Admission Details
                </Typography>
                <Divider sx={{ mb: 2 }} />
                <Grid container spacing={2}>
                  <Grid size={6}>
                    <Typography variant="caption" color="text.secondary">
                      Admission Type
                    </Typography>
                    <Typography variant="body1">
                      {student.admissionType}
                    </Typography>
                  </Grid>
                  <Grid size={6}>
                    <Typography variant="caption" color="text.secondary">
                      Admission Date
                    </Typography>
                    <Typography variant="body1">
                      {formatDate(student.admissionDate)}
                    </Typography>
                  </Grid>
                </Grid>
              </Paper>
            </Grid>
          </Grid>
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
