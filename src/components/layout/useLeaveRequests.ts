"use client";

// Leave requests waiting for a decision: students' (their class teacher decides in
// the app; the office can too) and teachers' (the office decides). Checked every
// minute while the app is open. Shared by the dashboard card and the menu badge.
import { useEffect, useState } from "react";

export interface LeaveCounts {
  students: number;
  teachers: number;
  total: number;
}

let counts: LeaveCounts | null = null;
let started = false;
const listeners = new Set<(c: LeaveCounts | null) => void>();

async function check() {
  try {
    const res = await fetch("/api/leave-requests/counts", { cache: "no-store" });
    if (!res.ok) return;
    counts = (await res.json()) as LeaveCounts;
    listeners.forEach((f) => f(counts));
  } catch {
    // offline: try again next time
  }
}

export function useLeaveRequests(enabled: boolean): LeaveCounts | null {
  const [c, setC] = useState(counts);
  useEffect(() => {
    if (!enabled) return;
    listeners.add(setC);
    if (!started) {
      started = true;
      void check();
      setInterval(() => void check(), 60_000);
    }
    return () => {
      listeners.delete(setC);
    };
  }, [enabled]);
  return c;
}

/** After approving or rejecting, refresh the badges straight away. */
export function refreshLeaveRequests() {
  void check();
}
