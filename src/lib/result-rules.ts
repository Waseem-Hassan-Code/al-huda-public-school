// Server side of the result rules: loading the rule for a class and working out
// students' annual results from the database.

import { prisma } from "./prisma";
import { AnnualResult, evaluateAnnual, ExamScores, normalizeRule, RuleConfig } from "./result-rules-shared";

type DbRule = Awaited<ReturnType<typeof prisma.resultRule.findFirst>>;

export function toConfig(r: DbRule): RuleConfig {
  if (!r) return normalizeRule(null);
  return normalizeRule({
    calculation: r.calculation as RuleConfig["calculation"],
    weights: (r.weights as unknown as Record<string, number>) ?? undefined,
    overallPassPercent: r.overallPassPercent,
    subjectPassPercent: r.subjectPassPercent,
    subjectRule: r.subjectRule as RuleConfig["subjectRule"],
    allowedFailedSubjects: r.allowedFailedSubjects,
    graceMarks: r.graceMarks,
    absentAsZero: r.absentAsZero,
    minAttendancePercent: r.minAttendancePercent,
    gradeScale: (r.gradeScale as unknown as RuleConfig["gradeScale"]) ?? undefined,
    selectedExams: (r.selectedExams as unknown as RuleConfig["selectedExams"]) ?? [],
    positionsPassedOnly: r.positionsPassedOnly,
  });
}

/** The class's own rule, else the school default, else built-in defaults. */
export async function ruleForClass(classId: string | null | undefined): Promise<RuleConfig> {
  const own = classId ? await prisma.resultRule.findUnique({ where: { classId } }) : null;
  if (own) return toConfig(own);
  return toConfig(await prisma.resultRule.findFirst({ where: { classId: null } }));
}

/** Rules for many classes at once. */
export async function rulesForClasses(classIds: string[]): Promise<Map<string, RuleConfig>> {
  const rows = await prisma.resultRule.findMany({ where: { OR: [{ classId: { in: classIds } }, { classId: null }] } });
  const def = toConfig(rows.find((r) => r.classId === null) ?? null);
  const map = new Map<string, RuleConfig>();
  for (const id of classIds) {
    const own = rows.find((r) => r.classId === id);
    map.set(id, own ? toConfig(own) : def);
  }
  return map;
}

/**
 * Annual results for students of one class in a session, using the class rule.
 * Exams of the class (or the student's section) in that session are used.
 */
export async function annualResultsForClass(
  classId: string,
  academicYearId: string,
  studentIds: string[],
  rule?: RuleConfig
): Promise<Map<string, AnnualResult>> {
  const cfg = rule ?? (await ruleForClass(classId));
  const out = new Map<string, AnnualResult>();
  if (studentIds.length === 0) return out;

  const [exams, session] = await Promise.all([
    prisma.exam.findMany({
      where: { academicYearId, classId },
      select: { id: true, groupId: true, name: true, examType: true, examDate: true, startDate: true, createdAt: true },
    }),
    prisma.academicYear.findUnique({ where: { id: academicYearId }, select: { startDate: true, endDate: true } }),
  ]);
  const marks = exams.length
    ? await prisma.studentMark.findMany({
        where: { examId: { in: exams.map((e) => e.id) }, studentId: { in: studentIds } },
        select: { examId: true, studentId: true, subjectId: true, marksObtained: true, totalMarks: true, isAbsent: true, subject: { select: { name: true } } },
      })
    : [];

  // Attendance percentage in the session (only when the rule checks it)
  const attendance = new Map<string, number>();
  if (cfg.minAttendancePercent !== null && session) {
    const rows = await prisma.attendance.groupBy({
      by: ["studentId", "status"],
      where: { studentId: { in: studentIds }, date: { gte: session.startDate, lte: session.endDate } },
      _count: { _all: true },
    });
    const tally = new Map<string, { present: number; total: number }>();
    for (const r of rows) {
      const t = tally.get(r.studentId) ?? { present: 0, total: 0 };
      const n = r._count._all;
      t.total += n;
      if (r.status === "PRESENT" || r.status === "LATE") t.present += n;
      else if (r.status === "HALF_DAY") t.present += n / 2;
      tally.set(r.studentId, t);
    }
    for (const [id, t] of tally) if (t.total > 0) attendance.set(id, Math.round((t.present / t.total) * 1000) / 10);
  }

  for (const sid of studentIds) {
    const mine: ExamScores[] = exams.map((e) => ({
      examId: e.id,
      groupId: e.groupId,
      name: e.name,
      examType: e.examType,
      date: e.examDate ?? e.startDate ?? e.createdAt,
      scores: marks
        .filter((m) => m.studentId === sid && m.examId === e.id)
        .map((m) => ({ subjectId: m.subjectId, name: m.subject.name, obtained: m.marksObtained, total: m.totalMarks, isAbsent: m.isAbsent })),
    }));
    out.set(sid, evaluateAnnual(mine, cfg, attendance.get(sid) ?? null));
  }
  return out;
}
