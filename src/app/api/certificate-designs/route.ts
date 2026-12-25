import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

// Saved certificate designs, one per certificate type.
// GET              -> { data: { [typeId]: design } }
// PUT { typeId, design } -> save as the default for that certificate
// DELETE ?typeId=  -> back to the built-in look
const ID = /^[a-z0-9-]{1,40}$/;
const MAX = 8 * 1024;

async function session(write: boolean) {
  const s = await getServerSession(authOptions);
  if (!s) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const role = s.user.role as string;
  const custom = (s.user as { permissions?: string[] }).permissions;
  const can = (p: Permission) => hasPermission(role, p, custom);
  if (!can(Permission.VIEW_STUDENTS)) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  if (write && !can(Permission.UPDATE_STUDENT) && !can(Permission.MANAGE_SETTINGS)) {
    return { error: NextResponse.json({ error: "You can't change certificate designs" }, { status: 403 }) };
  }
  return { s };
}

export async function GET() {
  const a = await session(false);
  if (a.error) return a.error;
  const rows = await prisma.certificateDesign.findMany().catch(() => []);
  const data: Record<string, unknown> = {};
  for (const r of rows) {
    try {
      data[r.id] = JSON.parse(r.design);
    } catch {
      /* skip a broken row */
    }
  }
  return NextResponse.json({ data });
}

export async function PUT(req: NextRequest) {
  const a = await session(true);
  if (a.error) return a.error;
  const b = (await req.json().catch(() => ({}))) as { typeId?: string; design?: unknown };
  if (!b.typeId || !ID.test(b.typeId) || !b.design || typeof b.design !== "object") {
    return NextResponse.json({ error: "Invalid design" }, { status: 400 });
  }
  const design = JSON.stringify(b.design);
  if (design.length > MAX) return NextResponse.json({ error: "Design is too large" }, { status: 400 });
  await prisma.certificateDesign.upsert({ where: { id: b.typeId }, create: { id: b.typeId, design }, update: { design } });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const a = await session(true);
  if (a.error) return a.error;
  const id = req.nextUrl.searchParams.get("typeId") ?? "";
  if (!ID.test(id)) return NextResponse.json({ error: "Invalid certificate" }, { status: 400 });
  await prisma.certificateDesign.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
}
