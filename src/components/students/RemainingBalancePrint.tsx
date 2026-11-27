"use client";

// Short fee statement (80 mm thermal, #remaining-balance-print): one table with
// older dues rolled into "Total dues up to <last month>", this month's fee,
// any current session fee, and the total payable.

import { PrintFooter, PrintHeader, PrintRow, PrintSheet, PrintTable } from "@/components/print/PrintBlocks";
import { isOutstanding, isSessionFeeVoucher, monthYearLabel, periodLabel, rs, round2 } from "@/lib/fee-utils";

interface FeeVoucher {
  id: string;
  voucherNo: string;
  month: number;
  year: number;
  isOpeningBalance?: boolean;
  isSessionFee?: boolean;
  subtotal: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  dueDate: string;
  status: string;
  payments?: { receiptNo: string; receiptGroup?: string | null; amount: number; paymentDate: string }[];
}

interface Student {
  registrationNo: string;
  firstName: string;
  lastName: string;
  fatherName?: string;
  class?: { name: string };
  section?: { name: string };
  rollNo?: string | null;
  feePlan?: string;
  monthlyFee?: number;
  sessionFee?: number;
  sessionName?: string | null;
}

interface RemainingBalancePrintProps {
  student: Student;
  vouchers: FeeVoucher[];
  totalBalance: number;
}

export default function RemainingBalancePrint({ student, vouchers }: RemainingBalancePrintProps) {
  const now = new Date();
  const thisMonth = now.getMonth() + 1;
  const thisYear = now.getFullYear();

  const due = vouchers.filter((v) => isOutstanding(v.status) && v.balanceDue > 0);
  const isThisMonth = (v: FeeVoucher) => v.month === thisMonth && v.year === thisYear;
  // Session fee still running (due date not passed): shown on its own line
  const isCurrentSession = (v: FeeVoucher) => isSessionFeeVoucher(v) && new Date(v.dueDate) >= now;

  const current = due.filter(isThisMonth);
  const sessions = due.filter(isCurrentSession);
  const older = due.filter((v) => !isThisMonth(v) && !isCurrentSession(v));

  const sum = (list: FeeVoucher[]) => round2(list.reduce((s, v) => s + v.balanceDue, 0));
  const olderTotal = sum(older);
  const currentTotal = sum(current);
  const total = round2(olderTotal + currentTotal + sum(sessions));

  const rows: PrintRow[] = [];
  if (olderTotal > 0) rows.push({ label: "Previous balance", value: rs(olderTotal) });
  if (currentTotal > 0) rows.push({ label: `${monthYearLabel(now)} fee`, value: rs(currentTotal) });
  for (const v of sessions) {
    rows.push({ label: `${periodLabel(v)} (due up to ${monthYearLabel(v.dueDate)})`, value: rs(v.balanceDue) });
  }
  // Most recent payment (one counter transaction = one receipt group)
  const receipts = new Map<string, { amount: number; date: string }>();
  for (const v of vouchers) {
    for (const p of v.payments ?? []) {
      const key = p.receiptGroup || p.receiptNo;
      const r = receipts.get(key) ?? { amount: 0, date: p.paymentDate };
      r.amount = round2(r.amount + p.amount);
      receipts.set(key, r);
    }
  }
  const last = [...receipts.entries()]
    .filter(([, r]) => r.amount > 0)
    .sort((a, b) => new Date(b[1].date).getTime() - new Date(a[1].date).getTime())[0];
  const fmt = (d: string | Date) => new Date(d).toLocaleDateString("en-PK", { day: "2-digit", month: "short", year: "numeric" });

  rows.push(
    total > 0
      ? { label: "TOTAL PAYABLE", value: rs(total), total: true }
      : { label: "No dues. Thank you!", value: rs(0), total: true }
  );

  return (
    <PrintSheet id="remaining-balance-print">
      <PrintHeader
        title="FEE STATEMENT"
        subtitle={now.toLocaleDateString("en-PK", { day: "2-digit", month: "short", year: "numeric" })}
      />
      <PrintTable
        rows={[
          { label: "Student", value: `${student.firstName} ${student.lastName}` },
          { label: "Reg #", value: student.registrationNo },
          ...(student.fatherName ? [{ label: "Father", value: student.fatherName }] : []),
          {
            label: "Class",
            value: `${student.class?.name ?? "-"}${student.section ? ` - ${student.section.name}` : ""}${
              student.rollNo ? ` (Roll ${student.rollNo})` : ""
            }`,
          },
          ...(student.sessionName ? [{ label: "Session", value: student.sessionName }] : []),
          student.feePlan === "SESSION"
            ? { label: "Fee plan", value: `Session ${rs(student.sessionFee ?? 0)}` }
            : { label: "Monthly fee", value: rs(student.monthlyFee ?? 0) },
        ]}
      />
      <PrintTable header={["Description", "Amount"]} rows={rows} />
      {last && (
        <PrintTable
          rows={[{ label: `Last paid (${fmt(last[1].date)})`, value: rs(last[1].amount) }]}
        />
      )}
      <PrintFooter>
        Please pay at the school office. Thank you!
        <br />
        For any query, please contact the school administration.
        <br />
        Printed {fmt(now)}, {now.toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" })}
      </PrintFooter>
    </PrintSheet>
  );
}
