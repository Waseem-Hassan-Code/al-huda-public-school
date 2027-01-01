"use client";
// Shapes and small helpers shared by the SMS Center and the Messaging page's SMS tab.

export type SmsPhone = {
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
/** A phone removed lately: it can be restored with a new link code */
export type RemovedPhone = { id: string; name: string; model: string | null; removedAt: string };
export type SmsStatus = { phones: SmsPhone[]; removed?: RemovedPhone[]; waiting: number; retrying: number; sending: number; today: Record<string, number>; updated?: number; backup?: boolean };
export type SmsItem = {
  id: string;
  to: string;
  name: string | null;
  body: string;
  status: "QUEUED" | "SENDING" | "SENT" | "DELIVERED" | "FAILED" | "CANCELLED";
  error: string | null;
  attempts: number;
  nextAttemptAt: string | null;
  parts: number | null;
  createdAt: string;
  sentAt: string | null;
  deliveredAt: string | null;
  createdByName: string;
};
export type SmsList = { items: SmsItem[]; more: boolean; week: { waiting: number; sent: number; delivered: number; failed: number; cancelled: number } };

export async function smsApi<T>(body?: object, query?: string): Promise<T> {
  const res = await fetch(`/api/sms-phone${query ?? ""}`, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((d as { error?: string }).error || "The SMS service could not be reached");
  return d as T;
}

export const ago = (d: string | null) => {
  if (!d) return "never";
  const m = Math.round((Date.now() - new Date(d).getTime()) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return new Date(d).toLocaleDateString("en-PK", { day: "numeric", month: "short" });
};
export const clock = (d: string | null) => (d ? new Date(d).toLocaleTimeString("en-PK", { hour: "numeric", minute: "2-digit" }) : "");
export const when = (d: string) => {
  const x = new Date(d);
  const today = new Date().toDateString() === x.toDateString();
  return today ? clock(d) : x.toLocaleString("en-PK", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
};
/** +923001234567 -> 0300 1234567 */
export const pkNumber = (n: string) => {
  const m = /^\+92(3\d{2})(\d{7})$/.exec(n);
  return m ? `0${m[1]} ${m[2]}` : n;
};

/** How an SMS is doing, in words and colours */
export function smsState(m: SmsItem): { label: string; detail: string | null; color: string; bg: string } {
  switch (m.status) {
    case "QUEUED":
      if (m.nextAttemptAt && new Date(m.nextAttemptAt).getTime() > Date.now())
        return { label: `Retrying at ${clock(m.nextAttemptAt)}`, detail: `${m.error ?? "Not sent"} · try ${m.attempts + 1} of 4`, color: "#b45309", bg: "#fef3c7" };
      return { label: "Waiting", detail: m.attempts ? `Try ${m.attempts + 1} of 4` : null, color: "#1d4ed8", bg: "#dbeafe" };
    case "SENDING":
      return { label: "Sending", detail: null, color: "#1d4ed8", bg: "#dbeafe" };
    case "SENT":
      return { label: "Sent", detail: m.sentAt ? `at ${clock(m.sentAt)}${m.parts && m.parts > 1 ? ` · ${m.parts} parts` : ""}` : null, color: "#15803d", bg: "#dcfce7" };
    case "DELIVERED":
      return { label: "Delivered", detail: m.deliveredAt ? `at ${clock(m.deliveredAt)}` : null, color: "#047857", bg: "#d1fae5" };
    case "FAILED":
      return { label: "Failed", detail: m.error, color: "#b91c1c", bg: "#fee2e2" };
    default:
      return { label: "Cancelled", detail: null, color: "#475569", bg: "#e2e8f0" };
  }
}
