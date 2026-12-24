import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

// GET /api/app-feed/media/:id?exp&sig - shows a feed photo to signed-in staff.
// The photo comes from the Campusly API on this PC with its signed link.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !process.env.CAMPUSLY_API_URL) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const sp = request.nextUrl.searchParams;
  const qs = new URLSearchParams({ exp: sp.get("exp") ?? "", sig: sp.get("sig") ?? "" });
  const res = await fetch(`${process.env.CAMPUSLY_API_URL.replace(/\/+$/, "")}/api/v1/media/${id}?${qs}`, { cache: "no-store" }).catch(() => null);
  if (!res?.ok || !res.body) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return new NextResponse(res.body, {
    headers: { "Content-Type": res.headers.get("content-type") ?? "image/jpeg", "Cache-Control": "private, max-age=3600" },
  });
}
