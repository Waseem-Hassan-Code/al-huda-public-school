// Receipt, voucher and admission numbers while this web app syncs with the cloud.
// The cloud hands out blocks of numbers (the desktop app gets its own blocks), so
// two places never make the same number. Not linked: returns null and the web app
// counts as it always did.
import { prisma } from "@/lib/prisma";

const g = globalThis as { __cloudSyncLinked?: boolean };
export const setLinkedFlag = (on: boolean) => {
  g.__cloudSyncLinked = on;
};

type Refill = (sequenceId: string) => Promise<void>;
const r = globalThis as { __cloudSyncRefill?: Refill };
/** The sync engine registers how to ask the cloud for a new block right away. */
export const setRefill = (fn: Refill) => {
  r.__cloudSyncRefill = fn;
};

/** How many numbers to ask for at a time, per counter the web app uses. */
export const BLOCK_SIZES: Record<string, number> = { VOUCHER: 1000, RECEIPT: 300, student: 30, TEACHER: 5, SALARY: 50 };

export async function takeCloudNumber(sequenceId: string): Promise<{ id: string; value: number; prefix: string } | null> {
  if (!g.__cloudSyncLinked || !BLOCK_SIZES[sequenceId]) return null;
  const got = await takeFromBlock(sequenceId);
  if (got || !r.__cloudSyncRefill) return got;
  // Block used up (e.g. many vouchers at once): ask the cloud for more now.
  // Offline: the web app counts on by itself, as before.
  await r.__cloudSyncRefill(sequenceId).catch(() => undefined);
  return takeFromBlock(sequenceId);
}

async function takeFromBlock(sequenceId: string): Promise<{ id: string; value: number; prefix: string } | null> {
  try {
    const rows = await prisma.$queryRawUnsafe<{ value: number }[]>(
      `UPDATE cloudsync.number_blocks SET next = next + 1
       WHERE id = (SELECT id FROM cloudsync.number_blocks WHERE sequence_id = $1 AND next <= last ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED)
       RETURNING next - 1 AS value`,
      sequenceId
    );
    if (!rows.length) return null;
    const value = Number(rows[0].value);
    // Keep the local counter at least as far, so numbering never goes backwards if unlinked
    await prisma.$executeRawUnsafe(
      `INSERT INTO sequences (id, value, prefix) VALUES ($1, $2, '') ON CONFLICT (id) DO UPDATE SET value = GREATEST(sequences.value, EXCLUDED.value)`,
      sequenceId,
      value
    );
    return { id: sequenceId, value, prefix: "" };
  } catch {
    return null;
  }
}

export async function remaining(sequenceId: string): Promise<number> {
  const r = await prisma.$queryRawUnsafe<{ n: number | null }[]>(
    `SELECT SUM(last - next + 1)::int AS n FROM cloudsync.number_blocks WHERE sequence_id = $1 AND next <= last`,
    sequenceId
  );
  return Number(r[0]?.n ?? 0);
}
