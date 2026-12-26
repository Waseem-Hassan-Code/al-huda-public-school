import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { actorOf } from "@/lib/campusly-actor";
import { smsCall, smsStatus, syncSmsStatuses } from "@/lib/sms-cloud";

async function guard() {
  const session = await getServerSession(authOptions);
  if (!session) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  if (!hasPermission(session.user.role, Permission.SEND_MESSAGES)) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { session };
}
const fail = (e: unknown) => NextResponse.json({ error: (e as Error).message }, { status: (e as { status?: number }).status ?? 502 });

// GET /api/sms-phone?app=1 - the Campusly SMS app to install on the phone
// GET /api/sms-phone - the school's SMS phone(s), what is waiting, today's counts;
// also updates this app's SMS records with what the phone reported
export async function GET(request: NextRequest) {
  const g = await guard();
  if (g.error) return g.error;
  try {
    // ?app=1: the Campusly SMS app to install (version, download link, QR code)
    if (request.nextUrl.searchParams.get("app")) return NextResponse.json(await smsCall("/app"));
    const [status, updated] = await Promise.all([smsStatus(), syncSmsStatuses().catch(() => 0)]);
    return NextResponse.json({ ...status, updated });
  } catch (e) {
    return fail(e);
  }
}

// POST /api/sms-phone { action: "pair-code" | "cancel" | "remove" | "limit", id?, dailyLimit? }
export async function POST(request: NextRequest) {
  const g = await guard();
  if (g.error) return g.error;
  const b = (await request.json().catch(() => ({}))) as { action?: string; id?: string; dailyLimit?: number };
  try {
    switch (b.action) {
      case "pair-code":
        return NextResponse.json(await smsCall("/pair-code", { method: "POST", body: actorOf(g.session!) }));
      case "cancel":
        return NextResponse.json(await smsCall("/cancel", { method: "POST", body: {} }));
      case "remove":
        if (!/^[0-9a-f-]{36}$/i.test(b.id ?? "")) break;
        return NextResponse.json(await smsCall(`/phones/${b.id}/remove`, { method: "POST", body: {} }));
      case "limit":
        if (!/^[0-9a-f-]{36}$/i.test(b.id ?? "") || !Number.isInteger(b.dailyLimit)) break;
        return NextResponse.json(await smsCall(`/phones/${b.id}/limit`, { method: "POST", body: { dailyLimit: b.dailyLimit } }));
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return fail(e);
  }
}
