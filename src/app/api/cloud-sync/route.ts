import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { CloudSyncError, clearIssues, link, resumeUpload, status, syncNow, unlink } from "@/lib/cloud-sync/engine";

export const dynamic = "force-dynamic";

async function allowed() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.MANAGE_SETTINGS)) return NextResponse.json({ error: "Only staff who manage settings can use Cloud Sync" }, { status: 403 });
  return null;
}
const fail = (e: unknown) =>
  NextResponse.json({ error: (e as Error).message || "Something went wrong" }, { status: e instanceof CloudSyncError ? e.status : 500 });

// GET - where Cloud Sync stands
export async function GET() {
  const no = await allowed();
  if (no) return no;
  try {
    return NextResponse.json(await status());
  } catch (e) {
    return fail(e);
  }
}

// POST - { action: "link", serverUrl, schoolCode, linkCode } | { action: "sync" | "resume" | "unlink" | "clear-issues" }
export async function POST(request: NextRequest) {
  const no = await allowed();
  if (no) return no;
  const b = (await request.json().catch(() => ({}))) as Record<string, string>;
  try {
    switch (b.action) {
      case "link":
        if (!/^https?:\/\/\S+$/.test(b.serverUrl ?? "") || !b.schoolCode || !b.linkCode) {
          return NextResponse.json({ error: "Enter the cloud address (https://...), the school code and the link code" }, { status: 400 });
        }
        // Runs in the background; the page follows the progress
        link({ serverUrl: b.serverUrl, schoolCode: b.schoolCode, linkCode: b.linkCode }).catch(() => undefined);
        return NextResponse.json({ started: true });
      case "resume":
        resumeUpload().catch(() => undefined);
        return NextResponse.json({ started: true });
      case "sync":
        syncNow().catch(() => undefined);
        return NextResponse.json({ started: true });
      case "unlink":
        await unlink();
        return NextResponse.json({ ok: true });
      case "clear-issues":
        await clearIssues();
        return NextResponse.json({ ok: true });
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (e) {
    return fail(e);
  }
}
