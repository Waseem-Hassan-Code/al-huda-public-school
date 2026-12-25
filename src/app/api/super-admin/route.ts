import { NextRequest, NextResponse } from "next/server";
import { licenseMode, today } from "@/lib/license/config";
import * as owner from "@/lib/license/owner";
import { superAdminSession } from "@/lib/license/super-auth";
import * as cloud from "@/lib/license/campusly-owner";

export const dynamic = "force-dynamic";

// Signed in to the super admin portal (its own sign-in, not a school user)
async function superAdmin() {
  if (licenseMode() !== "owner") return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  const session = await superAdminSession();
  if (!session) return { error: NextResponse.json({ error: "Please sign in" }, { status: 401 }) };
  return { by: session.email };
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
    let warning: string | null = null;
    switch (b.action) {
      case "create": {
        const fee = num(b.monthlyFee);
        const str = (k: string) => String(b[k] ?? "").trim();
        if (!str("schoolName") || !str("city") || !str("contactName") || !str("phone")) {
          return NextResponse.json({ error: "Enter the school name, city, contact person and phone" }, { status: 400 });
        }
        if (!/^[A-Za-z][A-Za-z0-9]{1,9}_[A-Za-z0-9]{4,6}$/.test(str("schoolCode"))) {
          return NextResponse.json({ error: "School code: the school's initials, _ and 4 to 6 letters or digits (e.g. IMS_7K3Q9A)" }, { status: 400 });
        }
        if (fee === undefined || !(fee >= 0) || !isDate(b.paidUntil)) return NextResponse.json({ error: "Enter the monthly fee and the first paid-until date" }, { status: 400 });
        const created = await owner.createSchool(
          {
            schoolCode: str("schoolCode"),
            schoolName: str("schoolName"),
            city: str("city"),
            contactName: str("contactName"),
            phone: str("phone"),
            email: str("email"),
            students: num(b.students) ?? 0,
            monthlyFee: fee,
            paidUntil: b.paidUntil,
            graceDays: num(b.graceDays),
          },
          a.by
        );
        return NextResponse.json({ ok: true, ...created });
      }
      case "approve": {
        const fee = num(b.monthlyFee);
        if (fee === undefined || !(fee >= 0) || !isDate(b.paidUntil)) return NextResponse.json({ error: "Enter the monthly fee and the first paid-until date" }, { status: 400 });
        warning = await owner.approve(id, { monthlyFee: fee, paidUntil: b.paidUntil, graceDays: num(b.graceDays) }, a.by);
        break;
      }
      case "starter": {
        const r = await owner.addStarterData(id);
        return NextResponse.json({ ...r, ok: true });
      }
      case "reset-password": {
        const r = await owner.resetAdminPassword(id);
        return NextResponse.json({ ok: true, adminUsername: r.username, adminPassword: r.password });
      }
      case "delete": {
        const r = await owner.deleteSchool(id, String(b.confirm ?? ""));
        return NextResponse.json({ ...r, ok: true });
      }
      case "reject":
        await owner.reject(id, String(b.reason ?? ""));
        break;
      case "suspend":
        warning = await owner.suspend(id, String(b.reason ?? ""));
        break;
      case "unsuspend":
        warning = await owner.unsuspend(id);
        break;
      case "update": {
        if (b.paidUntil !== undefined && !isDate(b.paidUntil)) return NextResponse.json({ error: "Paid-until must be a date" }, { status: 400 });
        warning = await owner.update(id, {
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
        return NextResponse.json({ ...r, ok: true });
      }
      case "payments":
        return NextResponse.json({ payments: await owner.payments(id) });
      // ---- Platform tabs (the Campusly server) ----
      case "overview":
        return NextResponse.json({ overview: await cloud.cloudOverview() });
      case "databases":
        return NextResponse.json({ databases: await cloud.cloudDatabases() });
      case "devices":
        return NextResponse.json({ devices: await cloud.cloudDevices(String(b.code ?? "")) });
      case "revoke-device":
        await cloud.cloudRevokeDevice(String(b.code ?? ""), String(b.deviceId ?? ""));
        return NextResponse.json({ ok: true });
      case "pause": {
        const r = await owner.pause(id, String(b.reason ?? ""));
        return NextResponse.json({ ...r, ok: true });
      }
      case "restore": {
        const r = await owner.restore(id);
        return NextResponse.json({ ...r, ok: true });
      }
      case "audit":
        return NextResponse.json({ audit: await cloud.cloudAudit(b.code ? String(b.code) : undefined) });
      case "signups":
        return NextResponse.json({ signups: await cloud.cloudSignups(String(b.status ?? "ALL")) });
      case "approve-signup": {
        const fee = num(b.monthlyFee);
        if (!/^[A-Za-z][A-Za-z0-9]{1,9}_[A-Za-z0-9]{4,6}$/.test(String(b.schoolCode ?? ""))) {
          return NextResponse.json({ error: "School code: the school's initials, _ and 4 to 6 letters or digits (e.g. IMS_7K3Q9A)" }, { status: 400 });
        }
        if (fee === undefined || !(fee >= 0) || !isDate(b.paidUntil)) return NextResponse.json({ error: "Enter the monthly fee and the first paid-until date" }, { status: 400 });
        const r = await owner.approveSignup(String(b.signupId ?? ""), { schoolCode: String(b.schoolCode), monthlyFee: fee, paidUntil: b.paidUntil, graceDays: num(b.graceDays) }, a.by);
        return NextResponse.json({ ...r, ok: true });
      }
      case "reject-signup":
        await cloud.cloudSignupRejected(String(b.signupId ?? ""), String(b.reason ?? ""));
        break;
      case "contact":
        await owner.setContact(String(b.contact ?? ""));
        break;
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
    return NextResponse.json({ ok: true, warning });
  } catch (e) {
    return fail(e);
  }
}
