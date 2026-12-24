import { NextRequest, NextResponse } from "next/server";
import { SUPER_COOKIE, checkLogin, makeToken, portalProblem, superAdminSession } from "@/lib/license/super-auth";

export const dynamic = "force-dynamic";

// GET - who is signed in to the super admin portal
export async function GET() {
  const s = await superAdminSession();
  return NextResponse.json({ signedIn: !!s, email: s?.email ?? null, problem: portalProblem() });
}

// POST { email, password } - sign in
export async function POST(request: NextRequest) {
  const b = (await request.json().catch(() => ({}))) as { email?: string; password?: string };
  const from = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const r = await checkLogin(String(b.email ?? ""), String(b.password ?? ""), from);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 401 });
  const t = makeToken(String(b.email).trim().toLowerCase());
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SUPER_COOKIE, t.value, {
    httpOnly: true,
    sameSite: "strict",
    secure: request.nextUrl.protocol === "https:",
    path: "/",
    maxAge: t.maxAge,
  });
  return res;
}

// DELETE - sign out
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SUPER_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
