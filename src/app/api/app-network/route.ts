import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { campusly, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";

// GET - groups shared with other schools: settings, invitations, groups we take part in
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.SEND_MESSAGES)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return campusly(`/schools/${CAMPUSLY_SCHOOL_CODE}/network`);
}

// PUT - switch groups with other schools on or off, and whether students may join
export async function PUT(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.MANAGE_SETTINGS)) {
    return NextResponse.json({ error: "Only staff who manage settings can change this" }, { status: 403 });
  }
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const user = session.user as { id?: string; name?: string | null; email?: string | null };
  return campusly(`/schools/${CAMPUSLY_SCHOOL_CODE}/network/settings`, {
    method: "PUT",
    body: {
      enabled: !!b.enabled,
      studentsMayJoin: !!b.studentsMayJoin,
      actorId: user.id ?? user.email ?? "web",
      actorName: user.name || user.email || "School office",
    },
  });
}
