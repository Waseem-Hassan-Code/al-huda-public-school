import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { licenseMode, today } from "@/lib/license/config";
import * as owner from "@/lib/license/owner";

export const dynamic = "force-dynamic";

async function superAdmin() {
  const session = await getServerSession(authOptions);
  if (!session) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  if (licenseMode() !== "owner") return { error: NextResponse.json({ error: "Super admin is only on Al-Huda's own web app (CAMPUSLY_LICENSE=owner)" }, { status: 404 }) };
  if ((session.user as { role?: string }).role !== "SUPER_ADMIN") return { error: NextResponse.json({ error: "Only the super admin can do this" }, { status: 403 }) };
  return { by: session.user?.name || session.user?.email || "super admin" };
}
const fail = (e: unknown) =>
  NextResponse.json({ error: (e as Error).message || "Something went wrong" }, { status: (e as { status?: number }).status ?? 500 });
const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const num = (v: unknown) => (v === undefined || v === null || v === "" ? undefined : Number(v));

// GET - every school with its licence, and the contact text shown to schools
export async function GET() {
  const a = await superAdmin();
  if (a.error) return a.error;
  try {
    const [schools, contact] = await Promise.all([owner.listSchools(), owner.getContact()]);
    return NextResponse.json({ schools, contact, today: today() });
  } catch (e) {
    return fail(e);
  }
}

// POST - { action, id, ... }
export async function POST(request: NextRequest) {
  const a = await superAdmin();
  if (a.error) return a.error;
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = String(b.id ?? "");
  try {
    switch (b.action) {
      case "approve": {
        const fee = num(b.monthlyFee);
        if (fee === undefined || !(fee >= 0) || !isDate(b.paidUntil)) return NextResponse.json({ error: "Enter the monthly fee and the first paid-until date" }, { status: 400 });
        await owner.approve(id, { monthlyFee: fee, paidUntil: b.paidUntil, graceDays: num(b.graceDays) }, a.by);
        break;
      }
      case "reject":
        await owner.reject(id, String(b.reason ?? ""));
        break;
      case "suspend":
        await owner.suspend(id, String(b.reason ?? ""));
        break;
      case "unsuspend":
        await owner.unsuspend(id);
        break;
      case "update": {
        if (b.paidUntil !== undefined && !isDate(b.paidUntil)) return NextResponse.json({ error: "Paid-until must be a date" }, { status: 400 });
        await owner.update(id, {
          monthlyFee: num(b.monthlyFee),
          graceDays: num(b.graceDays),
          paidUntil: b.paidUntil as string | undefined,
          notes: b.notes as string | undefined,
          schoolName: b.schoolName as string | undefined,
          phone: b.phone as string | undefined,
        });
        break;
      }
      case "payment": {
        const amount = num(b.amount);
        const months = num(b.months);
        if (!amount || amount <= 0 || !months || !Number.isInteger(months) || months < 1 || months > 36 || !b.method) {
          return NextResponse.json({ error: "Enter the amount, the months it covers (1 to 36) and how it was paid" }, { status: 400 });
        }
        if (b.paidOn !== undefined && b.paidOn !== "" && !isDate(b.paidOn)) return NextResponse.json({ error: "Paid on must be a date" }, { status: 400 });
        const r = await owner.recordPayment(
          id,
          { amount, months, method: String(b.method), reference: b.reference ? String(b.reference) : undefined, paidOn: (b.paidOn as string) || undefined },
          a.by
        );
        return NextResponse.json({ ok: true, ...r });
      }
      case "payments":
        return NextResponse.json({ payments: await owner.payments(id) });
      case "contact":
        await owner.setContact(String(b.contact ?? ""));
        break;
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
