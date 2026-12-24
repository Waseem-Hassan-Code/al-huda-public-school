import { prisma } from "@/lib/prisma";

/**
 * Subjects of a class can be for the whole class (sectionId null) or for some of its
 * sections only, e.g. Class 11 A studies Biology and Class 11 B Computer Science.
 */
export interface SubjectPlanItem {
  subjectId: string;
  /** null = the whole class; otherwise the sections that study it */
  sectionIds: string[] | null;
  isOptional: boolean;
  totalMarks?: number;
  passingMarks?: number;
  /** Who teaches it in this class (undefined = leave as it is, null = nobody) */
  teacherId?: string | null;
}

export class PlanError extends Error {}

/** The class's subjects, one item per subject. */
export async function loadPlan(classId: string): Promise<SubjectPlanItem[]> {
  const rows = await prisma.classSubject.findMany({ where: { classId, isActive: true }, orderBy: { createdAt: "asc" } });
  const bySubject = new Map<string, SubjectPlanItem>();
  for (const r of rows) {
    const cur = bySubject.get(r.subjectId);
    if (!cur) {
      bySubject.set(r.subjectId, {
        subjectId: r.subjectId,
        sectionIds: r.sectionId ? [r.sectionId] : null,
        isOptional: r.isOptional,
        totalMarks: r.totalMarks,
        passingMarks: r.passingMarks,
      });
    } else if (r.sectionId === null) {
      cur.sectionIds = null; // whole class wins
    } else if (cur.sectionIds) {
      cur.sectionIds.push(r.sectionId);
    }
  }
  const teaching = await prisma.teacherSubject.findMany({
    where: { classId, isActive: true, teacher: { isActive: true } },
    select: { subjectId: true, teacherId: true },
  });
  for (const t of teaching) {
    const item = bySubject.get(t.subjectId);
    if (item && !item.teacherId) item.teacherId = t.teacherId;
  }
  return [...bySubject.values()].map((x) => ({ ...x, teacherId: x.teacherId ?? null }));
}

/**
 * Makes the class's subjects match the plan. Existing rows are kept and moved where
 * possible (so optional-subject choices of students and settings stay), new ones are
 * added, and subjects no longer in the plan are removed.
 */
export async function savePlan(classId: string, items: SubjectPlanItem[]) {
  const sections = await prisma.section.findMany({ where: { classId }, select: { id: true } });
  const valid = new Set(sections.map((s) => s.id));
  const teacherIds = [...new Set(items.map((i) => i.teacherId).filter((t): t is string => !!t))];
  if (teacherIds.length) {
    const ok = await prisma.teacher.count({ where: { id: { in: teacherIds }, isActive: true } });
    if (ok !== teacherIds.length) throw new PlanError("A chosen teacher is not an active teacher");
  }
  const seen = new Set<string>();
  for (const it of items) {
    if (seen.has(it.subjectId)) throw new PlanError("A subject is listed twice");
    seen.add(it.subjectId);
    if (it.sectionIds) {
      if (it.sectionIds.length === 0) throw new PlanError("Choose at least one section, or the whole class, for every subject");
      if (it.sectionIds.some((s) => !valid.has(s))) throw new PlanError("A chosen section is not in this class");
    }
  }

  await prisma.$transaction(async (tx) => {
    const existing = await tx.classSubject.findMany({ where: { classId } });
    for (const it of items) {
      const pool = existing.filter((r) => r.subjectId === it.subjectId);
      const targets: (string | null)[] = it.sectionIds ? [...new Set(it.sectionIds)] : [null];
      const data = {
        isOptional: !!it.isOptional,
        isActive: true,
        ...(it.totalMarks !== undefined ? { totalMarks: Number(it.totalMarks) || 100 } : {}),
        ...(it.passingMarks !== undefined ? { passingMarks: Number(it.passingMarks) || 0 } : {}),
      };
      const left = [...pool];
      // Rows already in the right place stay as they are
      const todo: (string | null)[] = [];
      for (const t of targets) {
        const i = left.findIndex((r) => r.sectionId === t);
        if (i >= 0) {
          await tx.classSubject.update({ where: { id: left[i].id }, data });
          left.splice(i, 1);
        } else todo.push(t);
      }
      // Others move (keeping their id), then new ones are added
      for (const t of todo) {
        const reuse = left.shift();
        if (reuse) await tx.classSubject.update({ where: { id: reuse.id }, data: { ...data, sectionId: t } });
        else await tx.classSubject.create({ data: { classId, subjectId: it.subjectId, sectionId: t, ...data } });
      }
      if (left.length) await tx.classSubject.deleteMany({ where: { id: { in: left.map((r) => r.id) } } });
    }
    const gone = existing.filter((r) => !seen.has(r.subjectId));
    if (gone.length) {
      await tx.classSubject.deleteMany({ where: { id: { in: gone.map((r) => r.id) } } });
      // Nobody teaches a subject the class no longer has
      await tx.teacherSubject.deleteMany({ where: { classId, subjectId: { in: [...new Set(gone.map((r) => r.subjectId))] } } });
    }

    // Subject teachers: one teacher per subject of the class
    for (const it of items) {
      if (it.teacherId === undefined) continue;
      await tx.teacherSubject.deleteMany({ where: { classId, subjectId: it.subjectId, ...(it.teacherId ? { teacherId: { not: it.teacherId } } : {}) } });
      if (it.teacherId) {
        const has = await tx.teacherSubject.findFirst({ where: { classId, subjectId: it.subjectId, teacherId: it.teacherId } });
        if (has) {
          if (!has.isActive) await tx.teacherSubject.update({ where: { id: has.id }, data: { isActive: true } });
        } else {
          await tx.teacherSubject.create({ data: { classId, subjectId: it.subjectId, teacherId: it.teacherId } });
        }
      }
    }
  });
  return loadPlan(classId);
}

/** Class-wide links from the subject form: adds and removes whole-class rows only. */
export async function setSubjectClasses(subjectId: string, classIds: string[]) {
  const want = new Set(classIds);
  const rows = await prisma.classSubject.findMany({ where: { subjectId } });
  const has = new Set(rows.map((r) => r.classId));
  const remove = rows.filter((r) => !want.has(r.classId)).map((r) => r.id);
  const add = [...want].filter((c) => !has.has(c));
  if (remove.length) await prisma.classSubject.deleteMany({ where: { id: { in: remove } } });
  if (add.length) await prisma.classSubject.createMany({ data: add.map((classId) => ({ classId, subjectId })) });
}
