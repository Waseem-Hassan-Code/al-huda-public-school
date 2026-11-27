// Session fee vouchers: one voucher per student per session for students on
// the "per session" fee plan (feePlan = "SESSION").
//
// - Stored as month 13 of the session's start year (unique per student/session).
// - Payable from the start of the session; due date = last day of the session
//   (shown as "Due up to Mar 2027"), so it isn't overdue during the year.
// - Parents can pay in advance, in parts, or at the end. Anything unpaid stays on
//   the voucher and shows as arrears on the next session's voucher.

import { FeeStatus, FeeType, Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { getNextSequenceValue } from "./sequences";
import { round2, SESSION_FEE_MONTH, sessionYearsLabel } from "./fee-utils";

export interface SessionFeeResult {
  studentId: string;
  status: "created" | "exists" | "no_fee" | "not_session_plan" | "not_found";
  voucherId?: string;
  voucherNo?: string;
  amount?: number;
}

type Tx = Prisma.TransactionClient;

/**
 * Creates the session fee voucher for one student (inside an existing
 * transaction when `tx` is given). `amount` overrides the student's sessionFee.
 */
export async function createSessionFeeVoucher(params: {
  studentId: string;
  academicYear: { id: string; name: string; startDate: Date; endDate: Date };
  createdById: string;
  amount?: number;
  /** Create even if the student is on the monthly plan (explicit single-student action) */
  force?: boolean;
  tx?: Tx;
}): Promise<SessionFeeResult> {
  const db = params.tx ?? prisma;
  const { studentId, academicYear } = params;
  const startYear = new Date(academicYear.startDate).getFullYear();

  const student = await db.student.findUnique({
    where: { id: studentId },
    select: { id: true, feePlan: true, sessionFee: true },
  });
  if (!student) return { studentId, status: "not_found" };
  if (student.feePlan !== "SESSION" && !params.force) return { studentId, status: "not_session_plan" };

  const existing = await db.feeVoucher.findFirst({
    where: { studentId, month: SESSION_FEE_MONTH, year: startYear },
    select: { id: true, voucherNo: true, totalAmount: true },
  });
  if (existing) {
    return { studentId, status: "exists", voucherId: existing.id, voucherNo: existing.voucherNo, amount: existing.totalAmount };
  }

  const amount = round2(params.amount ?? student.sessionFee ?? 0);
  if (!(amount > 0)) return { studentId, status: "no_fee" };

  const voucherNo = await getNextSequenceValue("VOUCHER");
  const years = sessionYearsLabel(startYear);
  const voucher = await db.feeVoucher.create({
    data: {
      voucherNo,
      studentId,
      month: SESSION_FEE_MONTH,
      year: startYear,
      isSessionFee: true,
      academicYearId: academicYear.id,
      // Payable from the start of the session (or today if created later)
      issueDate: new Date(Math.max(Date.now(), new Date(academicYear.startDate).getTime())),
      dueDate: new Date(academicYear.endDate),
      subtotal: amount,
      totalAmount: amount,
      balanceDue: amount,
      paidAmount: 0,
      status: FeeStatus.UNPAID,
      remarks: `Session fee for ${academicYear.name}`,
      createdById: params.createdById,
      feeItems: {
        create: [
          {
            feeType: FeeType.OTHER,
            description: `Session Fee ${years} (whole session)`,
            amount,
          },
        ],
      },
    },
    select: { id: true, voucherNo: true },
  });

  return { studentId, status: "created", voucherId: voucher.id, voucherNo: voucher.voucherNo, amount };
}

/** Session to use: the given one, or the active session. */
export async function resolveSession(academicYearId?: string | null) {
  return academicYearId
    ? prisma.academicYear.findUnique({ where: { id: academicYearId } })
    : prisma.academicYear.findFirst({ where: { isCurrent: true } });
}

// ---------------------------------------------------------------------------
// Switching a student from monthly to the session plan
//
// Monthly vouchers already issued in this session still carry monthly tuition
// (MONTHLY_FEE items). When the session fee also covers those months, that
// tuition would be charged twice, so the user decides:
//   keep: leave the monthly vouchers as they are (session fee is added on top)
//   drop: write off the unpaid tuition on them (other items such as transport
//         stay payable). Tuition already paid can also be credited against the
//         session fee.
// Nothing is deleted: the write-off is recorded as a discount with a remark.
// ---------------------------------------------------------------------------

export interface SessionMonthlyTuition {
  vouchers: {
    id: string;
    voucherNo: string;
    month: number;
    year: number;
    tuition: number;
    paidAmount: number;
    balanceDue: number;
    status: string;
    /** Unpaid tuition that "drop" writes off */
    unpaidTuition: number;
    /** Tuition already paid (can be credited to the session fee) */
    paidTuition: number;
  }[];
  unpaidTuition: number;
  paidTuition: number;
}

const monthIndex = (year: number, month: number) => year * 12 + (month - 1);

/** This session's monthly vouchers that carry tuition. */
export async function getSessionMonthlyTuition(
  studentId: string,
  academicYear: { startDate: Date; endDate: Date },
  tx?: Tx
): Promise<SessionMonthlyTuition> {
  const db = tx ?? prisma;
  const start = new Date(academicYear.startDate);
  const end = new Date(academicYear.endDate);
  const from = monthIndex(start.getFullYear(), start.getMonth() + 1);
  const to = monthIndex(end.getFullYear(), end.getMonth() + 1);

  const rows = await db.feeVoucher.findMany({
    where: {
      studentId,
      isOpeningBalance: false,
      isSessionFee: false,
      month: { gte: 1, lte: 12 },
      year: { gte: start.getFullYear(), lte: end.getFullYear() },
      status: { notIn: [FeeStatus.CANCELLED, FeeStatus.WAIVED] },
    },
    select: {
      id: true,
      voucherNo: true,
      month: true,
      year: true,
      paidAmount: true,
      balanceDue: true,
      status: true,
      feeItems: { where: { feeType: FeeType.MONTHLY_FEE }, select: { amount: true } },
    },
    orderBy: [{ year: "asc" }, { month: "asc" }],
  });

  const vouchers = rows
    .filter((v) => {
      const i = monthIndex(v.year, v.month);
      return i >= from && i <= to;
    })
    .map(({ feeItems, ...v }) => {
      const tuition = round2(feeItems.reduce((s, i) => s + i.amount, 0));
      const paidTuition = round2(Math.min(v.paidAmount, tuition));
      const unpaidTuition = round2(Math.min(v.balanceDue, Math.max(0, tuition - paidTuition)));
      return { ...v, tuition, paidTuition, unpaidTuition };
    })
    .filter((v) => v.tuition > 0);

  return {
    vouchers,
    unpaidTuition: round2(vouchers.reduce((s, v) => s + v.unpaidTuition, 0)),
    paidTuition: round2(vouchers.reduce((s, v) => s + v.paidTuition, 0)),
  };
}

/** Writes off the unpaid monthly tuition of this session's monthly vouchers. */
export async function dropSessionMonthlyTuition(
  tx: Tx,
  summary: SessionMonthlyTuition,
  sessionName: string
): Promise<number> {
  let dropped = 0;
  for (const v of summary.vouchers) {
    if (v.unpaidTuition <= 0) continue;
    const current = await tx.feeVoucher.findUnique({
      where: { id: v.id },
      select: { discount: true, totalAmount: true, balanceDue: true, paidAmount: true, remarks: true },
    });
    if (!current) continue;
    const cut = round2(Math.min(v.unpaidTuition, current.balanceDue));
    if (cut <= 0) continue;
    const balanceDue = round2(current.balanceDue - cut);
    await tx.feeVoucher.update({
      where: { id: v.id },
      data: {
        discount: round2((current.discount || 0) + cut),
        totalAmount: round2(current.totalAmount - cut),
        balanceDue,
        ...(balanceDue <= 0 ? { status: current.paidAmount > 0 ? FeeStatus.PAID : FeeStatus.CANCELLED } : {}),
        remarks: [current.remarks, `Tuition Rs. ${cut.toLocaleString()} dropped: covered by the ${sessionName} session fee`]
          .filter(Boolean)
          .join(" · "),
      },
    });
    dropped = round2(dropped + cut);
  }
  return dropped;
}

/** Credits tuition already paid this session against the session fee voucher. */
export async function creditSessionVoucher(tx: Tx, voucherId: string, credit: number): Promise<number> {
  const v = await tx.feeVoucher.findUnique({
    where: { id: voucherId },
    select: { discount: true, totalAmount: true, balanceDue: true, paidAmount: true, remarks: true },
  });
  if (!v) return 0;
  const c = round2(Math.min(credit, v.balanceDue));
  if (c <= 0) return 0;
  const balanceDue = round2(v.balanceDue - c);
  await tx.feeVoucher.update({
    where: { id: voucherId },
    data: {
      discount: round2((v.discount || 0) + c),
      totalAmount: round2(v.totalAmount - c),
      balanceDue,
      ...(balanceDue <= 0 ? { status: FeeStatus.PAID } : {}),
      remarks: [v.remarks, `Less Rs. ${c.toLocaleString()} monthly tuition already paid this session`]
        .filter(Boolean)
        .join(" · "),
    },
  });
  return c;
}
