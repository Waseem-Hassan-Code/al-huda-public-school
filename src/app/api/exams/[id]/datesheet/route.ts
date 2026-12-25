// The date sheet of one class's exam: papers with date, time, marks and room
// (a room for the whole class, or a different room per section).
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";
import { logTransaction } from "@/lib/transaction-log";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.VIEW_EXAMS)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await params;
  const exam = await prisma.exam.findUnique({
    where: { id },
    include: {
      class: { select: { id: true, name: true, sections: { select: { id: true, name: true }, orderBy: { name: "asc" } } } },
      examSchedules: { include: { subject: { select: { id: true, name: true, code: true } } }, orderBy: [{ examDate: "asc" }, { startTime: "asc" }] },
    },
  });
  if (!exam) return NextResponse.json({ error: "Exam not found" }, { status: 404 });
  const [subjects, marked] = await Promise.all([
    prisma.classSubject.findMany({
      where: { classId: exam.classId, isActive: true },
      include: { subject: { select: { id: true, name: true, code: true } } },
    }),
    prisma.studentMark.groupBy({ by: ["subjectId"], where: { examId: id }, _count: { _all: true } }),
  ]);
  const seen = new Set<string>();
  return NextResponse.json({
    exam: { id: exam.id, name: exam.name, isPublished: exam.isPublished, classId: exam.classId, className: exam.class.name },
    sections: exam.class.sections,
    subjects: subjects
      .filter((s) => !seen.has(s.subjectId) && seen.add(s.subjectId))
      .map((s) => ({ id: s.subjectId, name: s.subject.name, code: s.subject.code, totalMarks: s.totalMarks, passingMarks: s.passingMarks })),
    papers: exam.examSchedules.map((s) => ({
      id: s.id,
      subjectId: s.subjectId,
      subjectName: s.subject.name,
      examDate: s.examDate.toISOString().slice(0, 10),
      startTime: s.startTime,
      endTime: s.endTime,
      totalMarks: s.totalMarks,
      passingMarks: s.passingMarks,
      venue: s.venue ?? "",
      sectionVenues: (s.sectionVenues as Record<string, string> | null) ?? {},
      marksEntered: marked.find((m) => m.subjectId === s.subjectId)?._count._all ?? 0,
    })),
  });
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.UPDATE_EXAM)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await params;
  try {
    const body = await request.json();
    const papers: any[] = Array.isArray(body.papers) ? body.papers : [];
    const exam = await prisma.exam.findUnique({ where: { id }, select: { id: true, examSchedules: { select: { subjectId: true } } } });
    if (!exam) return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    for (const p of papers) {
      if (!p.subjectId || !p.examDate || !p.startTime || !p.endTime) return NextResponse.json({ error: "Every paper needs a subject, date and time" }, { status: 400 });
      if (!(Number(p.totalMarks) > 0) || Number(p.passingMarks) < 0 || Number(p.passingMarks) > Number(p.totalMarks)) {
        return NextResponse.json({ error: "Check the total and passing marks" }, { status: 400 });
      }
    }
    const keep = new Set(papers.map((p) => String(p.subjectId)));
    const removed = exam.examSchedules.map((s) => s.subjectId).filter((s) => !keep.has(s));
    if (removed.length) {
      const withMarks = await prisma.studentMark.count({ where: { examId: id, subjectId: { in: removed } } });
      if (withMarks) return NextResponse.json({ error: "A paper you removed already has marks. Delete its marks first." }, { status: 400 });
    }
    const cleanVenues = (v: unknown) => {
      if (!v || typeof v !== "object") return Prisma.DbNull;
      const out: Record<string, string> = {};
      for (const [k, val] of Object.entries(v as Record<string, unknown>)) if (typeof val === "string" && val.trim()) out[k] = val.trim();
      return Object.keys(out).length ? out : Prisma.DbNull;
    };
    await prisma.$transaction([
      prisma.examSchedule.deleteMany({ where: { examId: id, subjectId: { in: removed } } }),
      ...papers.map((p) => {
        const data = {
          examDate: new Date(p.examDate),
          startTime: String(p.startTime),
          endTime: String(p.endTime),
          totalMarks: Number(p.totalMarks),
          passingMarks: Number(p.passingMarks),
          venue: p.venue ? String(p.venue).trim() || null : null,
          sectionVenues: cleanVenues(p.sectionVenues),
        };
        return prisma.examSchedule.upsert({
          where: { examId_subjectId: { examId: id, subjectId: String(p.subjectId) } },
          update: data,
          create: { ...data, examId: id, subjectId: String(p.subjectId) },
        });
      }),
    ]);
    // Keep the exam's totals and dates in step with its papers
    const dates = papers.map((p) => new Date(p.examDate).getTime());
    await prisma.exam.update({
      where: { id },
      data: {
        totalMarks: papers.reduce((n, p) => n + Number(p.totalMarks), 0) || undefined,
        ...(dates.length ? { startDate: new Date(Math.min(...dates)), endDate: new Date(Math.max(...dates)), examDate: new Date(Math.min(...dates)) } : {}),
      },
    });
    await logTransaction({ action: "UPDATE", entityType: "Exam", entityId: id, userId: session.user.id, details: { dateSheet: papers.length } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Date sheet PUT error:", error);
    return NextResponse.json({ error: "Failed to save the date sheet" }, { status: 500 });
  }
}
