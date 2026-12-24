import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { campusly, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";

const STATUSES = ["PENDING", "APPROVED", "REJECTED", "SUSPENDED", "ALL"];
const ROLES = ["STUDENT", "PARENT", "TEACHER"];

// GET ?status=PENDING&role=STUDENT - app access requests for this school
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.UPDATE_STUDENT)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const sp = request.nextUrl.searchParams;
  const status = STATUSES.includes(sp.get("status") ?? "") ? sp.get("status")! : "PENDING";
  const role = ROLES.includes(sp.get("role") ?? "") ? sp.get("role")! : "";
  const qs = new URLSearchParams({ status, ...(role ? { role } : {}) });
  return campusly(`/schools/${CAMPUSLY_SCHOOL_CODE}/memberships?${qs}`);
}
