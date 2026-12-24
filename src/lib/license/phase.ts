import { DEFAULT_GRACE_DAYS, DUE_SOON_DAYS, addDays, daysBetween, today } from "./config";

/** A school's licence as stored in Firestore (licenses/{installId}). */
export interface License {
  id: string;
  status: "PENDING" | "ACTIVE" | "REJECTED" | "SUSPENDED";
  schoolName: string;
  city?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  students?: number;
  requestedAt?: string;
  approvedAt?: string;
  /** Last day covered by payments, YYYY-MM-DD */
  paidUntil?: string;
  monthlyFee?: number;
  graceDays?: number;
  notes?: string;
  rejectReason?: string;
  lastPaymentAt?: string;
  lastPaymentAmount?: number;
  totalPaid?: number;
  lastSeenAt?: string;
  appVersion?: string;
}

export type Phase =
  | "unregistered" // never asked for access
  | "pending" // asked, waiting for approval
  | "rejected"
  | "active"
  | "due" // active, paid-until date is close
  | "grace" // paid-until date passed, still working
  | "readonly"; // not paid after the grace days, or locked by the super admin

export interface PhaseInfo {
  phase: Phase;
  paidUntil: string | null;
  /** Last day before read-only */
  graceUntil: string | null;
  /** Days left until paid-until (negative = days overdue) */
  daysLeft: number | null;
}

export function phaseOf(lic: License | null, on = today()): PhaseInfo {
  const none = { paidUntil: null, graceUntil: null, daysLeft: null };
  if (!lic) return { phase: "unregistered", ...none };
  if (lic.status === "PENDING") return { phase: "pending", ...none };
  if (lic.status === "REJECTED") return { phase: "rejected", ...none };
  const paidUntil = lic.paidUntil ?? null;
  const graceUntil = paidUntil ? addDays(paidUntil, lic.graceDays ?? DEFAULT_GRACE_DAYS) : null;
  const daysLeft = paidUntil ? daysBetween(on, paidUntil) : null;
  const base = { paidUntil, graceUntil, daysLeft };
  if (lic.status === "SUSPENDED") return { phase: "readonly", ...base };
  if (!paidUntil) return { phase: "active", ...base }; // approved without a date: free until one is set
  if (on <= paidUntil) return { phase: daysLeft! <= DUE_SOON_DAYS ? "due" : "active", ...base };
  if (on <= graceUntil!) return { phase: "grace", ...base };
  return { phase: "readonly", ...base };
}

/** Phases in which nothing may be added or changed. */
export const isLocked = (p: Phase) => p === "readonly";
/** Phases in which the app cannot be used at all (no approved licence). */
export const isBlocked = (p: Phase) => p === "unregistered" || p === "pending" || p === "rejected";
