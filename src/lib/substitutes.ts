import { prisma } from "@/lib/prisma";

/** Today's date in Pakistan as YYYY-MM-DD. */
export function pkToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
}

/** YYYY-MM-DD (or any date) as the midnight-UTC Date stored in DATE columns. */
export function dayOf(v: string | Date) {
  const s = typeof v === "string" ? v.slice(0, 10) : v.toISOString().slice(0, 10);
  return new Date(`${s}T00:00:00.000Z`);
}

/** Is this teacher covering this section on that date? */
export async function isSubstitute(teacherId: string, sectionId: string, date: string | Date) {
  const row = await prisma.substituteTeacher.findFirst({
    where: { teacherId, sectionId, date: dayOf(date) },
    select: { id: true },
  });
  return !!row;
}

/** Section ids this teacher covers on that date. */
export async function substituteSectionIds(teacherId: string, date: string | Date) {
  const rows = await prisma.substituteTeacher.findMany({
    where: { teacherId, date: dayOf(date) },
    select: { sectionId: true },
  });
  return rows.map((r) => r.sectionId);
}
