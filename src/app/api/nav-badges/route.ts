import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";
import { campuslyConfigured, campuslyJson, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";
import { MULTI_SCHOOL, requestSchoolCode } from "@/lib/tenant";

// POST /api/nav-badges  { since: { "/fees/payments": "<iso>", ... } }
// The red counts in the menu: what is new or waiting in each place.
//   waiting:  students who signed up in the app, complaints, posts to approve,
//             reports, invitations from other schools (until someone deals with them)
//   new:      fee receipts made by others and payments from the app since this
//             person last opened that page (the page sends when that was)
// Applications, App Access and Leave Requests have their own counts already.

type Counts = Record<string, number>;

// The mobile app service is asked at most every 2 minutes per school
const cache = new Map<string, { at: number; feed: number; network: number; payments: { at: string; status: string }[] }>();

async function fromCampusly(code: string, wantFeed: boolean, wantPayments: boolean) {
  const hit = cache.get(code);
  if (hit && Date.now() - hit.at < 120_000) return hit;
  const [feed, network, payments] = await Promise.all([
    wantFeed ? campuslyJson<{ counts?: { pending?: number; reports?: number } }>(`/schools/${code}/feed`) : null,
    wantFeed ? campuslyJson<{ invitations?: unknown[]; pendingPosts?: number }>(`/schools/${code}/network`) : null,
    wantPayments ? campuslyJson<{ status: string; createdAt: string; paidAt: string | null }[]>(`/schools/${code}/online-payments`) : null,
  ]);
  const value = {
    at: Date.now(),
    feed: (feed?.counts?.pending ?? 0) + (feed?.counts?.reports ?? 0),
    network: (network?.invitations?.length ?? 0) + (network?.pendingPosts ?? 0),
    payments: (payments ?? []).filter((p) => p.status === "PAID").map((p) => ({ at: p.paidAt ?? p.createdAt, status: p.status })),
  };
  cache.set(code, value);
  return value;
}

function sinceOf(since: Record<string, unknown>, path: string): Date | null {
  const v = since[path];
  if (typeof v !== "string") return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { since?: Record<string, unknown> };
  const since = body.since && typeof body.since === "object" ? body.since : {};
  const role = session.user.role;
  const perms = (session.user as { permissions?: string[] }).permissions;
  const can = (p: Permission) => hasPermission(role, p, perms);
  const me = (session.user as { id?: string }).id;

  const counts: Counts = {};
  const jobs: Promise<void>[] = [];

  if (can(Permission.VIEW_STUDENTS)) {
    jobs.push(prisma.student.count({ where: { status: "PENDING_APPROVAL" } }).then((n) => void (counts["/students"] = n)));
  }
  if (can(Permission.VIEW_COMPLAINTS)) {
    jobs.push(prisma.complaint.count({ where: { status: "PENDING" } }).then((n) => void (counts["/complaints"] = n)));
  }
  const paymentsSince = sinceOf(since, "/fees/payments");
  if (can(Permission.VIEW_FEES) && paymentsSince) {
    jobs.push(
      prisma.payment
        .count({ where: { createdAt: { gt: paymentsSince }, ...(me ? { createdById: { not: me } } : {}) } })
        .then((n) => void (counts["/fees/payments"] = n))
    );
  }

  const wantFeed = can(Permission.SEND_MESSAGES);
  const appPaymentsSince = sinceOf(since, "/app-payments");
  const wantPayments = can(Permission.VIEW_FEES) && !!appPaymentsSince;
  if (campuslyConfigured() && (wantFeed || wantPayments)) {
    jobs.push(
      (async () => {
        const code = String((MULTI_SCHOOL ? await requestSchoolCode() : null) ?? CAMPUSLY_SCHOOL_CODE);
        if (!code) return;
        // One cached answer for everyone in the school, whatever each person may see
        const c = await fromCampusly(code.toUpperCase(), true, true);
        if (wantFeed) {
          counts["/school-app"] = c.feed;
          counts["/app-network"] = c.network;
        }
        if (wantPayments) counts["/app-payments"] = c.payments.filter((p) => new Date(p.at) > appPaymentsSince!).length;
      })().catch(() => {})
    );
  }

  await Promise.all(jobs.map((j) => j.catch(() => {})));
  return NextResponse.json({ counts });
}
