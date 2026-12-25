// The teacher decides the order of students with exactly the same result.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";
import { logTransaction } from "@/lib/transaction-log";
import { saveTieOrder } from "@/lib/exam-results";

export async function PUT(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const role = session.user.role;
  if (!hasPermission(role, Permission.ENTER_MARKS) && !hasPermission(role, Permission.GENERATE_RESULTS) && !hasPermission(role, Permission.PUBLISH_RESULTS)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await request.json();
  const scope = String(body.scope ?? "");
  const level = body.level === "CLASS" ? "CLASS" : body.level === "SECTION" ? "SECTION" : null;
  const groupId = String(body.groupId ?? "");
  const studentIds: string[] = Array.isArray(body.studentIds) ? body.studentIds.map(String) : [];
  if (!level || !groupId || studentIds.length < 2 || !/^(exam:|session:)/.test(scope)) {
    return NextResponse.json({ error: "Choose the order of at least two students" }, { status: 400 });
  }
  if (scope.startsWith("exam:")) {
    const exam = await prisma.exam.findUnique({ where: { id: scope.slice(5) }, select: { isPublished: true } });
    if (!exam) return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    if (exam.isPublished && !hasPermission(role, Permission.PUBLISH_RESULTS)) {
      return NextResponse.json({ error: "The result is published. Only the office can change positions now." }, { status: 400 });
    }
  }
  await saveTieOrder(scope, level, groupId, studentIds, session.user.id);
  await logTransaction({ action: "UPDATE", entityType: "Exam", entityId: scope, userId: session.user.id, details: { tieOrder: level, groupId, students: studentIds.length } });
  return NextResponse.json({ success: true });
}
