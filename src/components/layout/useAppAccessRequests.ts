"use client";

// Mobile app access requests waiting for the office (App Access page).
// Checked every 30 seconds while the app is open; a new request shows a pop-up
// in the app and a Windows notification. Shared by the top bar bell and the menu.
import { useEffect, useState } from "react";
import { toast } from "sonner";

export interface AccessRequest {
  id: string;
  role: "STUDENT" | "PARENT" | "TEACHER";
  user: { name: string };
  createdAt: string;
}

const ROLE: Record<string, string> = { STUDENT: "Student", PARENT: "Parent", TEACHER: "Teacher" };

let items: AccessRequest[] = [];
let started = false;
let seen: Set<string> | null = null; // null until the first check (old requests do not pop up)
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<(l: AccessRequest[]) => void>();

function announce(fresh: AccessRequest[], open: () => void) {
  if (!fresh.length) return;
  const one = fresh.length === 1 ? fresh[0] : null;
  const title = one ? "New app access request" : `${fresh.length} new app access requests`;
  const body = one ? `${one.user.name} (${ROLE[one.role] ?? one.role}) asked to use the mobile app.` : "Students, parents or teachers asked to use the mobile app.";
  toast.info(title, { description: body, duration: 10000, action: { label: "Review", onClick: open } });
  // Windows notification too, so it is seen when the app is in the background
  try {
    if (typeof Notification === "undefined") return;
    const show = () => {
      const n = new Notification(title, { body, tag: "app-access", icon: "/api/school-logo?round=1" });
      n.onclick = () => {
        window.focus();
        open();
      };
    };
    if (Notification.permission === "granted") show();
    else if (Notification.permission === "default") void Notification.requestPermission().then((p) => p === "granted" && show());
  } catch {
    // notifications not available
  }
}

async function check(open: () => void) {
  try {
    const res = await fetch("/api/app-access?status=PENDING", { cache: "no-store" });
    if (!res.ok) {
      // No permission, or the mobile app service is not reachable: stop asking (403) or try later
      if (res.status === 403 && timer) (clearInterval(timer), (timer = null));
      return;
    }
    const data = (await res.json()) as { items?: AccessRequest[] };
    const list = data.items ?? [];
    if (seen) announce(list.filter((i) => !seen!.has(i.id)), open);
    seen = new Set([...(seen ?? []), ...list.map((i) => i.id)]);
    items = list;
    listeners.forEach((f) => f(items));
  } catch {
    // offline: try again next time
  }
}

/** Pending requests; `open` is how to get to the App Access page. Polling starts with the first user. */
export function useAppAccessRequests(enabled: boolean, open: () => void): AccessRequest[] {
  const [list, setList] = useState(items);
  useEffect(() => {
    if (!enabled) return;
    listeners.add(setList);
    if (!started) {
      started = true;
      void check(open);
      timer = setInterval(() => void check(open), 30_000);
    }
    return () => {
      listeners.delete(setList);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
  return list;
}

/** After approving or rejecting on the App Access page, refresh the count straight away. */
export function refreshAppAccessRequests() {
  void check(() => undefined);
}
