// Server-side link to the Campusly API (the mobile app's backend).
// The web app approves app access for its staff through Campusly's admin
// routes, authenticated with a shared service key.
//
// .env:
//   CAMPUSLY_API_URL=http://127.0.0.1:4000      (the API on this PC)
//   CAMPUSLY_SERVICE_KEY=<same value as SERVICE_API_KEY in campusly/apps/api/.env>
//   CAMPUSLY_SCHOOL_CODE=AHPS

import { NextResponse } from "next/server";

export const CAMPUSLY_SCHOOL_CODE = process.env.CAMPUSLY_SCHOOL_CODE || "AHPS";

export function campuslyConfigured(): boolean {
  return !!process.env.CAMPUSLY_API_URL && !!process.env.CAMPUSLY_SERVICE_KEY;
}

/** Calls a Campusly admin route and passes its answer (or a clear error) back as a NextResponse. */
export async function campusly(path: string, init?: { method?: string; body?: unknown }): Promise<NextResponse> {
  if (!campuslyConfigured()) {
    return NextResponse.json(
      { error: "The mobile app server is not set up. Add CAMPUSLY_API_URL and CAMPUSLY_SERVICE_KEY to .env." },
      { status: 503 }
    );
  }
  const base = process.env.CAMPUSLY_API_URL!.replace(/\/+$/, "");
  try {
    const res = await fetch(`${base}/api/v1/admin${path}`, {
      method: init?.method ?? "GET",
      headers: { "Content-Type": "application/json", "x-campusly-key": process.env.CAMPUSLY_SERVICE_KEY! },
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = Array.isArray(data?.message) ? data.message.join(", ") : data?.message;
      return NextResponse.json({ error: msg || "The mobile app server refused the request" }, { status: res.status });
    }
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: "Could not reach the mobile app server. Is the Campusly API running?" },
      { status: 502 }
    );
  }
}

/** Same call, returning the parsed JSON (or null on error), for server-side checks. */
export async function campuslyJson<T>(path: string): Promise<T | null> {
  const res = await campusly(path);
  return res.ok ? ((await res.json()) as T) : null;
}
