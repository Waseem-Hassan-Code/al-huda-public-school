import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";
import { logTransaction } from "@/lib/transaction-log";
import {
  createSessionFeeVoucher,
  creditSessionVoucher,
  dropSessionMonthlyTuition,
  getSessionMonthlyTuition,
  resolveSession,
} from "@/lib/session-fee";
import { SESSION_FEE_MONTH } from "@/lib/fee-utils";

// GET - Monthly tuition already charged this session (shown before switching a
// student to the session plan, so the user can drop it or keep it).
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.VIEW_FEES)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const academicYear = await resolveSession(null);
  if (!academicYear) return NextResponse.json({ academicYear: null, monthly: null, sessionVoucher: null });

  const [monthly, sessionVoucher] = await Promise.all([
    getSessionMonthlyTuition(id, academicYear),
    prisma.feeVoucher.findFirst({
      where: { studentId: id, month: SESSION_FEE_MONTH, year: new Date(academicYear.startDate).getFullYear() },
      select: { id: true, voucherNo: true, totalAmount: true, balanceDue: true },
    }),
  ]);
  return NextResponse.json({
    academicYear: { id: academicYear.id, name: academicYear.name },
    monthly,
    sessionVoucher,
  });
}

// POST - Apply the switch to the session plan for this session.
// Body: { monthlyTuition: "keep" | "drop", creditPaid?: boolean, createVoucher?: boolean, amount? }
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.CREATE_FEE_VOUCHER)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;

  try {
    const body = await request.json();
    const drop = body.monthlyTuition === "drop";
    const academicYear = await resolveSession(null);
    if (!academicYear) {
      return NextResponse.json({ error: "No active session. Set one up on the Academic Sessions page." }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const monthly = await getSessionMonthlyTuition(id, academicYear, tx);
      const dropped = drop ? await dropSessionMonthlyTuition(tx, monthly, academicYear.name) : 0;

      let voucher: { status: string; voucherId?: string; voucherNo?: string; amount?: number } | null = null;
      if (body.createVoucher !== false) {
        voucher = await createSessionFeeVoucher({
          studentId: id,
          academicYear,
          createdById: session.user.id,
          amount: body.amount !== undefined ? parseFloat(body.amount) : undefined,
          force: true,
          tx,
        });
      }

      let credited = 0;
      if (drop && body.creditPaid && monthly.paidTuition > 0) {
        const target =
          voucher?.voucherId ??
          (
            await tx.feeVoucher.findFirst({
              where: { studentId: id, month: SESSION_FEE_MONTH, year: new Date(academicYear.startDate).getFullYear() },
              select: { id: true },
            })
          )?.id;
        // Only credit a voucher created now (an existing one may already include it)
        if (target && voucher?.status === "created") credited = await creditSessionVoucher(tx, target, monthly.paidTuition);
      }
      return { dropped, credited, voucher };
    });

    await logTransaction({
      action: "FEE_GENERATED",
      entityType: "FEE",
      entityId: id,
      userId: session.user.id,
      details: {
        type: "PLAN_SWITCH_TO_SESSION",
        session: academicYear.name,
        monthlyTuition: drop ? "drop" : "keep",
        droppedTuition: result.dropped,
        creditedPaidTuition: result.credited,
        voucher: result.voucher,
      },
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Plan switch POST Error:", error);
    return NextResponse.json({ error: "Failed to apply the fee plan change" }, { status: 500 });
  }
}
