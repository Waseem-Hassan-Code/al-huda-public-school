import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { campusly, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";

// DELETE /api/app-notices/notices/:id or /api/app-notices/events/:id
export async function DELETE(_: NextRequest, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.SEND_MESSAGES)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { kind, id } = await params;
  if (!["notices", "events"].includes(kind) || !/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const res = await campusly(`/schools/${CAMPUSLY_SCHOOL_CODE}/${kind}/${id}`, { method: "DELETE" });
  return res.status === 200 || res.status === 204 ? NextResponse.json({ ok: true }) : res;
}
