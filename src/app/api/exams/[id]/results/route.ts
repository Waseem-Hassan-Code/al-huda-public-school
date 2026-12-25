// Result sheet of one class's exam: marks, percentage, grade, section and class positions, ties.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { examResultSheet } from "@/lib/exam-results";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.VIEW_RESULTS) && !hasPermission(session.user.role, Permission.ENTER_MARKS)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  try {
    const sheet = await examResultSheet(id);
    if (!sheet) return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    return NextResponse.json(sheet);
  } catch (error) {
    console.error("Exam results GET error:", error);
    return NextResponse.json({ error: "Failed to work out the results" }, { status: 500 });
  }
}
