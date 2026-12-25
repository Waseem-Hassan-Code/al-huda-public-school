import { requestBrand } from "@/lib/web-brand-server";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { SCHOOL } from "@/lib/school-info";

export const dynamic = "force-dynamic";

// The school's own name and details (Settings > School), used on certificates,
// letters, admission forms and every printed page. Kept in the database
// (SchoolSettings), so every computer and the desktop app print the same.

export interface SchoolInfo {
  name: string;
  nameUrdu: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  website: string;
}

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);

async function read(): Promise<SchoolInfo> {
  const s = await prisma.schoolSettings.findFirst().catch(() => null);
  // Another school in the online app: its own name until it fills in Settings, never Al-Huda's
  const b = await requestBrand();
  if (!b.home) {
    return {
      name: s?.schoolName?.trim() || b.name,
      nameUrdu: s?.schoolNameUrdu?.trim() || "",
      address: s?.address?.trim() || "",
      city: s?.city ?? "",
      phone: s?.phone ?? "",
      email: s?.email ?? "",
      website: s?.website ?? "",
    };
  }
  return {
    // A school that has not filled in Settings yet keeps the printed name it always had
    name: s?.schoolName?.trim() || SCHOOL.name,
    nameUrdu: s?.schoolNameUrdu?.trim() || SCHOOL.nameUrdu,
    address: s?.address?.trim() || SCHOOL.address,
    city: s?.city ?? "",
    phone: s?.phone ?? "",
    email: s?.email ?? "",
    website: s?.website ?? "",
  };
}

// GET - any signed-in user (printing needs it)
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ data: await read() });
}

// PUT { name, nameUrdu, address, city, phone, email, website } - staff who manage settings
export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const custom = (session.user as { permissions?: string[] }).permissions;
  if (!hasPermission(session.user.role as string, Permission.MANAGE_SETTINGS, custom)) {
    return NextResponse.json({ error: "Only staff who manage settings can change the school's details" }, { status: 403 });
  }
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const name = clean(b.name, 120);
  if (!name || name.length < 3) return NextResponse.json({ error: "Enter the school's name" }, { status: 400 });
  const data = {
    schoolName: name,
    schoolNameUrdu: clean(b.nameUrdu, 120) ?? "",
    address: clean(b.address, 250) || null,
    ...(clean(b.city, 60) ? { city: clean(b.city, 60)! } : {}),
    phone: clean(b.phone, 40) || null,
    email: clean(b.email, 120) || null,
    website: clean(b.website, 120) || null,
  };
  const row = await prisma.schoolSettings.findFirst({ select: { id: true } });
  if (row) await prisma.schoolSettings.update({ where: { id: row.id }, data });
  else await prisma.schoolSettings.create({ data });
  return NextResponse.json({ data: await read() });
}
