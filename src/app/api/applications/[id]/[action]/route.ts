import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { campusly, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";

// POST /api/applications/:id/reply { body, close? } | /api/applications/:id/close { closed }
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string; action: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.UPDATE_STUDENT)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id, action } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || (action !== "reply" && action !== "close")) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const b = (await request.json().catch(() => ({}))) as { body?: unknown; close?: unknown; closed?: unknown };
  const user = session.user as { id?: string; name?: string | null; email?: string | null };
  const actor = { actorId: user.id ?? user.email ?? "web", actorName: user.name || user.email || "School office" };
  const payload =
    action === "reply"
      ? { ...actor, body: String(b.body ?? "").slice(0, 4000), close: b.close === true }
      : { ...actor, closed: b.closed === true };
  return campusly(`/schools/${CAMPUSLY_SCHOOL_CODE}/letters/${id}/${action}`, { method: "POST", body: payload });
}
