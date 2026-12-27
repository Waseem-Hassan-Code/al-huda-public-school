import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { campusly, campuslyJson, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";

const ACTIONS = ["approve", "reject", "suspend", "reset-password"] as const;

// POST /api/app-access/:id/approve | reject | suspend | reset-password
// Students and parents need "update students"; teachers need "update teachers".
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string; action: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id, action } = await params;
  if (!ACTIONS.includes(action as (typeof ACTIONS)[number]) || !/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const item = await campuslyJson<{ role: string; schoolCode: string }>(`/memberships/${id}`);
  if (!item || item.schoolCode !== String(CAMPUSLY_SCHOOL_CODE)) {
    return NextResponse.json({ error: "Request not found" }, { status: 404 });
  }
  const needed = item.role === "TEACHER" ? Permission.UPDATE_TEACHER : Permission.UPDATE_STUDENT;
  if (!hasPermission(session.user.role, needed)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as { reason?: string; registrationNo?: string; teacherCnic?: string; exclude?: unknown };
  // A parent's children the office took out of the request (their own request ids)
  const exclude = Array.isArray(body.exclude) ? body.exclude.filter((x): x is string => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x)).slice(0, 30) : undefined;
  const user = session.user as { id?: string; name?: string | null; email?: string | null };
  const actor = { actorId: user.id ?? user.email ?? "web", actorName: user.name || user.email || "School admin" };
  const payload =
    action === "approve"
      ? { ...actor, registrationNo: body.registrationNo || undefined, teacherCnic: body.teacherCnic || undefined, exclude }
      : action === "reset-password"
        ? actor
        : { ...actor, reason: (body.reason ?? "").slice(0, 300) };

  return campusly(`/memberships/${id}/${action}`, { method: "POST", body: payload });
}
