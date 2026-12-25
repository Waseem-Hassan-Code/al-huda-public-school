// Results of one exam, and of the whole session, for a class: every student's
// marks, percentage, grade and pass/fail (by the class's result rule), and their
// position in the section and in the class. Students with exactly the same
// result share a position until a teacher decides their order (ExamTieOrder).

import { prisma } from "./prisma";
import { annualResultsForClass, ruleForClass } from "./result-rules";
import { evaluateExam, placeStudents, RuleConfig, TieGroup } from "./result-rules-shared";

export type Level = "SECTION" | "CLASS";

export interface SheetStudent {
  id: string;
  name: string;
  rollNumber: string | null;
  photo: string | null;
  sectionId: string | null;
  sectionName: string | null;
  obtained: number;
  total: number;
  percentage: number;
  score: number;
  grade: string;
  passed: boolean;
  pending: boolean;
  /** Every paper has marks (or is marked absent) */
  complete: boolean;
  reasons: string[];
  subjects: { subjectId: string; name: string; obtained: number | null; total: number; absent: boolean; passed: boolean | null }[];
  sectionPosition: number | null;
  sectionTied: boolean;
  classPosition: number | null;
  classTied: boolean;
}

export interface SheetTie extends TieGroup {
  level: Level;
  groupId: string;
  groupName: string;
}

export interface ResultSheet {
  scope: string;
  classId: string;
  className: string;
  students: SheetStudent[];
  ties: SheetTie[];
  sections: { id: string; name: string }[];
  rule: RuleConfig;
  basis?: string;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export const examScope = (examId: string) => `exam:${examId}`;
export const sessionScope = (classId: string, yearId: string) => `session:${classId}:${yearId}`;

async function tieOrders(scope: string) {
  const rows = await prisma.examTieOrder.findMany({ where: { scope } });
  const map = new Map<string, Record<string, number>>();
  for (const r of rows) {
    const k = `${r.level}:${r.groupId}`;
    const cur = map.get(k) ?? {};
    cur[r.studentId] = r.rank;
    map.set(k, cur);
  }
  return map;
}

/** Fills section and class positions and returns the ties still to decide (and the decided ones). */
async function place(
  scope: string,
  classId: string,
  className: string,
  students: SheetStudent[],
  sections: { id: string; name: string }[],
  rule: RuleConfig
): Promise<SheetTie[]> {
  const orders = await tieOrders(scope);
  const eligible = (s: SheetStudent) => !s.pending && (!rule.positionsPassedOnly || s.passed);
  const ties: SheetTie[] = [];

  const cls = placeStudents(
    students.map((s) => ({ studentId: s.id, score: s.score, eligible: eligible(s) })),
    orders.get(`CLASS:${classId}`)
  );
  for (const s of students) {
    const p = cls.places.get(s.id);
    s.classPosition = p?.position ?? null;
    s.classTied = !!p?.tied;
  }
  ties.push(...cls.ties.map((t) => ({ ...t, level: "CLASS" as Level, groupId: classId, groupName: className })));

  const bySection = new Map<string, SheetStudent[]>();
  for (const s of students) {
    const k = s.sectionId ?? "none";
    bySection.set(k, [...(bySection.get(k) ?? []), s]);
  }
  for (const [sid, list] of bySection) {
    const sec = placeStudents(
      list.map((s) => ({ studentId: s.id, score: s.score, eligible: eligible(s) })),
      orders.get(`SECTION:${sid}`)
    );
    for (const s of list) {
      const p = sec.places.get(s.id);
      s.sectionPosition = p?.position ?? null;
      s.sectionTied = !!p?.tied;
    }
    const name = sections.find((x) => x.id === sid)?.name ?? "No section";
    // With one section, the class ties are the same students: ask only once
    if (bySection.size > 1) ties.push(...sec.ties.map((t) => ({ ...t, level: "SECTION" as Level, groupId: sid, groupName: name })));
  }
  return ties;
}

async function classStudents(classId: string, sectionId: string | null, alsoIds: string[]) {
  return prisma.student.findMany({
    where: {
      OR: [
        { classId, status: "ACTIVE", ...(sectionId ? { sectionId } : {}) },
        ...(alsoIds.length ? [{ id: { in: alsoIds } }] : []),
      ],
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      rollNo: true,
      photo: true,
      sectionId: true,
      section: { select: { id: true, name: true } },
    },
    orderBy: [{ rollNo: "asc" }, { firstName: "asc" }],
  });
}

/** One exam of one class. */
export async function examResultSheet(examId: string): Promise<ResultSheet | null> {
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: {
      class: { select: { id: true, name: true, sections: { select: { id: true, name: true }, orderBy: { name: "asc" } } } },
      examSchedules: { include: { subject: { select: { id: true, name: true } } }, orderBy: { examDate: "asc" } },
    },
  });
  if (!exam) return null;
  const [rule, marks] = await Promise.all([
    ruleForClass(exam.classId),
    prisma.studentMark.findMany({ where: { examId }, include: { subject: { select: { id: true, name: true } } } }),
  ]);
  const rows = await classStudents(exam.classId, exam.sectionId, [...new Set(marks.map((m) => m.studentId))]);

  // Papers: the date sheet, plus any subject that has marks without a paper
  const papers = new Map<string, { name: string; total: number }>();
  for (const s of exam.examSchedules) papers.set(s.subjectId, { name: s.subject.name, total: s.totalMarks });
  for (const m of marks) if (!papers.has(m.subjectId)) papers.set(m.subjectId, { name: m.subject.name, total: m.totalMarks });

  const students: SheetStudent[] = rows.map((st) => {
    const mine = marks.filter((m) => m.studentId === st.id);
    const scores = [...papers.entries()].map(([subjectId, p]) => {
      const m = mine.find((x) => x.subjectId === subjectId);
      return { subjectId, name: p.name, obtained: m?.marksObtained ?? null, total: m?.totalMarks ?? p.total, isAbsent: !!m?.isAbsent };
    });
    const ev = evaluateExam(scores, rule);
    const judged = new Map(ev.subjects.map((x) => [x.subjectId, x]));
    const counted = scores.filter((s) => s.isAbsent || s.obtained !== null);
    return {
      id: st.id,
      name: `${st.firstName} ${st.lastName}`.trim(),
      rollNumber: st.rollNo ?? null,
      photo: st.photo ?? null,
      sectionId: st.sectionId,
      sectionName: st.section?.name ?? null,
      obtained: r1(counted.reduce((n, s) => n + (s.isAbsent ? 0 : s.obtained ?? 0), 0)),
      total: counted.reduce((n, s) => n + s.total, 0),
      percentage: ev.percentage,
      score: ev.score ?? ev.percentage,
      grade: ev.pending ? "-" : ev.grade,
      passed: !ev.pending && ev.passed,
      pending: ev.pending,
      complete: scores.length > 0 && counted.length === scores.length,
      reasons: ev.reasons,
      subjects: scores.map((s) => ({
        subjectId: s.subjectId,
        name: s.name,
        obtained: s.obtained,
        total: s.total,
        absent: s.isAbsent,
        passed: judged.get(s.subjectId)?.passed ?? null,
      })),
      sectionPosition: null,
      sectionTied: false,
      classPosition: null,
      classTied: false,
    };
  });
  const sections = exam.class.sections;
  const scope = examScope(examId);
  const ties = await place(scope, exam.classId, exam.class.name, students, sections, rule);
  return { scope, classId: exam.classId, className: exam.class.name, students, ties, sections, rule };
}

/** The session (annual) result of a class, worked out by the class's rule. */
export async function sessionResultSheet(classId: string, academicYearId: string): Promise<ResultSheet | null> {
  const cls = await prisma.class.findUnique({
    where: { id: classId },
    select: { id: true, name: true, sections: { select: { id: true, name: true }, orderBy: { name: "asc" } } },
  });
  if (!cls) return null;
  const rule = await ruleForClass(classId);
  const rows = await classStudents(classId, null, []);
  const annual = await annualResultsForClass(classId, academicYearId, rows.map((r) => r.id), rule);
  let basis: string | undefined;
  const students: SheetStudent[] = rows.map((st) => {
    const a = annual.get(st.id)!;
    basis = basis ?? a.basis;
    return {
      id: st.id,
      name: `${st.firstName} ${st.lastName}`.trim(),
      rollNumber: st.rollNo ?? null,
      photo: st.photo ?? null,
      sectionId: st.sectionId,
      sectionName: st.section?.name ?? null,
      obtained: 0,
      total: 0,
      percentage: a.percentage,
      score: a.score ?? a.percentage,
      grade: a.pending ? "-" : a.grade,
      passed: !a.pending && a.passed,
      pending: a.pending,
      complete: !a.pending,
      reasons: a.reasons,
      subjects: a.subjects.map((s) => ({ subjectId: s.subjectId, name: s.name, obtained: s.percentage, total: 100, absent: s.absent, passed: s.passed })),
      sectionPosition: null,
      sectionTied: false,
      classPosition: null,
      classTied: false,
    };
  });
  const scope = sessionScope(classId, academicYearId);
  const ties = await place(scope, classId, cls.name, students, cls.sections, rule);
  return { scope, classId, className: cls.name, students, ties, sections: cls.sections, rule, basis };
}

/** Saves the order a teacher chose for tied students (first in the list = higher position). */
export async function saveTieOrder(scope: string, level: Level, groupId: string, studentIds: string[], userId: string) {
  await prisma.$transaction([
    prisma.examTieOrder.deleteMany({ where: { scope, level, groupId, studentId: { in: studentIds } } }),
    ...studentIds.map((studentId, i) =>
      prisma.examTieOrder.create({ data: { scope, level, groupId, studentId, rank: i + 1, decidedById: userId } })
    ),
  ]);
}
