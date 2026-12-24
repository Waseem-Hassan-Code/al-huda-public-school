import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { campusly, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";

const ACTIONS = ["accept", "decline", "leave"];

// POST /api/app-network/groups/:gid/accept|decline|leave - the school decides whether it takes part
export async function POST(_: NextRequest, { params }: { params: Promise<{ gid: string; action: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.MANAGE_SETTINGS)) {
    return NextResponse.json({ error: "Only staff who manage settings can decide this" }, { status: 403 });
  }
  const { gid, action } = await params;
  if (!ACTIONS.includes(action) || !/^[0-9a-f-]{36}$/i.test(gid)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const user = session.user as { id?: string; name?: string | null; email?: string | null };
  const res = await campusly(`/schools/${CAMPUSLY_SCHOOL_CODE}/network/groups/${gid}/${action}`, {
    method: "POST",
    body: { actorId: user.id ?? user.email ?? "web", actorName: user.name || user.email || "School office" },
  });
  return res.ok ? NextResponse.json({ ok: true }) : res;
}
