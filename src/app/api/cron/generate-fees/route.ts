import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { MULTI_SCHOOL } from "@/lib/tenant";
import { getNextSequenceValue } from "@/lib/sequences";
import { logTransaction } from "@/lib/transaction-log";
import { getSystemUserId } from "@/lib/system-user";
import { FeeStatus, FeeType } from "@prisma/client";

// This endpoint is meant to be called by a CRON job on the 1st of each month
// It generates fee vouchers for all active students

export async function POST(request: NextRequest) {
  // The online app for every school does not run timed jobs: each school's
  // desktop app makes its own monthly vouchers, and they arrive here by sync.
  if (MULTI_SCHOOL) {
    return NextResponse.json({ success: true, skipped: true, needsGeneration: false, message: "Monthly vouchers are made by the school's desktop app" });
  }

  try {
    // Verify the request is from an authorized source (CRON secret)
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();
    const targetMonth = now.getMonth() + 1; // 1-12
    const targetYear = now.getFullYear();
    const dueDate = new Date(targetYear, targetMonth - 1, 10); // Due on 10th

    const systemUserId = await getSystemUserId();

    console.log(
      `[CRON] Starting automatic fee voucher generation for ${targetMonth}/${targetYear}`
    );

    // Get current academic year
    const academicYear = await prisma.academicYear.findFirst({
      where: { isCurrent: true },
    });

    if (!academicYear) {
      return NextResponse.json(
        { error: "No active academic year found" },
        { status: 400 }
      );
    }

    // Get all active students with their class info
    const students = await prisma.student.findMany({
      where: { status: "ACTIVE", feePlan: { not: "SESSION" } },
      include: {
        class: true,
        section: true,
      },
    });

    console.log(`[CRON] Found ${students.length} active students`);

    // Automatic vouchers carry ONLY the student's own monthly fee. Other fees
    // (transport, lab, exam, ...) are never added automatically: the office adds
    // them by hand to the students who should pay them.

    let created = 0;
    let skipped = 0;
    let errors = 0;

    for (const student of students) {
      try {
        // No fee voucher for the month a student was admitted in: their
        // first monthly voucher comes the next month.
        const admitted = student.admissionDate ? new Date(student.admissionDate) : null;
        if (admitted && admitted.getMonth() + 1 === targetMonth && admitted.getFullYear() === targetYear) {
          skipped++;
          continue;
        }

        // Check if voucher already exists
        const existingVoucher = await prisma.feeVoucher.findFirst({
          where: {
            studentId: student.id,
            month: targetMonth,
            year: targetYear,
          },
        });

        if (existingVoucher) {
          skipped++;
          continue;
        }

        // Students on the per-session plan pay tuition through their session
        // fee voucher; they are left out of monthly generation entirely (see the query above)
        const monthlyTuition = student.feePlan === "SESSION" ? 0 : student.monthlyFee || 0;

        if (monthlyTuition <= 0) {
          skipped++;
          continue;
        }

        // Calculate total amount
        const totalAmount = monthlyTuition;
        const feeItems: {
          feeType: FeeType;
          description: string;
          amount: number;
        }[] = [];

        if (monthlyTuition > 0) {
          feeItems.push({
            feeType: FeeType.MONTHLY_FEE,
            description: `Monthly Fee - ${targetMonth}/${targetYear}`,
            amount: monthlyTuition,
          });
        }


        // Compute previousBalance as sum of ALL existing unpaid/partial/overdue
        // vouchers — stored for display only, NOT added to this voucher's balanceDue.
        // Each voucher is responsible for its own month's fee only; the FIFO payment
        // allocator handles clearing older dues automatically.
        const [unpaidVouchers, lastVoucher] = await Promise.all([
          prisma.feeVoucher.findMany({
            where: {
              studentId: student.id,
              status: { in: [FeeStatus.UNPAID, FeeStatus.PARTIAL, FeeStatus.OVERDUE] },
            },
            select: { balanceDue: true },
          }),
          prisma.feeVoucher.findFirst({
            where: { studentId: student.id },
            orderBy: { createdAt: "desc" },
            select: { id: true },
          }),
        ]);

        const previousBalance = unpaidVouchers.reduce((s, v) => s + v.balanceDue, 0);

        // Generate voucher number
        const voucherNo = await getNextSequenceValue("VOUCHER");

        // Create voucher with fee items.
        // totalAmount = THIS month's fee only (no compounding of prior balances).
        const voucher = await prisma.feeVoucher.create({
          data: {
            voucherNo,
            studentId: student.id,
            month: targetMonth,
            year: targetYear,
            dueDate,
            subtotal: totalAmount,
            previousBalance,        // display reference
            totalAmount,            // this month only
            paidAmount: 0,
            balanceDue: totalAmount, // this month only
            status: FeeStatus.UNPAID,
            isAutoGenerated: true,
            createdById: systemUserId,
            feeItems: {
              create: feeItems,
            },
            previousVoucherId: lastVoucher?.id,
          },
        });

        // Log transaction
        await logTransaction({
          action: "CREATE",
          entityType: "FeeVoucher",
          entityId: voucher.id,
          userId: systemUserId,
          details: {
            voucherNo,
            studentId: student.id,
            amount: voucher.totalAmount,
            source: "CRON_JOB",
          },
        });

        created++;
      } catch (err) {
        console.error(
          `[CRON] Error generating voucher for student ${student.id}:`,
          err
        );
        errors++;
      }
    }

    // Update vouchers that are past due date to OVERDUE status
    const overdueCount = await prisma.feeVoucher.updateMany({
      where: {
        status: FeeStatus.UNPAID,
        dueDate: { lt: now },
      },
      data: {
        status: FeeStatus.OVERDUE,
      },
    });

    console.log(
      `[CRON] Completed. Created: ${created}, Skipped: ${skipped}, Errors: ${errors}, Marked Overdue: ${overdueCount.count}`
    );

    return NextResponse.json({
      success: true,
      message: `Fee voucher generation completed`,
      stats: {
        month: targetMonth,
        year: targetYear,
        totalStudents: students.length,
        vouchersCreated: created,
        skipped,
        errors,
        markedOverdue: overdueCount.count,
      },
    });
  } catch (error) {
    console.error("[CRON] Fee voucher generation failed:", error);
    return NextResponse.json(
      { error: "Fee voucher generation failed" },
      { status: 500 }
    );
  }
}

// GET endpoint to check CRON job status
export async function GET() {
  // The online app for every school does not run timed jobs: each school's
  // desktop app makes its own monthly vouchers, and they arrive here by sync.
  if (MULTI_SCHOOL) {
    return NextResponse.json({ success: true, skipped: true, needsGeneration: false, message: "Monthly vouchers are made by the school's desktop app" });
  }

  try {
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();

    // Get statistics
    const [totalActive, vouchersThisMonth, pendingVouchers, overdueVouchers] =
      await Promise.all([
        prisma.student.count({ where: { status: "ACTIVE", feePlan: { not: "SESSION" } } }),
        prisma.feeVoucher.count({
          where: { month: currentMonth, year: currentYear },
        }),
        prisma.feeVoucher.count({ where: { status: FeeStatus.UNPAID } }),
        prisma.feeVoucher.count({ where: { status: FeeStatus.OVERDUE } }),
      ]);

    return NextResponse.json({
      status: "operational",
      currentMonth,
      currentYear,
      stats: {
        activeStudents: totalActive,
        vouchersGeneratedThisMonth: vouchersThisMonth,
        pendingVouchers,
        overdueVouchers,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to get status" },
      { status: 500 }
    );
  }
}
