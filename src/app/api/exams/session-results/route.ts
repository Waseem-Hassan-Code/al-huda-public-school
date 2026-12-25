// Session (annual) result sheet of a class with positions, worked out by the class's rule.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";
import { sessionResultSheet } from "@/lib/exam-results";

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.VIEW_RESULTS)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const classId = request.nextUrl.searchParams.get("classId");
  let yearId = request.nextUrl.searchParams.get("academicYearId");
  if (!classId) return NextResponse.json({ error: "classId is required" }, { status: 400 });
  if (!yearId) yearId = (await prisma.academicYear.findFirst({ where: { isCurrent: true }, select: { id: true } }))?.id ?? null;
  if (!yearId) return NextResponse.json({ error: "No active academic session" }, { status: 400 });
  try {
    const sheet = await sessionResultSheet(classId, yearId);
    if (!sheet) return NextResponse.json({ error: "Class not found" }, { status: 404 });
    return NextResponse.json(sheet);
  } catch (error) {
    console.error("Session results GET error:", error);
    return NextResponse.json({ error: "Failed to work out the results" }, { status: 500 });
  }
}
