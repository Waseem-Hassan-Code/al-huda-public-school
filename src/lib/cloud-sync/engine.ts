// Cloud Sync for a school that runs its own copy of this web app.
//
//   link     the owner gives the school a one-time link code; the office types it
//            on the Cloud Sync page with the school code
//   upload   the first time, every table of this web app is sent to the school's
//            (empty) cloud database, oldest records first
//   sync     every 5 minutes: changes made here go up, changes made in the cloud
//            (desktop app, mobile app) come down
//
// After that the school can also install the desktop app: it downloads
// everything from the cloud, so the web app's data reaches the Windows computer.
import os from "node:os";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { addIssue, ensureSetup, exec, getState, installTriggers, query, removeTriggers, setState, type CloudState } from "./db";
import { ModelMap } from "./model-map";
import { BLOCK_SIZES, remaining, setLinkedFlag, setRefill } from "./numbers";

const models = new ModelMap(Prisma.dmmf.datamodel.models as never);
const SYNC_MINUTES = 5;
const PAGE = 400;

export interface Progress {
  phase: "idle" | "linking" | "uploading" | "sending" | "receiving" | "done" | "error";
  message: string;
  done?: number;
  total?: number;
  at: string;
}
interface Engine {
  running: Promise<unknown> | null;
  progress: Progress;
  timer: NodeJS.Timeout | null;
  started: boolean;
}
const g = globalThis as { __cloudSync?: Engine };
const eng: Engine = (g.__cloudSync ??= { running: null, progress: { phase: "idle", message: "", at: new Date().toISOString() }, timer: null, started: false });
const report = (p: Omit<Progress, "at">) => (eng.progress = { ...p, at: new Date().toISOString() });

export class CloudSyncError extends Error {
  constructor(
    message: string,
    readonly status = 400
  ) {
    super(message);
  }
}

function exclusive<T>(job: () => Promise<T>): Promise<T> {
  if (eng.running) throw new CloudSyncError("Cloud Sync is already running. Wait for it to finish.", 409);
  const p = job().finally(() => (eng.running = null));
  eng.running = p;
  return p;
}

// ---------- talking to the cloud ----------

async function call<T>(s: Pick<CloudState, "serverUrl" | "schoolCode" | "token">, path: string, body?: unknown): Promise<T> {
  const url = `${(s.serverUrl ?? "").replace(/\/+$/, "")}/api/v1/sync/${encodeURIComponent(s.schoolCode ?? "")}${path}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...(s.token ? { Authorization: `Bearer ${s.token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    });
  } catch {
    throw new CloudSyncError("Could not reach the cloud server. Check the internet connection and the address.", 503);
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text.slice(0, 200) };
  }
  if (!res.ok) {
    const msg = (data as { message?: string | string[] } | null)?.message;
    throw new CloudSyncError(Array.isArray(msg) ? msg.join(", ") : msg || `Cloud server answered ${res.status}`, res.status);
  }
  return data as T;
}

type Delegate = { findMany(a: unknown): Promise<Record<string, unknown>[]>; upsert(a: unknown): Promise<unknown>; deleteMany(a: unknown): Promise<unknown> };
const delegate = (client: unknown, model: string) => (client as Record<string, Delegate>)[models.byName.get(model)!.delegate];

interface PushResult {
  applied: number;
  conflicts: { model: string; id: string; reason: string }[];
  errors: { model: string; id: string; reason: string; retry?: boolean }[];
}

// ---------- link and first upload ----------

export function link(input: { serverUrl: string; schoolCode: string; linkCode: string }) {
  return exclusive(async () => {
    await ensureSetup();
    const current = await getState();
    if (current.token) throw new CloudSyncError("This web app is already linked. Unlink it first.", 409);
    report({ phase: "linking", message: "Linking to the cloud" });
    const serverUrl = input.serverUrl.trim().replace(/\/+$/, "");
    const schoolCode = input.schoolCode.trim().toUpperCase();
    try {
      const r = await call<{ deviceId: string; token: string; school: { code: string; name: string } }>({ serverUrl, schoolCode }, "/link", {
        linkCode: input.linkCode,
        deviceName: `Web app on ${os.hostname()}`.slice(0, 80),
        kind: "WEBAPP",
      });
      await setState({ serverUrl, schoolCode: r.school.code, schoolName: r.school.name, deviceId: r.deviceId, token: r.token, uploaded: null, cursor: null, lastError: null });
      // From now on every change here is noted, also while the upload runs
      await installTriggers();
      await upload();
    } catch (e) {
      report({ phase: "error", message: (e as Error).message });
      await setState({ lastError: (e as Error).message });
      throw e;
    }
  });
}

/**
 * Linking by itself (CLOUD_SYNC_AUTO=1 in .env, with CAMPUSLY_API_URL,
 * CAMPUSLY_SERVICE_KEY and CAMPUSLY_SCHOOL_CODE): Campusly gives the school its
 * own empty database if it has none and links this web app in one step; then
 * everything is uploaded and kept in sync. Used when the school's server is
 * updated, so nobody has to type a link code.
 */
function autoLinkSettings() {
  if (process.env.CLOUD_SYNC_AUTO?.trim() !== "1") return null;
  const serverUrl = process.env.CAMPUSLY_API_URL?.trim().replace(/\/+$/, "");
  const key = process.env.CAMPUSLY_SERVICE_KEY?.trim();
  const schoolCode = (process.env.CAMPUSLY_SCHOOL_CODE || "").trim().toUpperCase();
  return serverUrl && key && schoolCode ? { serverUrl, key, schoolCode } : null;
}

async function autoLink(): Promise<boolean> {
  const cfg = autoLinkSettings();
  if (!cfg) return false;
  return exclusive(async () => {
    await ensureSetup();
    const current = await getState();
    if (current.token) return true;
    report({ phase: "linking", message: "Connecting to Campusly" });
    try {
      let res: Response;
      try {
        res = await fetch(`${cfg.serverUrl}/api/v1/sync/${encodeURIComponent(cfg.schoolCode)}/bootstrap`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-campusly-key": cfg.key },
          body: JSON.stringify({ deviceName: `Web app on ${os.hostname()}`.slice(0, 80) }),
          signal: AbortSignal.timeout(180_000),
        });
      } catch {
        throw new CloudSyncError("Could not reach Campusly. It tries again in 10 minutes.", 503);
      }
      const data = (await res.json().catch(() => ({}))) as { deviceId?: string; token?: string; school?: { code: string; name: string }; message?: string | string[] };
      if (!res.ok || !data.token || !data.school) {
        const msg = Array.isArray(data.message) ? data.message.join(", ") : data.message;
        throw new CloudSyncError(msg || `Campusly answered ${res.status}`, res.status);
      }
      await setState({ serverUrl: cfg.serverUrl, schoolCode: data.school.code, schoolName: data.school.name, deviceId: data.deviceId ?? null, token: data.token, uploaded: null, cursor: null, lastError: null });
      await installTriggers();
      console.log(`Cloud Sync: linked to Campusly as ${data.school.code}; sending all data`);
      await upload();
      console.log("Cloud Sync: all data sent; syncing every few minutes from now on");
      return true;
    } catch (e) {
      report({ phase: "error", message: (e as Error).message });
      await setState({ lastError: (e as Error).message }).catch(() => undefined);
      console.error(`Cloud Sync could not link by itself: ${(e as Error).message}`);
      return false;
    }
  });
}

/** Retry an upload that stopped half way. */
export function resumeUpload() {
  return exclusive(async () => {
    try {
      await upload();
    } catch (e) {
      report({ phase: "error", message: (e as Error).message });
      await setState({ lastError: (e as Error).message });
      throw e;
    }
  });
}

async function upload() {
  const s = await getState();
  const head = await call<{ head: string }>(s, "/state");
  // The cloud's own changes from here on come down at the next sync
  await setState({ cursor: head.head });
  let retry: { model: string; id: string; op: "U"; row: Record<string, unknown> }[] = [];
  let i = 0;
  for (const m of models.order) {
    report({ phase: "uploading", message: `Sending ${m.name.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()}`, done: i++, total: models.order.length });
    let after: string | undefined;
    for (;;) {
      const rows = await delegate(prisma, m.name).findMany({ where: after ? { id: { gt: after } } : undefined, orderBy: { id: "asc" }, take: PAGE });
      if (!rows.length) break;
      const changes = rows.map((r) => ({ model: m.name, id: String(r.id), op: "U" as const, row: models.toWire(m.name, r) }));
      const r = await call<PushResult>(s, "/push", { base: head.head, mode: "upload", changes });
      for (const e of r.errors) {
        if (e.retry) retry.push(changes.find((c) => c.id === e.id)!);
        else await addIssue("error", `${e.model} was not sent: ${e.reason}`, e.model, e.id);
      }
      after = String(rows[rows.length - 1].id);
      if (rows.length < PAGE) break;
    }
  }
  // Rows whose parent came later (e.g. a user created by another user): send again until nothing moves
  for (let round = 0; retry.length && round < 6; round++) {
    report({ phase: "uploading", message: `Sending ${retry.length} linked records again` });
    const next: typeof retry = [];
    for (let k = 0; k < retry.length; k += PAGE) {
      const batch = retry.slice(k, k + PAGE);
      const r = await call<PushResult>(s, "/push", { base: head.head, mode: "upload", changes: batch });
      for (const e of r.errors) {
        if (e.retry) next.push(batch.find((c) => c.id === e.id)!);
        else await addIssue("error", `${e.model} was not sent: ${e.reason}`, e.model, e.id);
      }
    }
    if (next.length === retry.length) break;
    retry = next;
  }
  for (const e of retry) await addIssue("error", `${e.model} was not sent: it points to a record that is missing`, e.model, e.id);
  await setState({ uploaded: "1", lastSyncAt: new Date().toISOString(), lastError: null });
  setLinkedFlag(true);
  await topUpNumbers(await getState());
  startTimer();
  report({ phase: "done", message: "All data is in the cloud" });
}

// ---------- regular sync ----------

export function syncNow() {
  return exclusive(async () => {
    const s = await getState();
    if (!s.token || s.uploaded !== "1") throw new CloudSyncError("Link this web app first.", 409);
    try {
      const sent = await push(s);
      await pull(await getState());
      await topUpNumbers(await getState());
      await setState({ lastSyncAt: new Date().toISOString(), lastError: null });
      report({ phase: "done", message: sent ? `Sent ${sent} change(s) and received the latest data` : "Up to date" });
    } catch (e) {
      const err = e as CloudSyncError;
      if (err.status === 401) {
        setLinkedFlag(false);
        await setState({ token: null });
      }
      await setState({ lastError: err.message });
      report({ phase: "error", message: err.message });
      throw e;
    }
  });
}

async function push(s: CloudState): Promise<number> {
  const top = (await query<{ m: string | null }>(`SELECT MAX(id)::text AS m FROM cloudsync.outbox`))[0]?.m;
  if (!top) return 0;
  const entries = await query<{ tbl: string; row_id: string }>(`SELECT DISTINCT tbl, row_id FROM cloudsync.outbox WHERE id <= $1::bigint`, top);
  const changes: { model: string; id: string; op: "U" | "D"; row?: Record<string, unknown> }[] = [];
  for (const e of entries) {
    const info = models.byTable.get(e.tbl);
    if (!info) continue;
    const row = (await delegate(prisma, info.name).findMany({ where: { id: e.row_id }, take: 1 }))[0];
    changes.push(row ? { model: info.name, id: e.row_id, op: "U", row: models.toWire(info.name, row) } : { model: info.name, id: e.row_id, op: "D" });
  }
  let sent = 0;
  for (let i = 0; i < changes.length; i += PAGE) {
    report({ phase: "sending", message: "Sending changes made here", done: i, total: changes.length });
    const r = await call<PushResult>(s, "/push", { base: s.cursor ?? "0", mode: "sync", changes: changes.slice(i, i + PAGE) });
    sent += r.applied;
    for (const c of r.conflicts) await addIssue("conflict", `${c.model}: ${c.reason}`, c.model, c.id);
    for (const c of r.errors) await addIssue("error", `${c.model} was not saved in the cloud: ${c.reason}`, c.model, c.id);
  }
  await exec(`DELETE FROM cloudsync.outbox WHERE id <= $1::bigint`, top);
  return sent;
}

async function pull(s: CloudState) {
  let cursor = s.cursor ?? "0";
  let limit = 2000;
  for (;;) {
    report({ phase: "receiving", message: "Receiving changes made in the cloud" });
    const page = await call<{ changes: { model: string; id: string; op: "U" | "D"; row?: Record<string, unknown> }[]; next: string; more: boolean }>(
      s,
      `/changes?after=${cursor}&limit=${limit}`
    );
    // Records changed here since the last send keep this version; it goes up next time
    const pending = new Set((await query<{ k: string }>(`SELECT tbl || ':' || row_id AS k FROM cloudsync.outbox`)).map((r) => r.k));
    try {
      await prisma.$transaction(
        async (tx) => {
          await tx.$executeRawUnsafe(`SELECT set_config('cloudsync.applying', '1', true)`);
          for (const c of page.changes) {
            const info = models.byName.get(c.model);
            if (!info || pending.has(`${info.table}:${c.id}`)) continue;
            if (c.model === "Sequence") {
              // Counters only move forward here
              if (c.op === "U" && c.row) {
                await tx.$executeRawUnsafe(
                  `INSERT INTO sequences (id, value, prefix) VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE SET value = GREATEST(sequences.value, EXCLUDED.value)`,
                  c.id,
                  Number(c.row.value ?? 0),
                  String(c.row.prefix ?? "")
                );
              }
            } else if (c.op === "D") await delegate(tx, c.model).deleteMany({ where: { id: c.id } });
            else if (c.row) {
              const data = models.fromWire(c.model, { ...c.row, id: c.id }, Prisma.DbNull);
              const { id, ...update } = data;
              await delegate(tx, c.model).upsert({ where: { id }, create: data, update });
            }
          }
        },
        { timeout: 120_000, maxWait: 30_000 }
      );
    } catch (e) {
      // A record in this page points to one in the next page: take a bigger page
      if (page.more && limit < 32_000 && /foreign key|P2003/i.test(String((e as Error).message))) {
        limit *= 4;
        continue;
      }
      throw e;
    }
    cursor = page.next;
    limit = 2000;
    await setState({ cursor });
    if (!page.more) break;
  }
}

async function reserve(s: CloudState, id: string) {
  const r = await call<{ from: number; to: number }>(s, "/reserve", { sequenceId: id, size: BLOCK_SIZES[id] });
  await exec(`INSERT INTO cloudsync.number_blocks (sequence_id, next, last) VALUES ($1, $2, $3)`, id, r.from, r.to);
}

async function topUpNumbers(s: CloudState) {
  for (const [id, size] of Object.entries(BLOCK_SIZES)) {
    if ((await remaining(id)) < size / 4) await reserve(s, id);
  }
}

const refilling = new Map<string, Promise<void>>();
setRefill((id) => {
  // Many vouchers at once share one request
  let p = refilling.get(id);
  if (!p) {
    p = (async () => {
      const s = await getState();
      if (s.token && s.uploaded === "1") await reserve(s, id);
    })().finally(() => refilling.delete(id));
    refilling.set(id, p);
  }
  return p;
});

export async function unlink() {
  const s = await getState();
  if (s.token) await call(s, "/unlink", {}).catch(() => undefined);
  await removeTriggers();
  setLinkedFlag(false);
  await exec(`DELETE FROM cloudsync.outbox`);
  await exec(`DELETE FROM cloudsync.number_blocks`);
  await setState({ token: null, deviceId: null, uploaded: null, cursor: null });
}

export async function status() {
  const s = await getState();
  const pending = Number((await query<{ n: number }>(`SELECT COUNT(DISTINCT (tbl, row_id))::int AS n FROM cloudsync.outbox`))[0]?.n ?? 0);
  const issues = await query<{ id: number; at: Date; kind: string; message: string }>(`SELECT id, at, kind, message FROM cloudsync.issues ORDER BY id DESC LIMIT 50`);
  return {
    linked: Boolean(s.token),
    uploaded: s.uploaded === "1",
    serverUrl: s.serverUrl ?? null,
    schoolCode: s.schoolCode ?? null,
    schoolName: s.schoolName ?? null,
    lastSyncAt: s.lastSyncAt ?? null,
    lastError: s.lastError ?? null,
    pending,
    issues: issues.map((i) => ({ ...i, at: new Date(i.at).toISOString() })),
    progress: eng.progress,
    busy: eng.running !== null,
    syncMinutes: SYNC_MINUTES,
  };
}

export async function clearIssues() {
  await exec(`DELETE FROM cloudsync.issues`);
}

async function tick() {
  try {
    const s = await getState();
    setLinkedFlag(Boolean(s.token && s.uploaded === "1"));
    if (s.token && s.uploaded === "1" && !eng.running) await syncNow();
  } catch {
    // shown on the Cloud Sync page
  }
}

function startTimer() {
  if (eng.timer) return;
  eng.timer = setInterval(tick, SYNC_MINUTES * 60_000);
  eng.timer.unref?.();
}

/** Called once when the web app starts (src/instrumentation.ts). Does nothing until linked. */
export async function startCloudSync() {
  if (eng.started) return;
  eng.started = true;
  // CLOUD_SYNC_AUTO=1: link by itself (and keep trying while Campusly cannot be reached)
  if (autoLinkSettings()) {
    const tryLink = async () => {
      const done = await autoLink().catch(() => false);
      if (!done) setTimeout(tryLink, 10 * 60_000).unref?.();
      else {
        startTimer();
        // An upload that stopped half way (the server restarted) goes on by itself
        const st = await getState().catch(() => null);
        if (st?.token && st.uploaded !== "1" && !eng.running) resumeUpload().catch(() => undefined);
      }
    };
    setTimeout(tryLink, 15_000).unref?.();
  }
  // Only touch the database if this web app was ever linked (no schema = never linked)
  const exists = await query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM information_schema.schemata WHERE schema_name = 'cloudsync'`).catch(() => [{ n: 0 }]);
  if (!Number(exists[0]?.n)) return;
  const s = await getState();
  if (!s.token) return;
  await installTriggers().catch(() => undefined); // tables added since the last start
  setLinkedFlag(s.uploaded === "1");
  startTimer();
  setTimeout(tick, 30_000).unref?.();
}
