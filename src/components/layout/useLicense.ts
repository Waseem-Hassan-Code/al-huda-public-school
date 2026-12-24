"use client";

// This web app's licence, loaded once and shared by the menu, the lock screens and banners.
import { useEffect, useState } from "react";

export interface LicenseInfo {
  mode: "owner" | "client" | "off";
  isSuperAdmin: boolean;
  phase?: "unregistered" | "pending" | "rejected" | "active" | "due" | "grace" | "readonly";
  paidUntil?: string | null;
  graceUntil?: string | null;
  daysLeft?: number | null;
  schoolName?: string | null;
  rejectReason?: string | null;
  suspended?: boolean;
  contact?: string | null;
  checkedAt?: string | null;
  lastError?: string | null;
}

let current: LicenseInfo | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<(l: LicenseInfo | null) => void>();

export function setLicense(l: LicenseInfo | null) {
  current = l;
  listeners.forEach((f) => f(l));
}

export function reloadLicense(): Promise<void> {
  loading = fetch("/api/license", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((l) => setLicense(l))
    .catch(() => undefined)
    .finally(() => (loading = null));
  return loading;
}

export function useLicense(enabled = true): LicenseInfo | null {
  const [l, setL] = useState<LicenseInfo | null>(current);
  useEffect(() => {
    if (!enabled) return;
    listeners.add(setL);
    if (!current && !loading) void reloadLicense();
    return () => {
      listeners.delete(setL);
    };
  }, [enabled]);
  return l;
}
