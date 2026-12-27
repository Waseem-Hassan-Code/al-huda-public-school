import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";
import { keepThread, markGone, server, syncLetters, threadLocal } from "@/lib/letter-archive";

// GET /api/applications/:id - one application with every reply. Opening it tells the
// server it was read (the parent sees "Seen by school"); the school's copy answers even
// after the server deleted it.
export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.VIEW_STUDENTS)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const res = await server<{ letter: never; messages: never[] }>(`/${id}`);
  if (res.status < 400) {
    await keepThread(res.data);
    // Read here now (the next copy from the server says the same)
    await prisma.letterArchive.updateMany({ where: { id, toKind: "OFFICE" }, data: { staffReadAt: new Date() } });
  } else if (res.status === 404) {
    await markGone(id);
  } else {
    await syncLetters();
  }
  const t = await threadLocal(id);
  if (!t) return NextResponse.json({ error: res.data?.error || "Application not found" }, { status: 404 });
  return NextResponse.json(t);
}
