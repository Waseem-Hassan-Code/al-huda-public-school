import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { actorOf } from "@/lib/campusly-actor";
import { queueSms, smsCall, smsStatus, syncSmsStatuses } from "@/lib/sms-cloud";
import { smsBackupList, smsBackupStatus } from "@/lib/sms-backup";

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
    const sp = request.nextUrl.searchParams;
    if (sp.get("app")) return NextResponse.json(await smsCall("/app"));
    // ?list=1&status=FAILED&q=ali&before=<time>: the SMS Center's list
    if (sp.get("list")) {
      const qs = new URLSearchParams();
      for (const k of ["status", "q", "before", "limit"]) {
        const v = sp.get(k);
        if (v) qs.set(k, v.slice(0, 60));
      }
      await syncSmsStatuses().catch(() => 0);
      try {
        return NextResponse.json(await smsCall(`/messages?${qs}`));
      } catch (e) {
        if (((e as { status?: number }).status ?? 0) >= 500) {
          const backup = await smsBackupList(qs);
          if (backup) return NextResponse.json(backup);
        }
        throw e;
      }
    }
    const [status, updated] = await Promise.all([smsStatus(), syncSmsStatuses().catch(() => 0)]);
    return NextResponse.json({ ...status, updated });
  } catch (e) {
    if (((e as { status?: number }).status ?? 0) >= 500) {
      const backup = await smsBackupStatus();
      if (backup) return NextResponse.json({ backup: true, phones: [], waiting: backup.pending, sending: 0, retrying: 0, today: {} });
    }
    return fail(e);
  }
}

// POST /api/sms-phone { action: "pair-code" | "ping" | "retry" | "cancel" | "remove" | "limit" | "send", id?, ids?, all?, dailyLimit?, numbers?, body? }
export async function POST(request: NextRequest) {
  const g = await guard();
  if (g.error) return g.error;
  const b = (await request.json().catch(() => ({}))) as { action?: string; id?: string; ids?: string[]; all?: boolean; dailyLimit?: number; numbers?: string[]; body?: string };
  const ids = Array.isArray(b.ids) ? b.ids.filter((x) => /^[0-9a-f-]{36}$/i.test(String(x))).slice(0, 2000) : undefined;
  try {
    switch (b.action) {
      // Typed numbers (no student): the SMS Center keeps the record
      case "send": {
        const text = String(b.body ?? "").trim();
        const numbers = [...new Set((Array.isArray(b.numbers) ? b.numbers : []).map((n) => String(n).replace(/\D/g, "")).filter((n) => /^03\d{9}$/.test(n)))].slice(0, 50);
        if (!numbers.length) return NextResponse.json({ error: "Enter a mobile number (03XX-XXXXXXX)" }, { status: 400 });
        if (!text) return NextResponse.json({ error: "Write the message first" }, { status: 400 });
        if (text.length > 1000) return NextResponse.json({ error: "The message is too long" }, { status: 400 });
        return NextResponse.json(await queueSms(g.session!, numbers.map((to) => ({ to, body: text }))));
      }
      // b.id: restore that (removed or re-installed) phone instead of adding another
      case "pair-code":
        return NextResponse.json(
          await smsCall("/pair-code", { method: "POST", body: { ...actorOf(g.session!), ...(/^[0-9a-f-]{36}$/i.test(b.id ?? "") ? { restorePhoneId: b.id } : {}) } })
        );
      // Ask the phone to answer now
      case "ping":
        if (!/^[0-9a-f-]{36}$/i.test(b.id ?? "")) break;
        return NextResponse.json(await smsCall(`/phones/${b.id}/ping`, { method: "POST", body: {} }));
      case "retry":
        return NextResponse.json(await smsCall("/retry", { method: "POST", body: b.all ? { all: true } : { ids } }));
      case "cancel":
        return NextResponse.json(await smsCall("/cancel", { method: "POST", body: ids?.length ? { ids } : { all: true } }));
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
