import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";
import { logTransaction } from "@/lib/transaction-log";
import { toConfig } from "@/lib/result-rules";
import { normalizeRule, RuleConfig } from "@/lib/result-rules-shared";
import { Prisma } from "@prisma/client";

// GET - The school default rule and every class with its own rule (if any)
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.VIEW_RESULTS) && !hasPermission(session.user.role, Permission.VIEW_EXAMS)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const [rules, classes] = await Promise.all([
    prisma.resultRule.findMany(),
    prisma.class.findMany({ where: { isActive: true }, select: { id: true, name: true, displayOrder: true }, orderBy: [{ displayOrder: "asc" }, { name: "asc" }] }),
  ]);
  const def = rules.find((r) => r.classId === null) ?? null;
  return NextResponse.json({
    default: toConfig(def),
    defaultSaved: !!def,
    classes: classes.map((c) => {
      const own = rules.find((r) => r.classId === c.id);
      return { id: c.id, name: c.name, rule: own ? toConfig(own) : null, updatedAt: own?.updatedAt ?? null };
    }),
  });
}

function clean(body: Partial<RuleConfig>): RuleConfig | string {
  const r = normalizeRule(body);
  const pct = (n: unknown) => typeof n === "number" && n >= 0 && n <= 100;
  if (!["FINAL_ONLY", "WEIGHTED", "EACH_EXAM", "SELECTED"].includes(r.calculation)) return "Choose how the year's result is worked out";
  if (!["ALL", "ALLOW_SOME", "OVERALL_ONLY"].includes(r.subjectRule)) return "Choose the subject rule";
  if (!pct(r.overallPassPercent) || !pct(r.subjectPassPercent)) return "Pass percentages must be between 0 and 100";
  if (r.minAttendancePercent !== null && !pct(r.minAttendancePercent)) return "Attendance must be between 0 and 100";
  if (r.allowedFailedSubjects < 0 || r.graceMarks < 0) return "Values can't be negative";
  const weights = Object.fromEntries(Object.entries(r.weights).filter(([, w]) => Number(w) > 0).map(([t, w]) => [t, Number(w)]));
  if (r.calculation === "WEIGHTED" && Object.keys(weights).length === 0) return "Give at least one exam type a weight";
  if (r.calculation === "SELECTED" && r.selectedExams.length === 0) return "Choose at least one exam for the session result";
  return { ...r, weights, allowedFailedSubjects: Math.round(r.allowedFailedSubjects) };
}

// PUT { classId: string | null, ...rule } - Save the default (classId null) or a class's rule
export async function PUT(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.UPDATE_EXAM) && !hasPermission(session.user.role, Permission.GENERATE_RESULTS)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    const body = await request.json();
    const classId: string | null = body.classId || null;
    const r = clean(body);
    if (typeof r === "string") return NextResponse.json({ error: r }, { status: 400 });

    const data = {
      calculation: r.calculation,
      weights: r.weights as Prisma.InputJsonValue,
      overallPassPercent: r.overallPassPercent,
      subjectPassPercent: r.subjectPassPercent,
      subjectRule: r.subjectRule,
      allowedFailedSubjects: r.allowedFailedSubjects,
      graceMarks: r.graceMarks,
      absentAsZero: r.absentAsZero,
      minAttendancePercent: r.minAttendancePercent,
      gradeScale: r.gradeScale as unknown as Prisma.InputJsonValue,
      selectedExams: r.selectedExams as unknown as Prisma.InputJsonValue,
      positionsPassedOnly: r.positionsPassedOnly,
      updatedById: session.user.id,
    };
    if (classId) {
      await prisma.resultRule.upsert({ where: { classId }, update: data, create: { ...data, classId } });
    } else {
      const existing = await prisma.resultRule.findFirst({ where: { classId: null }, select: { id: true } });
      if (existing) await prisma.resultRule.update({ where: { id: existing.id }, data });
      else await prisma.resultRule.create({ data });
    }
    await logTransaction({
      action: "UPDATE",
      entityType: "EXAM",
      entityId: classId ?? "default-result-rule",
      userId: session.user.id,
      details: { type: "RESULT_RULE", classId, ...r },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Result rules PUT error:", error);
    return NextResponse.json({ error: "Failed to save the rule" }, { status: 500 });
  }
}

// DELETE ?classId= - The class goes back to the school default rule
export async function DELETE(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.UPDATE_EXAM) && !hasPermission(session.user.role, Permission.GENERATE_RESULTS)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const classId = request.nextUrl.searchParams.get("classId");
  if (!classId) return NextResponse.json({ error: "classId is required" }, { status: 400 });
  await prisma.resultRule.deleteMany({ where: { classId } });
  return NextResponse.json({ success: true });
}
