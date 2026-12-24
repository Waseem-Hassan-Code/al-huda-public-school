import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { campusly, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";

// GET ?q=ali - find a student to link an app request to
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.UPDATE_STUDENT)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const q = (request.nextUrl.searchParams.get("q") ?? "").slice(0, 60);
  return campusly(`/schools/${CAMPUSLY_SCHOOL_CODE}/students?q=${encodeURIComponent(q)}`);
}
