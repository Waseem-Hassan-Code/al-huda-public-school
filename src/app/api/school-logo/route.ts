import { requestBrand } from "@/lib/web-brand-server";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// The school's logo for every screen and printout (sidebar, sign-in, certificates,
// vouchers, receipts, letters). A logo uploaded in Settings wins; otherwise the
// pictures that come with the app. ?bw=1 = black and white version, ?round=1 = round icon.
const MAX_BYTES = 400 * 1024;
const DATA_URL = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/;

export async function GET(req: NextRequest) {
  const settings = await prisma.schoolSettings.findFirst({ select: { logo: true } }).catch(() => null);
  const m = settings?.logo?.match(DATA_URL);
  if (m) {
    return new NextResponse(new Uint8Array(Buffer.from(m[2], "base64")), { headers: { "Content-Type": m[1], "Cache-Control": "no-cache" } });
  }
  const q = req.nextUrl.searchParams;
  const home = (await requestBrand()).home;
  const file = home
    ? q.get("bw") ? "print-logo-bw.png" : q.get("round") ? "SchoolLogo.png" : "print-logo.png"
    : q.get("bw") ? "campusly-print-bw.png" : q.get("round") ? "campusly-logo.png" : "campusly-print.png";
  const bytes = await readFile(join(process.cwd(), "public", file)).catch(() => null);
  if (!bytes) return NextResponse.json({ error: "No logo" }, { status: 404 });
  return new NextResponse(new Uint8Array(bytes), { headers: { "Content-Type": "image/png", "Cache-Control": "no-cache" } });
}

async function allowed() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.MANAGE_SETTINGS)) return NextResponse.json({ error: "Only staff who manage settings can change the logo" }, { status: 403 });
  return null;
}

async function save(logo: string | null) {
  const row = await prisma.schoolSettings.findFirst({ select: { id: true } });
  if (row) await prisma.schoolSettings.update({ where: { id: row.id }, data: { logo } });
  else await prisma.schoolSettings.create({ data: { logo } });
}

// POST { logo: "data:image/png;base64,..." } - PNG, JPEG or WebP, up to 400 KB
export async function POST(req: NextRequest) {
  const no = await allowed();
  if (no) return no;
  const b = (await req.json().catch(() => ({}))) as { logo?: string };
  const m = typeof b.logo === "string" ? b.logo.match(DATA_URL) : null;
  if (!m) return NextResponse.json({ error: "Choose a PNG, JPG or WebP picture" }, { status: 400 });
  if (Buffer.from(m[2], "base64").length > MAX_BYTES) return NextResponse.json({ error: "The picture is too big: keep it under 400 KB" }, { status: 400 });
  await save(b.logo!);
  return NextResponse.json({ ok: true });
}

// DELETE - back to the pictures that come with the app
export async function DELETE() {
  const no = await allowed();
  if (no) return no;
  await save(null);
  return NextResponse.json({ ok: true });
}
