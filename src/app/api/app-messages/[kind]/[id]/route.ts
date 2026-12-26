import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { campusly, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";
import { actorOf } from "@/lib/campusly-actor";

type Ctx = { params: Promise<{ kind: string; id: string }> };

async function check(kind: string, id: string, write: boolean) {
  const session = await getServerSession(authOptions);
  if (!session) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  if ((kind !== "students" && kind !== "teachers") || !/^[0-9a-f-]{36}$/i.test(id)) return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  const needed = write ? Permission.SEND_MESSAGES : kind === "teachers" ? Permission.VIEW_TEACHERS : Permission.VIEW_STUDENTS;
  if (!hasPermission(session.user.role, needed)) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { session };
}

// GET /api/app-messages/students/:id - messages sent to this student's family from the App control tab
export async function GET(_: NextRequest, { params }: Ctx) {
  const { kind, id } = await params;
  const c = await check(kind, id, false);
  if (c.error) return c.error;
  return campusly(`/schools/${CAMPUSLY_SCHOOL_CODE}/app-messages/${kind}/${id}`);
}

// POST /api/app-messages/students/:id { audience, kind, title, body } - to their phones (push and app inbox)
export async function POST(request: NextRequest, { params }: Ctx) {
  const { kind, id } = await params;
  const c = await check(kind, id, true);
  if (c.error) return c.error;
  const b = (await request.json().catch(() => ({}))) as { audience?: string; kind?: string; title?: string; body?: string };
  return campusly(`/schools/${CAMPUSLY_SCHOOL_CODE}/app-messages/${kind}/${id}`, {
    method: "POST",
    body: { ...actorOf(c.session!), audience: b.audience, kind: b.kind ?? "MESSAGE", title: (b.title ?? "").slice(0, 100), body: (b.body ?? "").slice(0, 500) },
  });
}
