// A school's own copy of the web app (CAMPUSLY_LICENSE=client): asks for access
// once, then keeps a copy of its licence (so it also works offline) and checks
// it again every few hours. The copy lives in this database's own "license"
// schema (Prisma never touches it).
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { CHECK_HOURS, today } from "./config";
import { FirestoreError, publicCreate, publicGet, publicPatch } from "./firestore";
import { phaseOf, type License, type Phase, type PhaseInfo } from "./phase";

const SETUP = [
  `CREATE SCHEMA IF NOT EXISTS license`,
  `CREATE TABLE IF NOT EXISTS license.state (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
];

interface Cache {
  installId?: string;
  license?: License | null;
  requested?: boolean;
  checkedAt?: string;
  lastError?: string | null;
  contact?: string | null;
  seenOn?: string;
}

type G = { __licenseReady?: Promise<void>; __licensePhase?: Phase; __licenseTimer?: NodeJS.Timeout };
const g = globalThis as G;

function ensureSetup() {
  g.__licenseReady ??= (async () => {
    for (const sql of SETUP) await prisma.$executeRawUnsafe(sql);
  })().catch((e) => {
    g.__licenseReady = undefined;
    throw e;
  });
  return g.__licenseReady;
}

async function load(): Promise<Cache> {
  await ensureSetup();
  const rows = await prisma.$queryRawUnsafe<{ value: string }[]>(`SELECT value FROM license.state WHERE key = 'cache'`);
  return rows.length ? (JSON.parse(rows[0].value) as Cache) : {};
}

async function save(c: Cache) {
  await ensureSetup();
  await prisma.$executeRawUnsafe(
    `INSERT INTO license.state (key, value) VALUES ('cache', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    JSON.stringify(c)
  );
  publish(c);
}

function phaseFor(c: Cache): PhaseInfo {
  if (!c.license && c.requested) return { phase: "pending", paidUntil: null, graceUntil: null, daysLeft: null };
  return phaseOf(c.license ?? null);
}

/** Read by src/proxy.ts to refuse changes while locked. */
function publish(c: Cache) {
  g.__licensePhase = phaseFor(c).phase;
}

async function installId(c: Cache): Promise<string> {
  if (!c.installId) {
    c.installId = randomBytes(24).toString("base64url"); // 32 characters, the school's private key to its licence
    await save(c);
  }
  return c.installId;
}

/** Fetches the licence from Firebase now. Keeps the last copy when offline. */
export async function refresh(): Promise<Cache> {
  const c = await load();
  const id = await installId(c);
  try {
    const doc = await publicGet(`licenses/${id}`);
    c.license = doc ? (doc as unknown as License) : null;
    if (!doc) c.requested = false;
    const cfg = await publicGet("license_config/public").catch(() => null);
    c.contact = (cfg?.contact as string | undefined) ?? c.contact ?? null;
    c.checkedAt = new Date().toISOString();
    c.lastError = null;
    // Lets the super admin see which schools are still using the app (once a day)
    if (doc && c.seenOn !== today()) {
      await publicPatch(`licenses/${id}`, { lastSeenAt: new Date().toISOString(), appVersion: process.env.npm_package_version ?? "" }).catch(() => undefined);
      c.seenOn = today();
    }
  } catch (e) {
    c.lastError = (e as Error).message;
  }
  await save(c);
  return c;
}

export interface AccessRequest {
  schoolName: string;
  city: string;
  contactName: string;
  phone: string;
  email?: string;
  students?: number;
}

export async function requestAccess(r: AccessRequest) {
  const c = await refresh();
  const phase = phaseFor(c).phase;
  if (phase !== "unregistered" && phase !== "rejected") throw new FirestoreError("This school has already asked for access", 409);
  if (phase === "rejected") {
    // A new request gets a new key; the rejected one stays in the super admin's list
    c.installId = undefined;
    c.license = null;
  }
  const id = await installId(c);
  await publicCreate("licenses", id, {
    status: "PENDING",
    schoolName: r.schoolName.trim().slice(0, 120),
    city: r.city.trim().slice(0, 60),
    contactName: r.contactName.trim().slice(0, 80),
    phone: r.phone.trim().slice(0, 30),
    email: (r.email ?? "").trim().slice(0, 120),
    students: Math.max(0, Math.min(100_000, Math.round(r.students ?? 0))),
    requestedAt: new Date().toISOString(),
  });
  c.requested = true;
  await save(c);
  return refresh();
}

/** The school got an access key from the super admin (school added there directly). */
export async function activateWithKey(key: string) {
  const k = key.trim();
  if (!/^[A-Za-z0-9_-]{32,}$/.test(k)) throw new FirestoreError("That access key is not valid. Copy it again from the message you received.", 400);
  const doc = (await publicGet(`licenses/${k}`)) as unknown as License | null;
  if (!doc || doc.status === "REJECTED") throw new FirestoreError("No school found for this access key", 404);
  const c = await load();
  c.installId = k;
  c.license = doc;
  c.requested = false;
  c.checkedAt = undefined;
  await save(c);
  return refresh();
}

export async function status() {
  let c = await load();
  const stale = !c.checkedAt || Date.now() - Date.parse(c.checkedAt) > CHECK_HOURS * 3600_000;
  if (stale) c = await refresh();
  publish(c);
  const info = phaseFor(c);
  return {
    ...info,
    schoolName: c.license?.schoolName ?? null,
    rejectReason: c.license?.status === "REJECTED" ? (c.license.rejectReason ?? null) : null,
    suspended: c.license?.status === "SUSPENDED",
    contact: c.contact ?? null,
    checkedAt: c.checkedAt ?? null,
    lastError: c.lastError ?? null,
  };
}

/** Called once at server start (src/instrumentation.ts). */
export async function startLicenseChecks() {
  if (g.__licenseTimer) return;
  try {
    publish(await load());
  } catch {
    // database not ready yet; the first check below tries again
  }
  const tick = () => refresh().catch(() => undefined);
  void tick();
  g.__licenseTimer = setInterval(tick, CHECK_HOURS * 3600_000);
  g.__licenseTimer.unref?.();
}
