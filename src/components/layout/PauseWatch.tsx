"use client";

// Signs everyone out when their school is paused from the Campusly super admin
// portal (checked every minute, and when the window gets focus).
import { useEffect } from "react";
import { signOut } from "next-auth/react";

async function check() {
  const r = await fetch("/api/license/paused", { cache: "no-store" }).catch(() => null);
  const d = r && r.ok ? ((await r.json().catch(() => null)) as { paused?: boolean } | null) : null;
  if (d?.paused) await signOut({ callbackUrl: "/login?paused=1" });
}

export default function PauseWatch() {
  useEffect(() => {
    void check();
    const t = setInterval(() => void check(), 60_000);
    const onFocus = () => void check();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", onFocus);
    };
  }, []);
  return null;
}
