import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { campusly, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";

// GET /api/applications?status=OPEN|CLOSED&to=OFFICE|TEACHER - applications from parents and students (mobile app)
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.VIEW_STUDENTS)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const q = new URLSearchParams();
  const status = request.nextUrl.searchParams.get("status");
  const to = request.nextUrl.searchParams.get("to");
  if (status === "OPEN" || status === "CLOSED") q.set("status", status);
  if (to === "OFFICE" || to === "TEACHER") q.set("to", to);
  return campusly(`/schools/${CAMPUSLY_SCHOOL_CODE}/letters${q.size ? `?${q}` : ""}`);
}
