// Licence lock for a school's copy of the web app (CAMPUSLY_LICENSE=client).
// While locked (not paid after the grace days) staff can still sign in, view and
// print, but nothing can be added or changed. Before the school is approved only
// signing in and the licence page work. Does nothing unless CAMPUSLY_LICENSE=client.
import { NextResponse, type NextRequest } from "next/server";

// /api/desktop: the desktop app's own Sync page and setup
const OPEN = ["/api/auth", "/api/license", "/api/profile", "/api/desktop"];

export function proxy(request: NextRequest) {
  // The desktop app (DESKTOP_APP) always follows its school's subscription
  if (process.env.CAMPUSLY_LICENSE?.trim().toLowerCase() !== "client" && !process.env.DESKTOP_APP) return NextResponse.next();
  const phase = (globalThis as { __licensePhase?: string }).__licensePhase;
  if (!phase) return NextResponse.next(); // not checked yet (first seconds after start)
  const path = request.nextUrl.pathname;
  // Paused from the Campusly super admin portal: nobody signs in or works until it is restored
  if (phase === "paused") {
    if (path === "/api/auth/callback/credentials") {
      return NextResponse.json({ error: "Your school's Campusly account is paused. Please contact your school office." }, { status: 423 });
    }
    if (!OPEN.some((p) => path === p || path.startsWith(`${p}/`))) {
      return NextResponse.json({ error: "Your school's Campusly account is paused." }, { status: 401 });
    }
  }
  if (OPEN.some((p) => path === p || path.startsWith(`${p}/`))) return NextResponse.next();
  if (phase === "unregistered" || phase === "pending" || phase === "rejected") {
    return NextResponse.json({ error: "This school has not been approved to use the system yet" }, { status: 403 });
  }
  // Scheduled jobs (they create vouchers) stop too
  if (phase === "readonly" && (path.startsWith("/api/cron/") || (request.method !== "GET" && request.method !== "HEAD"))) {
    return NextResponse.json(
      { error: "The subscription is unpaid, so the system is read-only. You can still view and print. Contact Campusly to pay." },
      { status: 423 }
    );
  }
  return NextResponse.next();
}

export const config = { matcher: ["/api/:path*"] };
