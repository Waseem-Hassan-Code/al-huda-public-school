import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { licenseMode } from "@/lib/license/config";

export const dynamic = "force-dynamic";

const fail = (e: unknown) =>
  NextResponse.json({ error: (e as Error).message || "Something went wrong" }, { status: (e as { status?: number }).status ?? 500 });

// GET - this web app's licence (what the menu and the lock screens show)
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const mode = licenseMode();
  const role = (session.user as { role?: string }).role;
  if (mode !== "client") return NextResponse.json({ mode, isSuperAdmin: mode === "owner" && role === "SUPER_ADMIN" });
  try {
    const { status } = await import("@/lib/license/client");
    return NextResponse.json({ mode, isSuperAdmin: false, ...(await status()) });
  } catch (e) {
    return fail(e);
  }
}

// POST - { action: "request", schoolName, city, contactName, phone, email?, students? } | { action: "refresh" }
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (licenseMode() !== "client") return NextResponse.json({ error: "Licence checks are off on this web app" }, { status: 400 });
  const b = (await request.json().catch(() => ({}))) as Record<string, string>;
  try {
    const lic = await import("@/lib/license/client");
    if (b.action === "refresh") {
      await lic.refresh();
      return NextResponse.json(await lic.status());
    }
    if (b.action === "activate") {
      const role = (session.user as { role?: string }).role;
      if (role !== "SUPER_ADMIN" && role !== "ADMIN" && role !== "PRINCIPAL") {
        return NextResponse.json({ error: "Ask the school's admin or principal to enter the access key" }, { status: 403 });
      }
      await lic.activateWithKey(String(b.key ?? ""));
      return NextResponse.json(await lic.status());
    }
    if (b.action === "request") {
      const role = (session.user as { role?: string }).role;
      if (role !== "SUPER_ADMIN" && role !== "ADMIN" && role !== "PRINCIPAL") {
        return NextResponse.json({ error: "Ask the school's admin or principal to send the request" }, { status: 403 });
      }
      if (!b.schoolName?.trim() || !b.city?.trim() || !b.contactName?.trim() || !/^[+\d][\d\s-]{6,}$/.test(b.phone?.trim() ?? "")) {
        return NextResponse.json({ error: "Enter the school name, city, contact person and a phone number" }, { status: 400 });
      }
      await lic.requestAccess({
        schoolName: b.schoolName,
        city: b.city,
        contactName: b.contactName,
        phone: b.phone,
        email: b.email,
        students: Number(b.students) || 0,
      });
      return NextResponse.json(await lic.status());
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return fail(e);
  }
}
