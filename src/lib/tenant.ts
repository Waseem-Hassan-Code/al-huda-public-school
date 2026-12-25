// One web app for every school (MULTI_SCHOOL=1): each school signs in with its
// school code and works in its own database (the one Campusly keeps for it).
//
// .env for the online app:
//   MULTI_SCHOOL=1
//   NEXT_PUBLIC_MULTI_SCHOOL=1                    (shows the School code box on sign-in)
//   DATABASE_URL=postgresql://user:pass@host:5432/alhuda      (the server; Al-Huda's original database)
//   CAMPUSLY_PLATFORM_DATABASE_URL=postgresql://user:pass@host:5432/alhuda?schema=campusly
//
// The school is taken only from the signed sign-in token (NEXTAUTH_SECRET), never
// from anything the browser sends with a request, so one school cannot reach
// another school's database.
import { PrismaClient } from "@prisma/client";

export const MULTI_SCHOOL = process.env.MULTI_SCHOOL?.trim() === "1";

export interface TenantSchool {
  id: string;
  code: string;
  name: string;
  coreDb: string | null;
  status: string;
}

export class NoSchoolError extends Error {
  constructor() {
    super("Sign in with your school code first");
  }
}

/** The database URL of a school: the server's DATABASE_URL with the school's database name */
export function databaseUrlFor(baseUrl: string, dbName: string | null): string {
  const u = new URL(baseUrl);
  if (dbName) u.pathname = "/" + encodeURIComponent(dbName);
  u.searchParams.delete("schema");
  // Many schools share one server: keep each school's connection pool small
  if (!u.searchParams.has("connection_limit")) u.searchParams.set("connection_limit", "5");
  return u.toString();
}

type G = { __tenantClients?: Map<string, PrismaClient>; __tenantPlatform?: PrismaClient };
const g = globalThis as G;
const clients = (g.__tenantClients ??= new Map());

/** One open connection pool per school database, made the first time it is needed */
export function clientFor(coreDb: string | null): PrismaClient {
  const key = coreDb ?? "";
  let c = clients.get(key);
  if (!c) {
    const base = process.env.DATABASE_URL;
    if (!base) throw new Error("DATABASE_URL is missing");
    c = new PrismaClient({ datasourceUrl: databaseUrlFor(base, coreDb) });
    clients.set(key, c);
  }
  return c;
}

function platform(): { client: PrismaClient; schema: string } {
  const raw = process.env.CAMPUSLY_PLATFORM_DATABASE_URL;
  if (!raw) throw new Error("CAMPUSLY_PLATFORM_DATABASE_URL is missing (needed with MULTI_SCHOOL=1)");
  const u = new URL(raw);
  const schema = u.searchParams.get("schema") || "campusly";
  if (!/^[a-z_][a-z0-9_]*$/i.test(schema)) throw new Error("Bad schema in CAMPUSLY_PLATFORM_DATABASE_URL");
  u.searchParams.delete("schema");
  g.__tenantPlatform ??= new PrismaClient({ datasourceUrl: u.toString() });
  return { client: g.__tenantPlatform, schema };
}

const found = new Map<string, { at: number; school: TenantSchool | null }>();

/** A school by its code, from Campusly's list of schools (kept for a minute) */
export async function findSchool(code: string): Promise<TenantSchool | null> {
  const c = code.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{2,40}$/.test(c)) return null;
  const hit = found.get(c);
  if (hit && Date.now() - hit.at < 60_000) return hit.school;
  const { client, schema } = platform();
  const rows = await client.$queryRawUnsafe<TenantSchool[]>(`SELECT id, code, name, "coreDb", status FROM "${schema}"."schools" WHERE code = $1 LIMIT 1`, c);
  const school = rows[0] ?? null;
  found.set(c, { at: Date.now(), school });
  return school;
}

/** Schools that may not sign in */
export const schoolClosed = (s: TenantSchool) => s.status === "SUSPENDED" || s.status === "CLOSED";

// ---- the school of the current request, from the sign-in token ----

const tokens = new Map<string, string | null>();
const COOKIE_NAMES = ["__Secure-next-auth.session-token", "next-auth.session-token"];

export async function requestSchoolCode(): Promise<string | null> {
  let jar: { get(n: string): { value: string } | undefined };
  try {
    const { cookies } = await import("next/headers");
    jar = await cookies();
  } catch {
    return null; // not inside a request (startup, background work)
  }
  let raw: string | undefined;
  for (const name of COOKIE_NAMES) {
    raw = jar.get(name)?.value;
    if (!raw) {
      // A long token is split into name.0, name.1, ...
      const parts: string[] = [];
      for (let i = 0; i < 10; i++) {
        const p = jar.get(`${name}.${i}`)?.value;
        if (!p) break;
        parts.push(p);
      }
      raw = parts.join("") || undefined;
    }
    if (raw) break;
  }
  if (!raw) return null;
  if (tokens.has(raw)) return tokens.get(raw)!;
  const { decode } = await import("next-auth/jwt");
  const tok = await decode({ token: raw, secret: process.env.NEXTAUTH_SECRET! }).catch(() => null);
  const code = typeof tok?.schoolCode === "string" ? tok.schoolCode : null;
  if (tokens.size > 2000) tokens.clear();
  tokens.set(raw, code);
  return code;
}

/** The database of the school signed in on this request */
export async function requestClient(): Promise<PrismaClient> {
  const code = await requestSchoolCode();
  if (!code) throw new NoSchoolError();
  const school = await findSchool(code);
  if (!school || schoolClosed(school)) throw new NoSchoolError();
  return clientFor(school.coreDb);
}
