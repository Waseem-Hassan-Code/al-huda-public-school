import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { campusly, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";

// GET - quizzes set in the app (with results) and shared study material
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.SEND_MESSAGES)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return campusly(`/schools/${CAMPUSLY_SCHOOL_CODE}/learning`);
}
