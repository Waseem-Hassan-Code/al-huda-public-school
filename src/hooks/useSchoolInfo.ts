"use client";
import { MULTI_SCHOOL_APP } from "@/lib/web-brand";

// The school's name and details for printed pages, from Settings (the database).
// Starts with the built-in details so a page never prints empty, then shows the
// saved ones. Loaded once and shared by every certificate on the page.
import { useEffect, useState } from "react";
import { SCHOOL } from "@/lib/school-info";

export interface SchoolInfo {
  name: string;
  nameUrdu: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  website: string;
}

export const SCHOOL_INFO_CHANGED = "school-info-changed";

// The online app for every school waits for the signed-in school's details instead
const fallback = (): SchoolInfo =>
  MULTI_SCHOOL_APP
    ? { name: "", nameUrdu: "", address: "", city: "", phone: "", email: "", website: "" }
    : { name: SCHOOL.name, nameUrdu: SCHOOL.nameUrdu, address: SCHOOL.address, city: "", phone: "", email: "", website: "" };

let cached: SchoolInfo | null = null;
let loading: Promise<SchoolInfo | null> | null = null;
const listeners = new Set<(s: SchoolInfo) => void>();

function load(force = false) {
  if (loading && !force) return loading;
  loading = fetch("/api/school-info", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { data?: SchoolInfo } | null) => {
      if (d?.data) {
        cached = d.data;
        listeners.forEach((l) => l(d.data!));
      }
      return cached;
    })
    .catch(() => cached);
  return loading;
}

/** Call after saving Settings so every open page prints the new name */
export function schoolInfoChanged(next: SchoolInfo) {
  cached = next;
  listeners.forEach((l) => l(next));
  if (typeof window !== "undefined") window.dispatchEvent(new Event(SCHOOL_INFO_CHANGED));
}

export function useSchoolInfo(): SchoolInfo {
  const [info, setInfo] = useState<SchoolInfo>(() => cached ?? fallback());
  useEffect(() => {
    listeners.add(setInfo);
    if (!cached) load();
    return () => {
      listeners.delete(setInfo);
    };
  }, []);
  return info;
}
