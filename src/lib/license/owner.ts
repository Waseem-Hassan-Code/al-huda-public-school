// Super admin (Al-Huda's own web app, CAMPUSLY_LICENSE=owner): approves schools,
// records their payments and locks schools that have not paid.
import { randomBytes } from "node:crypto";
import { DEFAULT_GRACE_DAYS, addMonths, today } from "./config";
import { FirestoreError, adminAdd, adminGet, adminList, adminPatch } from "./firestore";
import { phaseOf, type License } from "./phase";

export interface Payment {
  id: string;
  amount: number;
  months: number;
  method: string;
  reference?: string;
  paidOn: string;
  paidUntilBefore: string | null;
  paidUntilAfter: string;
  recordedBy: string;
  recordedAt: string;
}

export async function listSchools() {
  const rows = (await adminList("licenses")) as unknown as License[];
  return rows
    .map((l) => ({ ...l, ...phaseOf(l) }))
    .sort((a, b) => (a.status === "PENDING" ? 0 : 1) - (b.status === "PENDING" ? 0 : 1) || (a.schoolName ?? "").localeCompare(b.schoolName ?? ""));
}

async function find(id: string): Promise<License> {
  const l = (await adminGet(`licenses/${id}`)) as unknown as License | null;
  if (!l) throw new FirestoreError("School not found", 404);
  return l;
}

/**
 * A school added by the super admin. Its id is the access key the school types
 * into its web app once (32 characters, private to the school).
 */
export async function createSchool(
  o: { schoolName: string; city: string; contactName: string; phone: string; email?: string; students?: number; monthlyFee: number; paidUntil: string; graceDays?: number },
  by: string
) {
  const id = randomBytes(24).toString("base64url");
  const now = new Date().toISOString();
  await adminPatch(
    `licenses/${id}`,
    {
      status: "ACTIVE",
      schoolName: o.schoolName.slice(0, 120),
      city: o.city.slice(0, 60),
      contactName: o.contactName.slice(0, 80),
      phone: o.phone.slice(0, 30),
      email: (o.email ?? "").slice(0, 120),
      students: o.students ?? 0,
      monthlyFee: o.monthlyFee,
      paidUntil: o.paidUntil,
      graceDays: o.graceDays ?? DEFAULT_GRACE_DAYS,
      requestedAt: now,
      approvedAt: now,
      approvedBy: by,
      addedBy: "super admin",
    },
    true
  );
  return { id };
}

export async function approve(id: string, o: { monthlyFee: number; paidUntil: string; graceDays?: number }, by: string) {
  const l = await find(id);
  if (l.status !== "PENDING" && l.status !== "REJECTED") throw new FirestoreError("This school is already approved", 409);
  await adminPatch(`licenses/${id}`, {
    status: "ACTIVE",
    monthlyFee: o.monthlyFee,
    paidUntil: o.paidUntil,
    graceDays: o.graceDays ?? DEFAULT_GRACE_DAYS,
    approvedAt: new Date().toISOString(),
    approvedBy: by,
    rejectReason: null,
  });
}

export async function reject(id: string, reason: string) {
  await find(id);
  await adminPatch(`licenses/${id}`, { status: "REJECTED", rejectReason: reason.slice(0, 300) });
}

/** Locks the school now (read-only), whatever it has paid. */
export async function suspend(id: string, reason: string) {
  const l = await find(id);
  if (l.status !== "ACTIVE") throw new FirestoreError("Only an active school can be locked", 409);
  await adminPatch(`licenses/${id}`, { status: "SUSPENDED", notes: reason ? reason.slice(0, 300) : (l.notes ?? null) });
}

export async function unsuspend(id: string) {
  const l = await find(id);
  if (l.status !== "SUSPENDED") throw new FirestoreError("This school is not locked", 409);
  await adminPatch(`licenses/${id}`, { status: "ACTIVE" });
}

export async function update(id: string, o: { monthlyFee?: number; graceDays?: number; paidUntil?: string; notes?: string; schoolName?: string; phone?: string }) {
  await find(id);
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined) data[k] = v;
  if (Object.keys(data).length) await adminPatch(`licenses/${id}`, data);
}

/** Records a payment and moves the paid-until date forward by the months paid. */
export async function recordPayment(id: string, p: { amount: number; months: number; method: string; reference?: string; paidOn?: string }, by: string) {
  const l = await find(id);
  if (l.status === "PENDING" || l.status === "REJECTED") throw new FirestoreError("Approve the school first", 409);
  const paidOn = p.paidOn || today();
  // Paying late starts the new months from today, paying early adds to what is left
  const from = l.paidUntil && l.paidUntil >= today() ? l.paidUntil : today();
  const after = addMonths(from, p.months);
  const payment: Omit<Payment, "id"> = {
    amount: p.amount,
    months: p.months,
    method: p.method,
    reference: p.reference ?? "",
    paidOn,
    paidUntilBefore: l.paidUntil ?? null,
    paidUntilAfter: after,
    recordedBy: by,
    recordedAt: new Date().toISOString(),
  };
  await adminAdd(`licenses/${id}/payments`, payment);
  await adminPatch(`licenses/${id}`, {
    paidUntil: after,
    lastPaymentAt: paidOn,
    lastPaymentAmount: p.amount,
    totalPaid: (l.totalPaid ?? 0) + p.amount,
  });
  return { paidUntil: after };
}

export async function payments(id: string): Promise<Payment[]> {
  const rows = (await adminList(`licenses/${id}/payments`)) as unknown as Payment[];
  return rows.sort((a, b) => (b.recordedAt ?? "").localeCompare(a.recordedAt ?? ""));
}

/** Text shown to schools on the locked and waiting screens (your phone number, how to pay). */
export async function getContact(): Promise<string> {
  return (((await adminGet("license_config/public")) ?? {}).contact as string) ?? "";
}
export async function setContact(contact: string) {
  await adminPatch("license_config/public", { contact: contact.slice(0, 400) }, true);
}
