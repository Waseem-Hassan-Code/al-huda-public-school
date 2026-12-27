import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { listLocal, syncLetters } from "@/lib/letter-archive";

// GET /api/applications?status=OPEN|CLOSED&to=OFFICE|TEACHER - applications from parents and students.
// Copies what is new from the Campusly server into this school's database, then lists from there
// (the server deletes them after 30 days; the school keeps them).
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.VIEW_STUDENTS)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const sync = await syncLetters(true);
  const sp = request.nextUrl.searchParams;
  const data = await listLocal({ status: sp.get("status"), to: sp.get("to") });
  return NextResponse.json({ ...data, offline: !sync.ok ? (sync.error ?? "The Campusly server could not be reached") : null });
}
