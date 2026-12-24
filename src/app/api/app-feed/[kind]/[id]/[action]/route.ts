import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { campusly, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";

const POST_ACTIONS = ["approve", "hide", "unhide", "pin", "unpin", "comments-off", "comments-on"];
const REPORT_ACTIONS = ["dismiss", "hide"];

// POST /api/app-feed/posts/:id/:action or /api/app-feed/reports/:id/:action
export async function POST(_: NextRequest, { params }: { params: Promise<{ kind: string; id: string; action: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.SEND_MESSAGES)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { kind, id, action } = await params;
  const ok = (kind === "posts" && POST_ACTIONS.includes(action)) || (kind === "reports" && REPORT_ACTIONS.includes(action));
  if (!ok || !/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const user = session.user as { id?: string; name?: string | null; email?: string | null };
  const res = await campusly(`/schools/${CAMPUSLY_SCHOOL_CODE}/feed/${kind}/${id}/${action}`, {
    method: "POST",
    body: { actorId: user.id ?? user.email ?? "web", actorName: user.name || user.email || "School office" },
  });
  return res.ok ? NextResponse.json({ ok: true }) : res;
}
