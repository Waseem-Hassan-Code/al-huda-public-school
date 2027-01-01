// SMS through the school's own phone (the Campusly SMS app): messages are queued on
// the Campusly server, the phone sends them from its SIM and reports back. This
// replaces the USB (ADB) method, where someone had to tap Send on the phone.
import type { Session } from "next-auth";
import { campusly, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";
import { actorOf } from "@/lib/campusly-actor";
import { prisma } from "@/lib/prisma";
import { randomUUID } from "node:crypto";
import { stageSmsBackup, sendSmsBackup, finishSmsBackup } from "@/lib/sms-backup";

export type SmsPhoneInfo = {
  id: string;
  name: string;
  model: string | null;
  sim: string | null;
  battery: number | null;
  charging: boolean | null;
  appVersion: string | null;
  online: boolean;
  lastSeenAt: string | null;
  sentToday: number;
  dailyLimit: number;
};
export type SmsCloudStatus = { phones: SmsPhoneInfo[]; waiting: number; sending: number; today: Record<string, number> };

/** Calls a Campusly SMS route and returns its JSON, or throws its message */
export async function smsCall<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await campusly(`/schools/${CAMPUSLY_SCHOOL_CODE}/sms${path}`, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data?.error || "The SMS service could not be reached"), { status: res.status });
  return data as T;
}

export const smsStatus = () => smsCall<SmsCloudStatus>("/status");

export async function queueSms(session: Session, messages: { id?: string; to: string; body: string; name?: string; ref?: string }[]) {
  type Reply = { queued: number; backup?: boolean; results: { ref?: string; id: string; status: string; error?: string }[] };
  const batch = messages.map((m) => {
    const id = m.id ?? randomUUID();
    return { ...m, id, ref: m.ref ?? id, body: m.body.trim() };
  });
  const actor = actorOf(session);
  const staged = await stageSmsBackup(batch, actor).catch(() => false);
  try {
    const result = await smsCall<Reply>("/send", { method: "POST", body: { ...actor, messages: batch } });
    if (staged) await finishSmsBackup(batch.map((m) => m.id)).catch(() => undefined);
    return result;
  } catch (e) {
    const status = (e as { status?: number }).status;
    if (status !== undefined && status >= 400 && status < 500) {
      if (staged) await finishSmsBackup(batch.map((m) => m.id));
      throw e;
    }
    if (staged && status !== undefined && status >= 500) {
      const backup = await sendSmsBackup<Reply>(batch);
      if (backup) return backup;
    }
    throw e;
  }
}

/**
 * Brings this app's SMS records up to date with what the phone reported
 * (sent, delivered, failed). Only recent messages still in progress are asked about.
 */
export async function syncSmsStatuses(): Promise<number> {
  const open = await prisma.message.findMany({
    where: { type: "SMS", status: "PENDING", externalId: { not: null }, createdAt: { gt: new Date(Date.now() - 7 * 86_400_000) } },
    select: {
      id: true, externalId: true, content: true, recipientPhone: true, recipientName: true,
      sentBy: { select: { id: true, name: true } },
    },
    take: 2000,
  });
  if (!open.length) return 0;
  const rows = await smsCall<{ id: string; status: string; error: string | null; sentAt: string | null; deliveredAt: string | null }[]>("/statuses", {
    method: "POST",
    body: { ids: open.map((o) => o.externalId!) },
  });
  // A previous submission may have timed out before the API stored it.
  // Only replay records created with our stable ID. Legacy provider IDs differ.
  const found = new Set(rows.map((r) => r.id));
  const missing = open.filter((o) => o.externalId === o.id && !found.has(o.id));
  const groups = new Map<string, typeof missing>();
  for (const o of missing) {
    const group = groups.get(o.sentBy.id) ?? [];
    group.push(o);
    groups.set(o.sentBy.id, group);
  }
  for (const group of groups.values()) {
    await smsCall("/send", {
      method: "POST",
      body: {
        actorId: group[0].sentBy.id, actorName: group[0].sentBy.name,
        messages: group.map((o) => ({ id: o.id, ref: o.id, to: o.recipientPhone, body: o.content, name: o.recipientName })),
      },
    });
  }
  const byExternal = new Map(open.map((o) => [o.externalId!, o.id]));
  let changed = 0;
  for (const r of rows) {
    const id = byExternal.get(r.id);
    if (!id) continue;
    const status = r.status === "SENT" ? "SENT" : r.status === "DELIVERED" ? "DELIVERED" : r.status === "FAILED" || r.status === "CANCELLED" ? "FAILED" : null;
    if (!status) continue;
    await prisma.message.update({
      where: { id },
      data: {
        status,
        sentAt: r.sentAt ? new Date(r.sentAt) : undefined,
        deliveredAt: r.deliveredAt ? new Date(r.deliveredAt) : undefined,
        errorMessage: status === "FAILED" ? r.error || "Not sent" : null,
      },
    });
    changed++;
  }
  return changed;
}
