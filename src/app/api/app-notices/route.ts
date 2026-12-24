import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";
import { campusly, campuslyJson, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";

async function guard() {
  const session = await getServerSession(authOptions);
  if (!session) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  if (!hasPermission(session.user.role, Permission.SEND_MESSAGES)) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  const user = session.user as { id?: string; name?: string | null; email?: string | null };
  return { actor: { actorId: user.id ?? user.email ?? "web", actorName: user.name || user.email || "School office" } };
}

// GET - notices and calendar events in the Campusly app, plus classes for the form
export async function GET() {
  const g = await guard();
  if (g.error) return g.error;
  const base = `/schools/${CAMPUSLY_SCHOOL_CODE}`;
  const [notices, events, stats, classes] = await Promise.all([
    campuslyJson<unknown[]>(`${base}/notices`),
    campuslyJson<unknown[]>(`${base}/events`),
    campuslyJson<Record<string, number>>(`${base}/app-stats`),
    prisma.class.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: [{ displayOrder: "asc" }, { name: "asc" }] }),
  ]);
  if (!notices || !events) {
    return NextResponse.json({ error: "Could not reach the mobile app server. Is the Campusly API running?" }, { status: 502 });
  }
  return NextResponse.json({ notices, events, stats: stats ?? {}, classes });
}

// POST { kind: "notice", audience, roles, classId?, title, body, pinned } | { kind: "event", type, title, details?, startDate, endDate }
export async function POST(request: NextRequest) {
  const g = await guard();
  if (g.error) return g.error;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const base = `/schools/${CAMPUSLY_SCHOOL_CODE}`;
  if (body.kind === "notice") {
    return campusly(`${base}/notices`, {
      method: "POST",
      body: {
        ...g.actor,
        audience: body.audience,
        roles: body.roles,
        classId: body.classId || undefined,
        title: body.title,
        body: body.body,
        pinned: !!body.pinned,
      },
    });
  }
  if (body.kind === "event") {
    return campusly(`${base}/events`, {
      method: "POST",
      body: { ...g.actor, type: body.type, title: body.title, details: body.details || undefined, startDate: body.startDate, endDate: body.endDate },
    });
  }
  return NextResponse.json({ error: "Unknown kind" }, { status: 400 });
}
