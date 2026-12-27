import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { keepThread, markGone, server, threadLocal } from "@/lib/letter-archive";

// POST /api/applications/:id/reply { body, close? } | /api/applications/:id/close { closed }
// Sent through the Campusly server (which tells the family's phone); kept in this school's database.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string; action: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.UPDATE_STUDENT)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id, action } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || (action !== "reply" && action !== "close")) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const b = (await request.json().catch(() => ({}))) as { body?: unknown; close?: unknown; closed?: unknown };
  const user = session.user as { id?: string; name?: string | null; email?: string | null };
  const actor = { actorId: user.id ?? user.email ?? "web", actorName: user.name || user.email || "School office" };
  const payload = action === "reply" ? { ...actor, body: String(b.body ?? "").slice(0, 4000), close: b.close === true } : { ...actor, closed: b.closed === true };

  const res = await server<{ letter: never; messages: never[] }>(`/${id}/${action}`, { method: "POST", body: payload });
  if (res.status === 404) {
    await markGone(id);
    return NextResponse.json({ error: "This application is older than 30 days and only kept here, so it cannot be answered. The family can write a new one." }, { status: 410 });
  }
  if (res.status >= 400) return NextResponse.json({ error: res.data?.error || "Could not send it" }, { status: res.status });
  await keepThread(res.data);
  return NextResponse.json(await threadLocal(id));
}
