import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { logTransaction } from "@/lib/transaction-log";
import { loadPlan, PlanError, savePlan, type SubjectPlanItem } from "@/lib/class-subjects";

// GET ?classId= - the class's subjects: whole class or which sections
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.VIEW_CLASSES)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const classId = request.nextUrl.searchParams.get("classId");
  if (!classId) return NextResponse.json({ error: "Class ID is required" }, { status: 400 });
  return NextResponse.json({ data: await loadPlan(classId) });
}

// PUT - { classId, items: [{ subjectId, sectionIds: null | string[], isOptional }] }
export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(session.user.role, Permission.UPDATE_CLASS)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const body = await request.json();
    const classId = String(body.classId || "");
    if (!classId || !Array.isArray(body.items)) return NextResponse.json({ error: "Class and subjects are required" }, { status: 400 });
    const items: SubjectPlanItem[] = body.items
      .filter((x: { subjectId?: unknown }) => typeof x?.subjectId === "string")
      .map((x: { subjectId: string; sectionIds?: unknown; isOptional?: unknown; totalMarks?: unknown; passingMarks?: unknown; teacherId?: unknown }) => ({
        subjectId: x.subjectId,
        ...(x.teacherId === null || typeof x.teacherId === "string" ? { teacherId: (x.teacherId as string | null) || null } : {}),
        sectionIds: Array.isArray(x.sectionIds) ? x.sectionIds.filter((s): s is string => typeof s === "string") : null,
        isOptional: !!x.isOptional,
        ...(x.totalMarks !== undefined ? { totalMarks: Number(x.totalMarks) } : {}),
        ...(x.passingMarks !== undefined ? { passingMarks: Number(x.passingMarks) } : {}),
      }));
    const data = await savePlan(classId, items);
    await logTransaction({ action: "UPDATE", entityType: "CLASS", entityId: classId, userId: session.user.id, details: { subjects: items.length } });
    return NextResponse.json({ data });
  } catch (e) {
    if (e instanceof PlanError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("Class subject plan PUT Error:", e);
    return NextResponse.json({ error: "Failed to save the class subjects" }, { status: 500 });
  }
}
