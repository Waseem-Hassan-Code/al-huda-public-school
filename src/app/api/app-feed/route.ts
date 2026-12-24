import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { campusly, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";

// GET - feed settings, posts waiting for approval, reports and recent posts
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.SEND_MESSAGES)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return campusly(`/schools/${CAMPUSLY_SCHOOL_CODE}/feed`);
}

// PUT - feed settings (switch on/off, approval, parent comments, blocked words)
export async function PUT(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.MANAGE_SETTINGS)) {
    return NextResponse.json({ error: "Only staff who manage settings can change this" }, { status: 403 });
  }
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  return campusly(`/schools/${CAMPUSLY_SCHOOL_CODE}/feed/settings`, {
    method: "PUT",
    body: {
      enabled: !!b.enabled,
      studentPostsNeedApproval: !!b.studentPostsNeedApproval,
      parentsCanComment: !!b.parentsCanComment,
      blockedWords: Array.isArray(b.blockedWords) ? b.blockedWords : [],
    },
  });
}
