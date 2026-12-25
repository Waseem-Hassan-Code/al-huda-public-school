// One exam group: publish or unpublish the results of all its classes, rename it, or delete it.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";
import { logTransaction } from "@/lib/transaction-log";
import { syncStudentMarksToFirebase } from "@/lib/firebase";

const whereFor = (key: string) => (key.startsWith("single:") ? { id: key.slice(7) } : { groupId: key });

async function pushResults(examIds: string[]) {
  try {
    const marks = await prisma.studentMark.findMany({
      where: { examId: { in: examIds } },
      include: { subject: true, exam: true },
    });
    await syncStudentMarksToFirebase(
      marks.map((m: any) => ({
        studentId: m.studentId,
        examId: m.examId,
        examName: m.exam.name,
        subjectId: m.subjectId,
        subjectName: m.subject?.name || "",
        classId: m.exam.classId,
        marksObtained: m.marksObtained ?? 0,
        totalMarks: m.totalMarks ?? m.exam.totalMarks,
        grade: m.grade || "",
        isAbsent: m.isAbsent ?? false,
        examDate: m.exam.examDate ? new Date(m.exam.examDate).toISOString().split("T")[0] : null,
      }))
    );
  } catch (err) {
    console.error("Firebase results publish failed (non-critical):", err);
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { key } = await params;
  const body = await request.json();
  const where = whereFor(decodeURIComponent(key));
  try {
    if (typeof body.publish === "boolean") {
      if (!hasPermission(session.user.role, Permission.PUBLISH_RESULTS)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      const ids: string[] = Array.isArray(body.examIds) && body.examIds.length ? body.examIds : [];
      const exams = await prisma.exam.findMany({ where: { ...where, ...(ids.length ? { id: { in: ids } } : {}) }, select: { id: true, isPublished: true } });
      await prisma.exam.updateMany({ where: { id: { in: exams.map((e) => e.id) } }, data: { isPublished: body.publish } });
      const newly = exams.filter((e) => body.publish && !e.isPublished).map((e) => e.id);
      if (newly.length) void pushResults(newly);
      await logTransaction({
        action: "UPDATE",
        entityType: "Exam",
        entityId: key,
        userId: session.user.id,
        details: { publish: body.publish, exams: exams.length },
      });
      return NextResponse.json({ success: true, exams: exams.length });
    }
    if (!hasPermission(session.user.role, Permission.UPDATE_EXAM)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const data: Record<string, unknown> = {};
    if (typeof body.name === "string" && body.name.trim()) data.name = body.name.trim();
    if (body.startDate !== undefined) data.startDate = body.startDate ? new Date(body.startDate) : null;
    if (body.endDate !== undefined) data.endDate = body.endDate ? new Date(body.endDate) : null;
    if (body.remarks !== undefined) data.remarks = body.remarks || null;
    await prisma.exam.updateMany({ where, data });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Exam group PATCH error:", error);
    return NextResponse.json({ error: "Failed to update the exam" }, { status: 500 });
  }
}

/** Deletes the exam for all its classes. Refused once any marks are entered. */
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.DELETE_EXAM)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { key } = await params;
  const where = whereFor(decodeURIComponent(key));
  try {
    const exams = await prisma.exam.findMany({ where, select: { id: true, _count: { select: { studentMarks: true } } } });
    const withMarks = exams.filter((e) => e._count.studentMarks > 0).length;
    if (withMarks) return NextResponse.json({ error: `Marks are already entered for ${withMarks} class${withMarks === 1 ? "" : "es"}. Delete those marks first.` }, { status: 400 });
    const ids = exams.map((e) => e.id);
    await prisma.$transaction([
      prisma.examSchedule.deleteMany({ where: { examId: { in: ids } } }),
      prisma.examResult.deleteMany({ where: { examId: { in: ids } } }),
      prisma.exam.deleteMany({ where: { id: { in: ids } } }),
    ]);
    await logTransaction({ action: "DELETE", entityType: "Exam", entityId: key, userId: session.user.id, details: { exams: ids.length } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Exam group DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete the exam" }, { status: 500 });
  }
}
