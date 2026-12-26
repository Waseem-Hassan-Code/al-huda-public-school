import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { campusly, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";

// POST /api/app-logins/students/:id/generate - makes the missing student or guardian app email now
// POST /api/app-logins/teachers/:id/generate - makes the teacher's app email now
export async function POST(_: NextRequest, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { kind, id } = await params;
  if ((kind !== "students" && kind !== "teachers") || !/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const needed = kind === "teachers" ? Permission.UPDATE_TEACHER : Permission.UPDATE_STUDENT;
  if (!hasPermission(session.user.role, needed)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return campusly(`/schools/${CAMPUSLY_SCHOOL_CODE}/app-logins/${kind}/${id}/generate`, { method: "POST", body: {} });
}
