import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { bucket, schoolFolder } from "@/lib/files";

export const dynamic = "force-dynamic";

// GET /api/files/schools/<CODE>/... - a picture from the online bucket.
// Signed-in staff only, and only their own school's folder; this server fetches it.
export async function GET(req: NextRequest, { params }: { params: Promise<{ key: string[] }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const store = bucket();
  if (!store) return NextResponse.json({ error: "Online file storage is not set up" }, { status: 404 });
  const key = (await params).key.map((p) => decodeURIComponent(p)).join("/");
  const folder = await schoolFolder();
  if (!folder || !key.startsWith(folder) || key.includes("..")) return NextResponse.json({ error: "Not found" }, { status: 404 });
  // This server fetches the file and passes it on (FILES_DIRECT_LINKS=1: send the browser to the bucket instead)
  if (process.env.FILES_DIRECT_LINKS === "1") {
    const res = NextResponse.redirect(store.signedGet(key), 302);
    res.headers.set("Cache-Control", "private, max-age=1800");
    return res;
  }
  const up = await store.get(key, req.headers.get("range") ?? undefined).catch(() => null);
  if (!up || (!up.ok && up.status !== 206)) {
    if (up) console.error(`File ${key}: storage answered ${up.status} ${(await up.text().catch(() => "")).slice(0, 300)}`);
    return NextResponse.json({ error: "Could not get the file" }, { status: up?.status === 404 ? 404 : 502 });
  }
  const headers = new Headers({ "Cache-Control": "private, max-age=86400, immutable", "X-Content-Type-Options": "nosniff" });
  for (const h of ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"]) {
    const v = up.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new NextResponse(up.body, { status: up.status, headers });
}
