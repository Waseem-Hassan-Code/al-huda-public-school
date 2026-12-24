// Cloud Sync bookkeeping, in its own "cloudsync" schema of this web app's
// database (Prisma never touches it). Triggers note every change to the school's
// tables so it can be sent to the cloud; changes that come FROM the cloud are
// written with cloudsync.applying = '1' and are not noted again.
import { prisma } from "@/lib/prisma";

const SETUP = [
  `CREATE SCHEMA IF NOT EXISTS cloudsync`,
  `CREATE TABLE IF NOT EXISTS cloudsync.state (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS cloudsync.outbox (id BIGSERIAL PRIMARY KEY, tbl TEXT NOT NULL, row_id TEXT NOT NULL, op TEXT NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS outbox_tbl_row ON cloudsync.outbox (tbl, row_id)`,
  `CREATE TABLE IF NOT EXISTS cloudsync.number_blocks (id SERIAL PRIMARY KEY, sequence_id TEXT NOT NULL, next INTEGER NOT NULL, last INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS cloudsync.issues (id SERIAL PRIMARY KEY, at TIMESTAMPTZ NOT NULL DEFAULT now(), kind TEXT NOT NULL, model TEXT, row_id TEXT, message TEXT NOT NULL)`,
  `CREATE OR REPLACE FUNCTION cloudsync.capture() RETURNS trigger LANGUAGE plpgsql AS $$
   BEGIN
     IF current_setting('cloudsync.applying', true) = '1' THEN RETURN NULL; END IF;
     INSERT INTO cloudsync.outbox (tbl, row_id, op)
     VALUES (TG_TABLE_NAME, CASE WHEN TG_OP = 'DELETE' THEN OLD.id::text ELSE NEW.id::text END, CASE WHEN TG_OP = 'DELETE' THEN 'D' ELSE 'U' END);
     RETURN NULL;
   END $$`,
];

type G = { __cloudSyncReady?: Promise<void> };
const g = globalThis as G;

export const exec = (sql: string, ...args: unknown[]) => prisma.$executeRawUnsafe(sql, ...args);
export const query = <T>(sql: string, ...args: unknown[]) => prisma.$queryRawUnsafe<T[]>(sql, ...args);

/** Creates the bookkeeping tables (safe to run again). */
export function ensureSetup(): Promise<void> {
  g.__cloudSyncReady ??= (async () => {
    for (const sql of SETUP) await exec(sql);
  })().catch((e) => {
    g.__cloudSyncReady = undefined;
    throw e;
  });
  return g.__cloudSyncReady;
}

/** Notes changes on every school table (tables added later get it at the next start). */
export async function installTriggers() {
  await ensureSetup();
  const tables = await query<{ table_name: string }>(
    `SELECT c.table_name FROM information_schema.columns c
     JOIN information_schema.tables t ON t.table_schema = c.table_schema AND t.table_name = c.table_name
     WHERE c.table_schema = 'public' AND c.column_name = 'id' AND t.table_type = 'BASE TABLE'
       AND c.table_name NOT IN ('_prisma_migrations', 'sequences')`
  );
  for (const { table_name } of tables) {
    const t = table_name.replace(/"/g, '""');
    await exec(`DROP TRIGGER IF EXISTS cloudsync_capture ON public."${t}"`);
    await exec(`CREATE TRIGGER cloudsync_capture AFTER INSERT OR UPDATE OR DELETE ON public."${t}" FOR EACH ROW EXECUTE FUNCTION cloudsync.capture()`);
  }
}

export async function removeTriggers() {
  const rows = await query<{ table_name: string }>(
    `SELECT cl.relname AS table_name FROM pg_trigger tr JOIN pg_class cl ON cl.oid = tr.tgrelid JOIN pg_namespace n ON n.oid = cl.relnamespace
     WHERE n.nspname = 'public' AND tr.tgname = 'cloudsync_capture'`
  );
  for (const { table_name } of rows) await exec(`DROP TRIGGER IF EXISTS cloudsync_capture ON public."${table_name.replace(/"/g, '""')}"`);
}

export interface CloudState {
  serverUrl?: string;
  schoolCode?: string;
  schoolName?: string;
  deviceId?: string;
  token?: string;
  /** "1" once this web app's data has been sent to the cloud */
  uploaded?: string;
  cursor?: string;
  lastSyncAt?: string;
  lastError?: string;
}

export async function getState(): Promise<CloudState> {
  await ensureSetup();
  const rows = await query<{ key: string; value: string }>(`SELECT key, value FROM cloudsync.state`);
  return Object.fromEntries(rows.map((r) => [r.key, r.value])) as CloudState;
}

export async function setState(values: Partial<Record<keyof CloudState, string | null>>) {
  await ensureSetup();
  for (const [k, v] of Object.entries(values)) {
    if (v === null || v === undefined) await exec(`DELETE FROM cloudsync.state WHERE key = $1`, k);
    else await exec(`INSERT INTO cloudsync.state (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, k, v);
  }
}

export async function addIssue(kind: "conflict" | "error" | "notice", message: string, model?: string, rowId?: string) {
  await exec(`INSERT INTO cloudsync.issues (kind, model, row_id, message) VALUES ($1, $2, $3, $4)`, kind, model ?? null, rowId ?? null, message);
  await exec(`DELETE FROM cloudsync.issues WHERE id NOT IN (SELECT id FROM cloudsync.issues ORDER BY id DESC LIMIT 300)`);
}
