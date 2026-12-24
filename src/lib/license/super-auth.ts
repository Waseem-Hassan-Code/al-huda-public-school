// Sign-in for the super admin portal (/super-admin). Separate from the school's
// users: one account set in Al-Huda's web app .env
//   SUPER_ADMIN_EMAIL=you@example.com
//   SUPER_ADMIN_PASSWORD=a long password        (or SUPER_ADMIN_PASSWORD_HASH=<bcrypt hash>)
// The session is a signed, http-only cookie valid for 12 hours.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { licenseMode } from "./config";

export const SUPER_COOKIE = "campusly_super_admin";
const HOURS = 12;

const sha = (s: string) => createHash("sha256").update(s).digest();
const same = (a: string, b: string) => timingSafeEqual(sha(a), sha(b));

function secret(): string {
  const s = process.env.SUPER_ADMIN_SECRET || process.env.NEXTAUTH_SECRET;
  if (!s) throw new Error("Set NEXTAUTH_SECRET (or SUPER_ADMIN_SECRET) in .env");
  return `${s}:campusly-super-admin`;
}

/** Why the portal cannot be used, or null when it can. */
export function portalProblem(): string | null {
  if (licenseMode() !== "owner") return "The super admin portal is switched off on this web app (CAMPUSLY_LICENSE=owner).";
  if (!process.env.SUPER_ADMIN_EMAIL || !(process.env.SUPER_ADMIN_PASSWORD || process.env.SUPER_ADMIN_PASSWORD_HASH)) {
    return "No super admin account yet. Add SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD to the web app's .env and restart it.";
  }
  return null;
}

// Slows down password guessing: 5 wrong tries per address, then 10 minutes' wait
const tries = (globalThis as { __superTries?: Map<string, { n: number; until: number }> }).__superTries ?? new Map();
(globalThis as { __superTries?: typeof tries }).__superTries = tries;

export async function checkLogin(email: string, password: string, from: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const problem = portalProblem();
  if (problem) return { ok: false, error: problem };
  const t = tries.get(from);
  if (t && t.n >= 5 && t.until > Date.now()) return { ok: false, error: "Too many wrong tries. Wait 10 minutes and try again." };
  const hash = process.env.SUPER_ADMIN_PASSWORD_HASH;
  const goodEmail = same(email.trim().toLowerCase(), process.env.SUPER_ADMIN_EMAIL!.trim().toLowerCase());
  const goodPassword = hash ? await bcrypt.compare(password, hash) : same(password, process.env.SUPER_ADMIN_PASSWORD!);
  if (!goodEmail || !goodPassword) {
    const n = t && t.until > Date.now() ? t.n + 1 : 1;
    tries.set(from, { n, until: Date.now() + 10 * 60_000 });
    return { ok: false, error: "Wrong email or password" };
  }
  tries.delete(from);
  return { ok: true };
}

export function makeToken(email: string): { value: string; maxAge: number } {
  const body = Buffer.from(JSON.stringify({ email, exp: Date.now() + HOURS * 3600_000 })).toString("base64url");
  const sig = createHmac("sha256", secret()).update(body).digest("base64url");
  return { value: `${body}.${sig}`, maxAge: HOURS * 3600 };
}

function readToken(token: string | undefined): { email: string } | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const good = createHmac("sha256", secret()).update(body).digest("base64url");
  if (!same(sig, good)) return null;
  try {
    const d = JSON.parse(Buffer.from(body, "base64url").toString()) as { email: string; exp: number };
    if (d.exp < Date.now()) return null;
    // Changing the email in .env signs the old session out
    if (!process.env.SUPER_ADMIN_EMAIL || !same(d.email.toLowerCase(), process.env.SUPER_ADMIN_EMAIL.trim().toLowerCase())) return null;
    return { email: d.email };
  } catch {
    return null;
  }
}

/** The signed-in super admin, or null. For server components and route handlers. */
export async function superAdminSession(): Promise<{ email: string } | null> {
  if (portalProblem()) return null;
  const jar = await cookies();
  return readToken(jar.get(SUPER_COOKIE)?.value);
}
