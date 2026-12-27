import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";

const ACTIONS = ["CREATE", "UPDATE", "DELETE", "PAYMENT_RECEIVED", "STATUS_CHANGE", "ACTIVATE", "DEACTIVATE", "PROMOTE", "TRANSFER", "FEE_GENERATED", "RESULT_PUBLISHED"];
const ENTITIES = ["USER", "STUDENT", "TEACHER", "CLASS", "SECTION", "FEE", "PAYMENT", "ATTENDANCE", "EXAM", "RESULT", "COMPLAINT", "TIMETABLE", "SUBJECT", "SALARY", "MESSAGE"];

// GET /api/logs?q=&action=&entity=&user=&days=7&page=1
// What was done in the app, newest first, with who did it and the name of the
// student, teacher or class it was about (when there is one).
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.VIEW_LOGS)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const sp = request.nextUrl.searchParams;
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const limit = 40;
  const action = sp.get("action") ?? "";
  const entity = sp.get("entity") ?? "";
  const user = sp.get("user") ?? "";
  const days = Number(sp.get("days")) || 0;
  const q = (sp.get("q") ?? "").trim();

  const since = days ? new Date(Date.now() - days * 86_400_000) : null;
  const where: Prisma.TransactionLogWhereInput = {
    ...(ACTIONS.includes(action) ? { action: action as Prisma.TransactionLogWhereInput["action"] } : {}),
    ...(ENTITIES.includes(entity) ? { entityType: entity as Prisma.TransactionLogWhereInput["entityType"] } : {}),
    ...(user ? { userId: user } : {}),
    ...(since ? { createdAt: { gte: since } } : {}),
    ...(q
      ? {
          OR: [
            { user: { name: { contains: q, mode: "insensitive" } } },
            { user: { email: { contains: q, mode: "insensitive" } } },
            { entityId: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const [rows, total, byAction, today, people] = await Promise.all([
    prisma.transactionLog.findMany({
      where,
      include: { user: { select: { id: true, name: true, email: true, avatar: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.transactionLog.count({ where }),
    prisma.transactionLog.groupBy({ by: ["action"], where: { ...(since ? { createdAt: { gte: since } } : {}) }, _count: { _all: true } }),
    prisma.transactionLog.count({ where: { createdAt: { gte: startOfToday } } }),
    prisma.user.findMany({ where: { transactionLogs: { some: {} } }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 100 }),
  ]);

  // Names of the students, teachers and classes the entries are about
  const ids = (kind: string, key: string) =>
    rows.flatMap((r) => {
      const d = (r.details ?? {}) as Record<string, unknown>;
      const out: string[] = [];
      if (r.entityType === kind) out.push(r.entityId);
      if (typeof d[key] === "string") out.push(d[key] as string);
      return out;
    });
  const studentIds = [...new Set(ids("STUDENT", "studentId"))].filter((x) => /^[0-9a-f-]{36}$/i.test(x));
  const teacherIds = [...new Set(ids("TEACHER", "teacherId"))].filter((x) => /^[0-9a-f-]{36}$/i.test(x));
  const classIds = [...new Set(ids("CLASS", "classId"))].filter((x) => /^[0-9a-f-]{36}$/i.test(x));
  const [students, teachers, classes] = await Promise.all([
    studentIds.length ? prisma.student.findMany({ where: { id: { in: studentIds } }, select: { id: true, firstName: true, lastName: true, registrationNo: true } }) : [],
    teacherIds.length ? prisma.teacher.findMany({ where: { id: { in: teacherIds } }, select: { id: true, firstName: true, lastName: true } }) : [],
    classIds.length ? prisma.class.findMany({ where: { id: { in: classIds } }, select: { id: true, name: true } }) : [],
  ]);
  const names = new Map<string, string>([
    ...students.map((s) => [s.id, `${s.firstName} ${s.lastName}`.trim()] as [string, string]),
    ...teachers.map((t) => [t.id, `${t.firstName} ${t.lastName}`.trim()] as [string, string]),
    ...classes.map((c) => [c.id, c.name] as [string, string]),
  ]);

  return NextResponse.json({
    items: rows.map((r) => {
      const d = (r.details ?? {}) as Record<string, unknown>;
      const about = names.get(r.entityId) ?? (typeof d.studentId === "string" ? names.get(d.studentId) : undefined) ?? (typeof d.teacherId === "string" ? names.get(d.teacherId) : undefined) ?? (typeof d.classId === "string" ? names.get(d.classId) : undefined) ?? null;
      return {
        id: r.id,
        action: r.action,
        entityType: r.entityType,
        entityId: r.entityId,
        details: d,
        about,
        ipAddress: r.ipAddress,
        createdAt: r.createdAt,
        user: r.user,
      };
    }),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    counts: { today, byAction: Object.fromEntries(byAction.map((a) => [a.action, a._count._all])) },
    people,
  });
}
