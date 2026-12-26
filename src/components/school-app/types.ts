export interface Notice {
  id: string;
  title: string;
  body: string;
  audienceLabel: string;
  pinned: boolean;
  createdByName: string;
  createdAt: string;
}
export interface CalEvent {
  id: string;
  type: string;
  title: string;
  details: string | null;
  startDate: string;
  endDate: string;
}
export type NoticesData = { notices: Notice[]; events: CalEvent[]; stats: Record<string, number>; classes: { id: string; name: string }[] };

export const EVENT_TYPES = [
  { key: "HOLIDAY", label: "Holiday", color: "#15803d", bg: "#dcfce7" },
  { key: "EVENT", label: "Event", color: "#1a4a9c", bg: "#e0eaff" },
  { key: "EXAM", label: "Exam", color: "#b91c1c", bg: "#fee2e2" },
  { key: "MEETING", label: "Meeting", color: "#6d28d9", bg: "#ede9fe" },
];
export const typeOf = (k: string) => EVENT_TYPES.find((x) => x.key === k) ?? EVENT_TYPES[1];
export const fmtDay = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** Today in Pakistan, yyyy-mm-dd */
export const pkToday = () => new Date(Date.now() + 5 * 3_600_000).toISOString().slice(0, 10);
export const ago = (d: string) => {
  const m = Math.round((Date.now() - new Date(d).getTime()) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  if (m < 10080) return `${Math.round(m / 1440)} d ago`;
  return fmtDay(d);
};

/** Saves through /api/app-notices; returns the error message, or null */
export async function saveNotice(payload: object): Promise<string | null> {
  try {
    const res = await fetch("/api/app-notices", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const d = await res.json().catch(() => ({}));
    return res.ok ? null : d.error || "Could not save";
  } catch {
    return "Could not reach the app service";
  }
}
