"use client";

// Applications from parents and students to the office (mobile app) not read yet.
// Checked every minute while the app is open; the menu badge.
import { useEffect, useState } from "react";

let unread = 0;
let started = false;
const listeners = new Set<(n: number) => void>();

async function check() {
  try {
    const res = await fetch("/api/applications/unread", { cache: "no-store" });
    if (!res.ok) return;
    unread = ((await res.json()) as { unread?: number }).unread ?? 0;
    listeners.forEach((f) => f(unread));
  } catch {
    // offline: try again next time
  }
}

export function useApplications(enabled: boolean): number {
  const [n, setN] = useState(unread);
  useEffect(() => {
    if (!enabled) return;
    listeners.add(setN);
    if (!started) {
      started = true;
      void check();
      setInterval(() => void check(), 60_000);
    }
    return () => {
      listeners.delete(setN);
    };
  }, [enabled]);
  return n;
}

/** After reading or answering, refresh the badge straight away. */
export function refreshApplications() {
  void check();
}
