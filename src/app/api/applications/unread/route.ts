import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { listLocal, syncLetters } from "@/lib/letter-archive";

// GET /api/applications/unread - applications to the office not opened yet (menu badge, every minute)
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.VIEW_STUDENTS)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await syncLetters();
  const { counts } = await listLocal({ to: "OFFICE" });
  return NextResponse.json({ unread: counts.unread });
}
