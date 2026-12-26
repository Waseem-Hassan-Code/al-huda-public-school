import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { campusly, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";

// GET /api/app-logins/students/:id - the student's and guardian's school login emails and app accounts
// GET /api/app-logins/teachers/:id - the teacher's school login email and app account
export async function GET(_: NextRequest, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { kind, id } = await params;
  if ((kind !== "students" && kind !== "teachers") || !/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const needed = kind === "teachers" ? Permission.VIEW_TEACHERS : Permission.VIEW_STUDENTS;
  if (!hasPermission(session.user.role, needed)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return campusly(`/schools/${CAMPUSLY_SCHOOL_CODE}/app-logins/${kind}/${id}`);
}
