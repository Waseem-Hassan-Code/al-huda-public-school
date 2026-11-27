import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";
import { logTransaction } from "@/lib/transaction-log";

// POST { date, reason, status? } - Student leaves the school.
// status: TRANSFERRED (default: moved to another school / left), GRADUATED
// (completed studies) or DROPPED_OUT. Records are kept; fee dues stay on the
// student so they can still be collected.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.UPDATE_STUDENT)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  try {
    const { date, reason, status } = await request.json();
    const newStatus = ["TRANSFERRED", "GRADUATED", "DROPPED_OUT"].includes(status) ? status : "TRANSFERRED";
    const student = await prisma.student.findUnique({
      where: { id },
      select: { id: true, status: true, classId: true, sectionId: true, academicYearId: true, registrationNo: true, firstName: true, lastName: true },
    });
    if (!student) return NextResponse.json({ error: "Student not found" }, { status: 404 });

    const leftOn = date ? new Date(date) : new Date();
    const why = String(reason || "Left the school").trim();
    await prisma.$transaction([
      prisma.student.update({
        where: { id },
        data: {
          status: newStatus,
          statusDate: leftOn,
          statusReason: `${why} (${leftOn.toLocaleDateString("en-GB")})`,
          updatedById: session.user.id,
        },
      }),
      prisma.promotionHistory.create({
        data: {
          studentId: id,
          fromClassId: student.classId,
          fromSectionId: student.sectionId,
          toClassId: student.classId ?? "",
          toSectionId: student.sectionId,
          academicYearId: student.academicYearId,
          fromAcademicYearId: student.academicYearId,
          action: newStatus === "GRADUATED" ? "GRADUATED" : "LEFT",
          promotionDate: leftOn,
          remarks: why,
          promotedById: session.user.id,
        },
      }),
    ]);

    await logTransaction({
      action: "STATUS_CHANGE",
      entityType: "STUDENT",
      entityId: id,
      userId: session.user.id,
      details: { registrationNo: student.registrationNo, from: student.status, to: newStatus, reason: why, date: leftOn },
    });
    return NextResponse.json({ success: true, status: newStatus });
  } catch (error) {
    console.error("Student leave error:", error);
    return NextResponse.json({ error: "Failed to update the student" }, { status: 500 });
  }
}
