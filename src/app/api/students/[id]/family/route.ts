import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";
import { logTransaction } from "@/lib/transaction-log";

// A student's family (siblings share one Parent record).
// GET: the family and siblings. POST: link by hand to a family (when there is no
// CNIC to match on). DELETE: take the student out of their family.

const siblingSelect = {
  id: true,
  registrationNo: true,
  firstName: true,
  lastName: true,
  photo: true,
  status: true,
  guardianRelation: true,
  class: { select: { id: true, name: true } },
  section: { select: { id: true, name: true } },
};

async function auth(write: boolean) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const perm = write ? Permission.UPDATE_STUDENT : Permission.VIEW_STUDENTS;
  if (!hasPermission(session.user.role, perm)) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { session };
}

async function familyOf(id: string) {
  const student = await prisma.student.findUnique({
    where: { id },
    select: { id: true, parentId: true, guardianRelation: true, parent: { select: { id: true, name: true, cnic: true, phone: true } } },
  });
  if (!student) return null;
  const siblings = student.parentId
    ? await prisma.student.findMany({ where: { parentId: student.parentId, id: { not: id } }, select: siblingSelect, orderBy: { firstName: "asc" } })
    : [];
  return { parent: student.parent, relation: student.guardianRelation, siblings };
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await auth(false);
  if (error) return error;
  const { id } = await params;
  const fam = await familyOf(id);
  if (!fam) return NextResponse.json({ error: "Student not found" }, { status: 404 });
  return NextResponse.json(fam);
}

// POST { parentId } joins that family; { studentIds } makes one family of this
// student and those students (who have no family record yet).
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { session, error } = await auth(true);
  if (error) return error;
  const { id } = await params;
  try {
    const { parentId, studentIds } = await request.json();
    const student = await prisma.student.findUnique({
      where: { id },
      select: {
        id: true,
        registrationNo: true,
        parentId: true,
        guardianName: true,
        fatherName: true,
        guardianCnic: true,
        guardianPhone: true,
        guardianWhatsapp: true,
        guardianEmail: true,
        guardianOccupation: true,
        address: true,
        city: true,
      },
    });
    if (!student) return NextResponse.json({ error: "Student not found" }, { status: 404 });

    let target: string;
    if (parentId) {
      const p = await prisma.parent.findUnique({ where: { id: String(parentId) }, select: { id: true } });
      if (!p) return NextResponse.json({ error: "Family not found" }, { status: 404 });
      target = p.id;
      await prisma.student.update({ where: { id }, data: { parentId: target } });
    } else {
      const ids: string[] = Array.isArray(studentIds) ? studentIds.map(String).filter((x: string) => x !== id).slice(0, 20) : [];
      if (ids.length === 0) return NextResponse.json({ error: "Choose a family" }, { status: 400 });
      target =
        student.parentId ??
        (
          await prisma.parent.create({
            data: {
              name: (student.guardianName || student.fatherName || "Guardian").trim() || "Guardian",
              cnic: student.guardianCnic,
              phone: student.guardianPhone || "",
              whatsapp: student.guardianWhatsapp,
              email: student.guardianEmail,
              occupation: student.guardianOccupation,
              address: student.address || null,
              city: student.city || null,
            },
            select: { id: true },
          })
        ).id;
      await prisma.$transaction([
        prisma.student.update({ where: { id }, data: { parentId: target } }),
        prisma.student.updateMany({ where: { id: { in: ids }, parentId: null }, data: { parentId: target } }),
      ]);
    }

    await logTransaction({
      action: "UPDATE",
      entityType: "STUDENT",
      entityId: id,
      userId: session!.user.id,
      details: { type: "FAMILY_LINKED_MANUALLY", registrationNo: student.registrationNo, parentId: target, studentIds },
    });
    return NextResponse.json(await familyOf(id));
  } catch (e) {
    console.error("Family link error:", e);
    return NextResponse.json({ error: "Failed to link the family" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { session, error } = await auth(true);
  if (error) return error;
  const { id } = await params;
  await prisma.student.update({ where: { id }, data: { parentId: null } });
  await logTransaction({
    action: "UPDATE",
    entityType: "STUDENT",
    entityId: id,
    userId: session!.user.id,
    details: { type: "FAMILY_UNLINKED" },
  });
  return NextResponse.json({ parent: null, relation: null, siblings: [] });
}
