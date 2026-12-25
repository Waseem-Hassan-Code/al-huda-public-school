import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { bucket, schoolFolder } from "@/lib/files";

export const dynamic = "force-dynamic";

// GET /api/files/schools/<CODE>/... - a picture from the online bucket.
// Signed-in staff only, and only their own school's folder; then a signed link
// that works for an hour or two, so the picture loads straight from the bucket.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ key: string[] }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const store = bucket();
  if (!store) return NextResponse.json({ error: "Online file storage is not set up" }, { status: 404 });
  const key = (await params).key.map((p) => decodeURIComponent(p)).join("/");
  const folder = await schoolFolder();
  if (!folder || !key.startsWith(folder) || key.includes("..")) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const res = NextResponse.redirect(store.signedGet(key), 302);
  res.headers.set("Cache-Control", "private, max-age=1800");
  return res;
}
