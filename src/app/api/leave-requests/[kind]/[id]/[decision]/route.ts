import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { campusly, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";
import { actorOf } from "@/lib/campusly-actor";

// POST /api/leave-requests/students/:id/approve | reject  { note? }
// Students' requests need "update students"; teachers' need "update teachers".
export async function POST(request: NextRequest, { params }: { params: Promise<{ kind: string; id: string; decision: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { kind, id, decision } = await params;
  if ((kind !== "students" && kind !== "teachers") || !/^[0-9a-f-]{36}$/i.test(id) || (decision !== "approve" && decision !== "reject")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const needed = kind === "teachers" ? Permission.UPDATE_TEACHER : Permission.UPDATE_STUDENT;
  if (!hasPermission(session.user.role, needed)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const b = (await request.json().catch(() => ({}))) as { note?: string };
  const note = (b.note ?? "").trim().slice(0, 300);
  return campusly(`/schools/${CAMPUSLY_SCHOOL_CODE}/leave/${kind}/${id}/${decision}`, {
    method: "POST",
    body: { ...actorOf(session), ...(note ? { note } : {}) },
  });
}
