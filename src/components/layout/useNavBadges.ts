"use client";

// Red counts on the menu for everything new or waiting (see /api/nav-badges).
// Checked every minute, when the window comes back into view and when the desktop
// app has synced new data. Pages that count "new since you last looked" are marked
// seen while open, on this computer, per signed-in person.
import { useEffect, useState } from "react";

/** Pages whose count is "new since you last opened it" */
export const SEEN_PAGES = ["/fees/payments", "/app-payments"] as const;

type Counts = Record<string, number>;

let counts: Counts = {};
let started = false;
let user = "";
let current = "";
let lastCheck = 0;
const listeners = new Set<(c: Counts) => void>();

const key = () => `nav-seen:v1:${user}`;

function readSeen(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(key()) || "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

function writeSeen(seen: Record<string, string>) {
  try {
    localStorage.setItem(key(), JSON.stringify(seen));
  } catch {
    // private mode or storage full: counts start again next time
  }
}

/** The page is open: what was new there is now seen */
function markSeen(path: string) {
  const page = SEEN_PAGES.find((p) => path === p || path.startsWith(`${p}/`));
  if (!page) return;
  const seen = readSeen();
  seen[page] = new Date().toISOString();
  writeSeen(seen);
  if (counts[page]) {
    counts = { ...counts, [page]: 0 };
    listeners.forEach((f) => f(counts));
  }
}

async function check() {
  if (!user) return;
  lastCheck = Date.now();
  if (current) markSeen(current);
  const seen = readSeen();
  // First time on this computer: start counting from now, not from the beginning
  let changed = false;
  for (const p of SEEN_PAGES) {
    if (!seen[p]) {
      seen[p] = new Date().toISOString();
      changed = true;
    }
  }
  if (changed) writeSeen(seen);
  try {
    const res = await fetch("/api/nav-badges", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ since: seen }),
      cache: "no-store",
    });
    if (!res.ok) return;
    counts = ((await res.json()) as { counts?: Counts }).counts ?? {};
    // The page open now has nothing new: it is being looked at
    const open = SEEN_PAGES.find((p) => current === p || current.startsWith(`${p}/`));
    if (open) {
      counts[open] = 0;
      markSeen(open);
    }
    listeners.forEach((f) => f(counts));
  } catch {
    // offline: try again next time
  }
}

export function useNavBadges(userId: string | undefined, pathname: string): Counts {
  const [c, setC] = useState(counts);

  useEffect(() => {
    if (!userId) return;
    current = pathname;
    if (user !== userId) {
      user = userId;
      counts = {};
    }
    listeners.add(setC);
    if (!started) {
      started = true;
      void check();
      setInterval(() => void check(), 60_000);
      const again = () => {
        if (document.visibilityState === "visible") void check();
      };
      document.addEventListener("visibilitychange", again);
      window.addEventListener("campusly:data-changed", () => void check());
    }
    return () => {
      listeners.delete(setC);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    current = pathname;
    if (!user) return;
    markSeen(pathname);
    // Moving to another page (perhaps after dealing with something): fresh counts soon
    if (Date.now() - lastCheck > 10_000) void check();
  }, [pathname]);

  return c;
}

/** After dealing with something (approving a post, resolving a complaint), refresh at once. */
export function refreshNavBadges() {
  void check();
}
