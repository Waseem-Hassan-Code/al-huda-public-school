import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";
import { logTransaction } from "@/lib/transaction-log";

// POST { action: "PROMOTE" | "RETAIN" | "GRADUATE", toAcademicYearId?, toClassId?, toSectionId? }
// One student from the profile page.
//  PROMOTE: into another class, in a new session (if given) or the same one.
//  RETAIN: same class, moved into the new session.
//  GRADUATE: finished school (status GRADUATED).
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.PROMOTE_STUDENT)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;

  try {
    const { action, toAcademicYearId, toClassId, toSectionId } = await request.json();
    if (!["PROMOTE", "RETAIN", "GRADUATE"].includes(action)) {
      return NextResponse.json({ error: "Choose promote, retain or graduate" }, { status: 400 });
    }
    const student = await prisma.student.findUnique({
      where: { id },
      select: { id: true, status: true, classId: true, sectionId: true, academicYearId: true, registrationNo: true },
    });
    if (!student) return NextResponse.json({ error: "Student not found" }, { status: 404 });
    if (student.status !== "ACTIVE") return NextResponse.json({ error: "Only active students can be promoted" }, { status: 400 });

    const targetSession = toAcademicYearId && toAcademicYearId !== student.academicYearId ? String(toAcademicYearId) : student.academicYearId;
    if (targetSession !== student.academicYearId) {
      const s = await prisma.academicYear.findUnique({ where: { id: targetSession }, select: { isActive: true, name: true } });
      if (!s) return NextResponse.json({ error: "Session not found" }, { status: 404 });
      if (!s.isActive) return NextResponse.json({ error: `Session ${s.name} is closed` }, { status: 400 });
    }

    let label = "";
    if (action === "GRADUATE") {
      await prisma.$transaction([
        prisma.student.update({
          where: { id },
          data: { status: "GRADUATED", statusDate: new Date(), statusReason: "Graduated", updatedById: session.user.id },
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
            action: "GRADUATED",
            promotedById: session.user.id,
          },
        }),
      ]);
      label = "graduated";
    } else {
      if (action === "RETAIN" && targetSession === student.academicYearId) {
        return NextResponse.json({ error: "Choose the new session to keep the student in the same class" }, { status: 400 });
      }
      const newClassId = action === "PROMOTE" ? String(toClassId || "") : student.classId;
      if (!newClassId) return NextResponse.json({ error: "Choose the class" }, { status: 400 });
      const cls = await prisma.class.findUnique({ where: { id: newClassId }, select: { id: true, sections: { select: { id: true } } } });
      if (!cls) return NextResponse.json({ error: "Class not found" }, { status: 404 });
      const newSectionId =
        toSectionId && cls.sections.some((s) => s.id === toSectionId)
          ? String(toSectionId)
          : action === "RETAIN"
            ? student.sectionId
            : cls.sections.length === 1
              ? cls.sections[0].id
              : null;
      const count = await prisma.student.count({ where: { classId: newClassId, academicYearId: targetSession, id: { not: id } } });

      await prisma.$transaction([
        prisma.student.update({
          where: { id },
          data: {
            classId: newClassId,
            sectionId: newSectionId,
            academicYearId: targetSession,
            rollNo: String(count + 1).padStart(3, "0"),
            updatedById: session.user.id,
          },
        }),
        prisma.promotionHistory.create({
          data: {
            studentId: id,
            fromClassId: student.classId,
            fromSectionId: student.sectionId,
            toClassId: newClassId,
            toSectionId: newSectionId,
            academicYearId: targetSession,
            fromAcademicYearId: student.academicYearId,
            action: action === "PROMOTE" ? "PROMOTED" : "RETAINED",
            promotedById: session.user.id,
          },
        }),
      ]);
      label = action === "PROMOTE" ? "promoted" : "kept in the same class";
    }

    await logTransaction({
      action: "PROMOTE",
      entityType: "STUDENT",
      entityId: id,
      userId: session.user.id,
      details: { registrationNo: student.registrationNo, action, toAcademicYearId: targetSession, toClassId },
    });
    return NextResponse.json({ success: true, message: `Student ${label}` });
  } catch (error) {
    console.error("Student promote error:", error);
    return NextResponse.json({ error: "Failed to update the student" }, { status: 500 });
  }
}
