import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";
import { logTransaction } from "@/lib/transaction-log";
import { dayOf, pkToday } from "@/lib/substitutes";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const include = {
  section: { select: { id: true, name: true, class: { select: { id: true, name: true } } } },
  teacher: { select: { id: true, firstName: true, lastName: true } },
  absentTeacher: { select: { id: true, firstName: true, lastName: true } },
} as const;

// GET - substitute teachers from a date on (default today), or for one date
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.VIEW_TEACHERS)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const sp = request.nextUrl.searchParams;
  const date = sp.get("date");
  const from = sp.get("from") || pkToday();
  const where = date && DATE.test(date) ? { date: dayOf(date) } : { date: { gte: dayOf(DATE.test(from) ? from : pkToday()) } };
  const data = await prisma.substituteTeacher.findMany({
    where,
    include,
    orderBy: [{ date: "asc" }, { section: { class: { displayOrder: "asc" } } }, { section: { name: "asc" } }],
    take: 200,
  });
  return NextResponse.json({ data });
}

// POST - a substitute for one section on one day. Body: { sectionId, teacherId, date, reason? }
// Replaces any substitute already set for that section and day.
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(session.user.role, Permission.UPDATE_TEACHER)) {
      return NextResponse.json({ error: "Only the school office can set substitute teachers" }, { status: 403 });
    }
    const body = await request.json();
    const sectionId = String(body.sectionId || "");
    const teacherId = String(body.teacherId || "");
    const date = String(body.date || "");
    const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : "";
    if (!sectionId || !teacherId || !DATE.test(date)) {
      return NextResponse.json({ error: "Choose the class, the substitute teacher and the date" }, { status: 400 });
    }
    if (date < pkToday()) {
      return NextResponse.json({ error: "A substitute can be set for today or a later day only" }, { status: 400 });
    }

    const [section, teacher] = await Promise.all([
      prisma.section.findUnique({
        where: { id: sectionId },
        select: { id: true, name: true, classTeacherId: true, class: { select: { name: true } } },
      }),
      prisma.teacher.findUnique({ where: { id: teacherId }, select: { id: true, firstName: true, lastName: true, isActive: true } }),
    ]);
    if (!section) return NextResponse.json({ error: "Class section not found" }, { status: 404 });
    if (!teacher || !teacher.isActive) return NextResponse.json({ error: "Choose an active teacher" }, { status: 400 });
    if (!section.classTeacherId) {
      return NextResponse.json(
        { error: `${section.class.name} - ${section.name} has no class teacher. Set a class teacher on the Sections page instead.` },
        { status: 400 }
      );
    }
    if (section.classTeacherId === teacherId) {
      return NextResponse.json({ error: "This teacher is already the class teacher of this class" }, { status: 400 });
    }

    const row = await prisma.substituteTeacher.upsert({
      where: { sectionId_date: { sectionId, date: dayOf(date) } },
      create: { sectionId, date: dayOf(date), teacherId, absentTeacherId: section.classTeacherId, reason: reason || null, createdById: session.user.id },
      update: { teacherId, absentTeacherId: section.classTeacherId, reason: reason || null },
      include,
    });
    await logTransaction({
      action: "CREATE",
      entityType: "Teacher",
      entityId: row.id,
      userId: session.user.id,
      details: { class: `${section.class.name} - ${section.name}`, date, substitute: `${teacher.firstName} ${teacher.lastName}` },
    });
    return NextResponse.json({ data: row });
  } catch (error) {
    console.error("Substitute POST Error:", error);
    return NextResponse.json({ error: "Failed to save the substitute teacher" }, { status: 500 });
  }
}

// DELETE ?id= - cancel a substitute
export async function DELETE(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.UPDATE_TEACHER)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
  await prisma.substituteTeacher.deleteMany({ where: { id } });
  await logTransaction({ action: "DELETE", entityType: "Teacher", entityId: id, userId: session.user.id, details: {} });
  return NextResponse.json({ ok: true });
}
