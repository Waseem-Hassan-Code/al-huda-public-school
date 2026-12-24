import { prisma } from "@/lib/prisma";

type Tx = Pick<typeof prisma, "teacherSubject" | "class" | "subject">;

export class AssignmentConflict extends Error {}

/** Unique { classId, subjectId } pairs from the teacher form (sections are not stored). */
export function cleanAssignments(list: unknown): { classId: string; subjectId: string }[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: { classId: string; subjectId: string }[] = [];
  for (const a of list as { classId?: unknown; subjectId?: unknown }[]) {
    const classId = typeof a?.classId === "string" ? a.classId : "";
    const subjectId = typeof a?.subjectId === "string" ? a.subjectId : "";
    if (!classId || !subjectId || seen.has(`${classId}|${subjectId}`)) continue;
    seen.add(`${classId}|${subjectId}`);
    out.push({ classId, subjectId });
  }
  return out;
}

/** Every class subject that already has a teacher (for the teacher form). */
export async function takenAssignments() {
  const rows = await prisma.teacherSubject.findMany({
    where: { isActive: true, classId: { not: null }, teacher: { isActive: true } },
    select: { classId: true, subjectId: true, teacherId: true, teacher: { select: { firstName: true, lastName: true } } },
  });
  return rows.map((r) => ({
    classId: r.classId!,
    subjectId: r.subjectId,
    teacherId: r.teacherId,
    teacherName: `${r.teacher.firstName} ${r.teacher.lastName}`.trim(),
  }));
}

/**
 * Refuses a subject of a class that another active teacher already teaches, so the
 * same subject of the same class never has two teachers.
 */
export async function assertAssignmentsFree(tx: Tx, teacherId: string | null, list: { classId: string; subjectId: string }[]) {
  if (!list.length) return;
  const clash = await tx.teacherSubject.findFirst({
    where: {
      isActive: true,
      teacher: { isActive: true },
      ...(teacherId ? { teacherId: { not: teacherId } } : {}),
      OR: list.map((a) => ({ classId: a.classId, subjectId: a.subjectId })),
    },
    select: {
      teacher: { select: { firstName: true, lastName: true } },
      class: { select: { name: true } },
      subject: { select: { name: true } },
    },
  });
  if (clash) {
    throw new AssignmentConflict(
      `${clash.subject.name} in ${clash.class?.name ?? "this class"} is already taught by ${clash.teacher.firstName} ${clash.teacher.lastName}. Remove it from that teacher first.`
    );
  }
}
