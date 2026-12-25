// Exam groups: one exam (e.g. "Mid Term 2026") made for many classes at once.
// GET lists the session's exams grouped, with date sheet and marks progress.
// POST makes the exam for every chosen class, with the date sheet and rooms.
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";
import { logTransaction } from "@/lib/transaction-log";
import { upsertExamInFirebase } from "@/lib/firebase";

const EXAM_TYPES = ["MONTHLY_TEST", "MID_TERM", "FINAL_TERM", "WEEKLY_TEST", "SURPRISE_TEST", "PRACTICAL", "ASSIGNMENT", "PROJECT"] as const;
type ExamTypeName = (typeof EXAM_TYPES)[number];

async function currentYearId(given: string | null) {
  if (given) return given;
  const y = await prisma.academicYear.findFirst({ where: { isCurrent: true }, select: { id: true } });
  return y?.id ?? null;
}

const ymd = (d: Date | null | undefined) => (d ? new Date(d).toISOString().slice(0, 10) : null);

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.VIEW_EXAMS)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  try {
    const yearId = await currentYearId(request.nextUrl.searchParams.get("academicYearId"));
    if (!yearId) return NextResponse.json({ groups: [], academicYearId: null });
    const exams = await prisma.exam.findMany({
      where: { academicYearId: yearId },
      include: {
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        examSchedules: { select: { subjectId: true, examDate: true, startTime: true, endTime: true, venue: true } },
        _count: { select: { studentMarks: { where: { OR: [{ marksObtained: { not: null } }, { isAbsent: true }] } } } },
      },
      orderBy: [{ createdAt: "desc" }],
    });
    const counts = await prisma.student.groupBy({
      by: ["classId", "sectionId"],
      where: { status: "ACTIVE", classId: { in: [...new Set(exams.map((e) => e.classId))] } },
      _count: { _all: true },
    });
    const studentsIn = (classId: string, sectionId: string | null) =>
      counts.filter((c) => c.classId === classId && (!sectionId || c.sectionId === sectionId)).reduce((n, c) => n + c._count._all, 0);

    const groups = new Map<string, any>();
    for (const e of exams) {
      const key = e.groupId ?? `single:${e.id}`;
      const dates = e.examSchedules.map((s) => s.examDate.getTime());
      const students = studentsIn(e.classId, e.sectionId);
      const item = {
        id: e.id,
        classId: e.classId,
        className: e.class.name,
        sectionId: e.sectionId,
        sectionName: e.section?.name ?? null,
        papers: e.examSchedules.length,
        students,
        entered: e._count.studentMarks,
        expected: e.examSchedules.length * students,
        isPublished: e.isPublished,
        firstPaper: dates.length ? ymd(new Date(Math.min(...dates))) : null,
        lastPaper: dates.length ? ymd(new Date(Math.max(...dates))) : null,
      };
      const g = groups.get(key) ?? {
        key,
        name: e.name,
        examType: e.examType,
        startDate: ymd(e.startDate ?? e.examDate),
        endDate: ymd(e.endDate ?? e.examDate),
        createdAt: e.createdAt,
        exams: [] as (typeof item)[],
      };
      g.exams.push(item);
      groups.set(key, g);
    }
    const list = [...groups.values()].map((g) => {
      const first = g.exams.map((x: any) => x.firstPaper).filter(Boolean).sort()[0] ?? null;
      const last = g.exams.map((x: any) => x.lastPaper).filter(Boolean).sort().reverse()[0] ?? null;
      const published = g.exams.filter((x: any) => x.isPublished).length;
      const entered = g.exams.reduce((n: number, x: any) => n + Math.min(x.entered, x.expected || x.entered), 0);
      const expected = g.exams.reduce((n: number, x: any) => n + x.expected, 0);
      g.exams.sort((a: any, b: any) => a.className.localeCompare(b.className, undefined, { numeric: true }));
      return {
        ...g,
        startDate: g.startDate ?? first,
        endDate: g.endDate ?? last,
        firstPaper: first,
        lastPaper: last,
        status: published === g.exams.length ? "PUBLISHED" : published > 0 ? "PARTLY_PUBLISHED" : expected > 0 && entered >= expected ? "MARKED" : first && first <= ymd(new Date())! ? "IN_PROGRESS" : "UPCOMING",
        progress: expected ? Math.round((entered / expected) * 100) : 0,
      };
    });
    list.sort((a, b) => (b.startDate ?? "").localeCompare(a.startDate ?? "") || +new Date(b.createdAt) - +new Date(a.createdAt));
    return NextResponse.json({ groups: list, academicYearId: yearId });
  } catch (error) {
    console.error("Exam groups GET error:", error);
    return NextResponse.json({ error: "Failed to load exams" }, { status: 500 });
  }
}

interface PaperIn {
  subjectId: string;
  examDate: string;
  startTime: string;
  endTime: string;
  totalMarks: number;
  passingMarks: number;
}

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.CREATE_EXAM)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const examType = String(body.examType ?? "") as ExamTypeName;
    const classIds: string[] = Array.isArray(body.classIds) ? [...new Set<string>(body.classIds.map(String))] : [];
    const papers: PaperIn[] = Array.isArray(body.papers) ? body.papers : [];
    const venues: Record<string, string> = body.venues && typeof body.venues === "object" ? body.venues : {};
    if (!name) return NextResponse.json({ error: "Give the exam a name" }, { status: 400 });
    if (!EXAM_TYPES.includes(examType)) return NextResponse.json({ error: "Choose the exam type" }, { status: 400 });
    if (!classIds.length) return NextResponse.json({ error: "Choose at least one class" }, { status: 400 });
    for (const p of papers) {
      if (!p.subjectId || !p.examDate || !p.startTime || !p.endTime) return NextResponse.json({ error: "Every paper needs a date and a time" }, { status: 400 });
      if (!(Number(p.totalMarks) > 0) || Number(p.passingMarks) < 0 || Number(p.passingMarks) > Number(p.totalMarks)) {
        return NextResponse.json({ error: "Check the total and passing marks of the papers" }, { status: 400 });
      }
    }
    const yearId = await currentYearId(body.academicYearId || null);
    if (!yearId) return NextResponse.json({ error: "No active academic session found. Please create one in settings." }, { status: 400 });

    const subjectsOf = await prisma.classSubject.findMany({
      where: { classId: { in: classIds }, isActive: true },
      select: { classId: true, subjectId: true },
    });
    const dates = papers.map((p) => new Date(p.examDate).getTime());
    const startDate = body.startDate ? new Date(body.startDate) : dates.length ? new Date(Math.min(...dates)) : null;
    const endDate = body.endDate ? new Date(body.endDate) : dates.length ? new Date(Math.max(...dates)) : null;
    const groupId = randomUUID();
    const totalMarks = papers.reduce((n, p) => n + Number(p.totalMarks), 0) || Number(body.totalMarks) || 100;

    const created = await prisma.$transaction(
      classIds.map((classId) => {
        const has = new Set(subjectsOf.filter((s) => s.classId === classId).map((s) => s.subjectId));
        const mine = papers.filter((p) => has.has(p.subjectId));
        return prisma.exam.create({
          data: {
            name,
            examType,
            groupId,
            academicYearId: yearId,
            classId,
            sectionId: null,
            subjectId: null,
            teacherId: null,
            totalMarks: mine.reduce((n, p) => n + Number(p.totalMarks), 0) || totalMarks,
            passingMarks: Number(body.passingMarks) || 33,
            startDate,
            endDate,
            examDate: startDate,
            remarks: body.remarks || null,
            isPublished: false,
            createdById: session.user.id,
            examSchedules: {
              create: mine.map((p) => ({
                subjectId: p.subjectId,
                examDate: new Date(p.examDate),
                startTime: p.startTime,
                endTime: p.endTime,
                totalMarks: Number(p.totalMarks),
                passingMarks: Number(p.passingMarks),
                venue: venues[classId]?.trim() || null,
              })),
            },
          },
          include: { class: true, section: true, academicYear: true },
        });
      })
    );
    await logTransaction({
      action: "CREATE",
      entityType: "Exam",
      entityId: groupId,
      userId: session.user.id,
      details: { name, examType, classes: classIds.length, papers: papers.length },
    });
    for (const exam of created) upsertExamInFirebase(exam).catch((err) => console.error("Firebase exam sync failed (non-critical):", err));
    return NextResponse.json({ groupId, exams: created.length }, { status: 201 });
  } catch (error) {
    console.error("Exam groups POST error:", error);
    return NextResponse.json({ error: "Failed to create the exam" }, { status: 500 });
  }
}
