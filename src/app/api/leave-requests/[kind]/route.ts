import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { campusly, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";

const STATUSES = ["PENDING", "APPROVED", "REJECTED", "ALL"];

// GET /api/leave-requests/students?status=PENDING | /api/leave-requests/teachers?status=...
export async function GET(request: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { kind } = await params;
  if (kind !== "students" && kind !== "teachers") return NextResponse.json({ error: "Not found" }, { status: 404 });
  const needed = kind === "teachers" ? Permission.VIEW_TEACHERS : Permission.VIEW_STUDENTS;
  if (!hasPermission(session.user.role, needed)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const status = request.nextUrl.searchParams.get("status") ?? "PENDING";
  return campusly(`/schools/${CAMPUSLY_SCHOOL_CODE}/leave/${kind}?status=${STATUSES.includes(status) ? status : "PENDING"}`);
}
