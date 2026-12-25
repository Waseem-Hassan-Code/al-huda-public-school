import { requestBrand } from "@/lib/web-brand-server";
import { withSchoolCode } from "@/lib/web-brand";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";
import { logTransaction } from "@/lib/transaction-log";

const CODES: Record<string, string> = { leaving: "SLC", character: "CC", birth: "BC" };

// POST { type, studentIds, issue? }
// Returns the details printed on certificates for these students. With
// issue: true it also assigns certificate numbers (AHPS/SLC/2026/0001) and logs
// that the certificates were issued.
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.VIEW_STUDENTS)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const { type, studentIds, issue, title } = await request.json();
    const ids: string[] = Array.isArray(studentIds) ? studentIds.slice(0, 1000) : [];
    if (!type || ids.length === 0) return NextResponse.json({ error: "Choose at least one student" }, { status: 400 });

    const rows = await prisma.student.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        registrationNo: true,
        rollNo: true,
        firstName: true,
        lastName: true,
        fatherName: true,
        motherName: true,
        cnic: true,
        religion: true,
        nationality: true,
        address: true,
        city: true,
        gender: true,
        dateOfBirth: true,
        admissionDate: true,
        previousClass: true,
        class: { select: { name: true } },
        section: { select: { name: true } },
        academicYear: { select: { name: true } },
        promotionHistory: { orderBy: { promotionDate: "asc" }, take: 1, select: { fromClassId: true } },
        feeVouchers: {
          where: { status: { in: ["UNPAID", "PARTIAL", "OVERDUE"] }, balanceDue: { gt: 0 } },
          select: { balanceDue: true },
        },
      },
    });

    const firstClassIds = [...new Set(rows.map((r) => r.promotionHistory[0]?.fromClassId).filter(Boolean))] as string[];
    const firstClasses = firstClassIds.length
      ? await prisma.class.findMany({ where: { id: { in: firstClassIds } }, select: { id: true, name: true } })
      : [];
    const className = new Map(firstClasses.map((c) => [c.id, c.name]));

    // Keep the order the user selected
    const byId = new Map(rows.map((r) => [r.id, r]));
    const students = ids
      .map((id) => byId.get(id))
      .filter((r): r is NonNullable<typeof r> => !!r)
      .map((r) => ({
        id: r.id,
        registrationNo: r.registrationNo,
        rollNo: r.rollNo,
        firstName: r.firstName,
        lastName: r.lastName,
        fatherName: r.fatherName,
        motherName: r.motherName,
        cnic: r.cnic,
        religion: r.religion,
        nationality: r.nationality,
        address: [r.address, r.city].filter(Boolean).join(", "),
        gender: r.gender,
        dateOfBirth: r.dateOfBirth,
        admissionDate: r.admissionDate,
        previousClass: r.previousClass,
        className: r.class?.name ?? null,
        sectionName: r.section?.name ?? null,
        admittedClass: (r.promotionHistory[0]?.fromClassId && className.get(r.promotionHistory[0].fromClassId)) || r.class?.name || null,
        sessionName: r.academicYear?.name ?? null,
        outstanding: r.feeVouchers.reduce((s, v) => s + v.balanceDue, 0),
      }));

    let numbers: Record<string, string> | undefined;
    if (issue) {
      const code = CODES[type] ?? "AW";
      const seq = await prisma.sequence.upsert({
        where: { id: `certificate-${code}` },
        update: { value: { increment: students.length } },
        create: { id: `certificate-${code}`, value: students.length, prefix: code },
      });
      const year = new Date().getFullYear();
      const first = seq.value - students.length + 1;
      const schoolCode = (await requestBrand()).code;
      numbers = Object.fromEntries(
        students.map((s, i) => [s.id, withSchoolCode(`AHPS/${code}/${year}/${String(first + i).padStart(4, "0")}`, schoolCode)])
      );
      await logTransaction({
        action: "CREATE",
        entityType: "STUDENT",
        entityId: students[0].id,
        userId: session.user.id,
        details: {
          type: "CERTIFICATE_ISSUED",
          certificate: title || type,
          count: students.length,
          issued: students.map((s) => ({ registrationNo: s.registrationNo, name: `${s.firstName} ${s.lastName}`.trim(), number: numbers![s.id] })),
        },
      });
    }

    return NextResponse.json({ students, numbers });
  } catch (error) {
    console.error("Certificates POST Error:", error);
    return NextResponse.json({ error: "Failed to prepare certificates" }, { status: 500 });
  }
}
