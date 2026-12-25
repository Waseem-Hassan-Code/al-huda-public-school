// Super admin portal (Al-Huda's own web app, CAMPUSLY_LICENSE=owner): adds
// schools, records their payments and locks schools that have not paid.
// Firestore keeps the school list and payments; every change is also sent to the
// Campusly server, which creates the school's database and enforces the lock.
import { randomBytes, randomInt } from "node:crypto";
import { DEFAULT_GRACE_DAYS, addMonths, today } from "./config";
import { cloudConfigured, cloudPause, cloudRestore, cloudSignupApproved, cloudSignups, createCloudSchool, deleteCloudSchool, resetCloudAdminPassword, seedCloudStarter, pushLicence, pushLicences, type CloudLicence } from "./campusly-owner";
import { FirestoreError, adminAdd, adminDelete, adminGet, adminList, adminPatch } from "./firestore";
import { phaseOf, type License } from "./phase";

type School = License & { schoolCode?: string; adminUsername?: string };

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

async function contactText(): Promise<string | null> {
  return (((await adminGet("license_config/public").catch(() => null)) ?? {}).contact as string) || null;
}

function cloudLicence(l: School, contact: string | null, withKey = false): CloudLicence {
  return {
    code: l.schoolCode!,
    managed: true,
    paidUntil: l.paidUntil ?? null,
    graceDays: l.graceDays ?? DEFAULT_GRACE_DAYS,
    suspended: l.status === "SUSPENDED",
    contact,
    ...(withKey ? { accessKey: l.id } : {}),
  };
}

/** Sends one school's subscription to the Campusly server (schools with a cloud database only). */
async function pushOne(id: string): Promise<string | null> {
  const l = (await adminGet(`licenses/${id}`)) as unknown as School | null;
  if (!l?.schoolCode || !cloudConfigured()) return null;
  try {
    await pushLicence(cloudLicence({ ...l, id }, await contactText(), true));
    return null;
  } catch (e) {
    return `Saved, but the Campusly server was not updated: ${(e as Error).message}. It is sent again when you open this page.`;
  }
}

export async function listSchools() {
  const rows = (await adminList("licenses")) as unknown as School[];
  // Keep the server in step (in case an update was missed while it was off)
  const cloud = rows.filter((l) => l.schoolCode && l.status !== "PENDING" && l.status !== "REJECTED");
  if (cloud.length && cloudConfigured()) {
    void contactText()
      .then((c) => pushLicences(cloud.map((l) => cloudLicence(l, c, true))))
      .catch(() => undefined);
  }
  return rows
    .map((l) => ({ ...l, ...phaseOf(l) }))
    .sort((a, b) => (a.status === "PENDING" ? 0 : 1) - (b.status === "PENDING" ? 0 : 1) || (a.schoolName ?? "").localeCompare(b.schoolName ?? ""));
}

async function find(id: string): Promise<School> {
  const l = (await adminGet(`licenses/${id}`)) as unknown as School | null;
  if (!l) throw new FirestoreError("School not found", 404);
  return l;
}

/** Starter classes and subjects for a school that has none yet. */
export async function addStarterData(id: string) {
  const l = await find(id);
  if (!l.schoolCode) throw new FirestoreError("This school has no online database yet", 409);
  return seedCloudStarter(l.schoolCode);
}

/** A new password for the school's admin account (when the first one was lost). */
export async function resetAdminPassword(id: string) {
  const l = await find(id);
  if (!l.schoolCode) throw new FirestoreError("This school has no online database yet", 409);
  return resetCloudAdminPassword(l.schoolCode, l.adminUsername);
}

/** Initials, then _ and a random part, e.g. IMS_7K3Q9A */
const SCHOOL_CODE = /^[A-Z][A-Z0-9]{1,9}_[A-Z0-9]{4,6}$/;

/**
 * Hard delete: the school's database and everything about it on the Campusly
 * server, then its licence and payments here. Cannot be undone.
 * `confirm` must be the school code (or the school name for a request without one).
 */
export async function deleteSchool(id: string, confirm: string) {
  const l = await find(id);
  const expected = (l.schoolCode ?? l.schoolName ?? "").trim().toUpperCase();
  if (!expected || confirm.trim().toUpperCase() !== expected) {
    throw new FirestoreError(`Type ${l.schoolCode ? "the school code" : "the school name"} exactly to confirm`, 400);
  }
  if (l.schoolCode) await deleteCloudSchool(l.schoolCode);
  for (const p of await adminList(`licenses/${id}/payments`)) await adminDelete(`licenses/${id}/payments/${p.id}`);
  await adminDelete(`licenses/${id}`);
  return { deleted: l.schoolName };
}

function newPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  return Array.from({ length: 10 }, () => chars[randomInt(chars.length)]).join("");
}

/**
 * A new school: its cloud database with a first admin, and its licence. The access
 * key (the licence's id) is what the school types into the desktop app once.
 */
export async function createSchool(
  o: {
    schoolCode: string;
    schoolName: string;
    city: string;
    contactName: string;
    phone: string;
    email?: string;
    students?: number;
    monthlyFee: number;
    paidUntil: string;
    graceDays?: number;
  },
  by: string
) {
  const id = randomBytes(24).toString("base64url");
  const code = o.schoolCode.toUpperCase();
  if (!SCHOOL_CODE.test(code)) throw new FirestoreError("School code: the school's initials, _ and 4 to 6 letters or digits, e.g. IMS_7K3Q9A", 400);
  const adminUsername = "admin";
  const adminPassword = newPassword();
  // 1. The school's database on the Campusly server (refuses a code that is taken)
  await createCloudSchool({
    code,
    name: o.schoolName,
    city: o.city,
    phone: o.phone,
    admin: { name: o.contactName || "Admin", username: adminUsername, email: o.email || `admin@${code.toLowerCase()}.campusly.local`, password: adminPassword },
  });
  // 2. The licence
  const now = new Date().toISOString();
  await adminPatch(
    `licenses/${id}`,
    {
      status: "ACTIVE",
      schoolCode: code,
      adminUsername,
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
  // 3. The server learns the subscription and the access key
  const warning = await pushOne(id);
  return { id, schoolCode: code, adminUsername, adminPassword, warning };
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
  return pushOne(id);
}

export async function reject(id: string, reason: string) {
  await find(id);
  await adminPatch(`licenses/${id}`, { status: "REJECTED", rejectReason: reason.slice(0, 300) });
  return null;
}

/** Locks the school now (read-only), whatever it has paid. */
export async function suspend(id: string, reason: string) {
  const l = await find(id);
  if (l.status !== "ACTIVE") throw new FirestoreError("Only an active school can be locked", 409);
  await adminPatch(`licenses/${id}`, { status: "SUSPENDED", notes: reason ? reason.slice(0, 300) : (l.notes ?? null) });
  return pushOne(id);
}

export async function unsuspend(id: string) {
  const l = await find(id);
  if (l.status !== "SUSPENDED") throw new FirestoreError("This school is not locked", 409);
  await adminPatch(`licenses/${id}`, { status: "ACTIVE" });
  return pushOne(id);
}

export async function update(id: string, o: { monthlyFee?: number; graceDays?: number; paidUntil?: string; notes?: string; schoolName?: string; phone?: string }) {
  await find(id);
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined) data[k] = v;
  if (Object.keys(data).length) await adminPatch(`licenses/${id}`, data);
  return pushOne(id);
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
  return { paidUntil: after, warning: await pushOne(id) };
}

export async function payments(id: string): Promise<Payment[]> {
  const rows = (await adminList(`licenses/${id}/payments`)) as unknown as Payment[];
  return rows.sort((a, b) => (b.recordedAt ?? "").localeCompare(a.recordedAt ?? ""));
}

/** Text shown to schools on the overdue and locked screens (your phone number, how to pay). */
export async function getContact(): Promise<string> {
  return (await contactText()) ?? "";
}
export async function setContact(contact: string) {
  await adminPatch("license_config/public", { contact: contact.slice(0, 400) }, true);
}

// ---- Pause / restore: everyone of the school is signed out until restored ----

export async function pause(id: string, reason: string) {
  const l = await find(id);
  if (!l.schoolCode) throw new FirestoreError("This school has no online database yet", 409);
  const r = await cloudPause(l.schoolCode, reason.slice(0, 300));
  await adminPatch(`licenses/${id}`, { paused: true, pausedAt: new Date().toISOString(), pausedReason: reason.slice(0, 300) || null });
  return r;
}

export async function restore(id: string) {
  const l = await find(id);
  if (!l.schoolCode) throw new FirestoreError("This school has no online database yet", 409);
  const r = await cloudRestore(l.schoolCode);
  await adminPatch(`licenses/${id}`, { paused: false, pausedAt: null, pausedReason: null });
  return r;
}

// ---- Sign-up requests from the website and the desktop app ----

/**
 * Approves a sign-up: the school is added the usual way (its database, first
 * admin and licence), then the details go back to whoever asked (the desktop
 * app sets itself up with them; the website shows them once).
 */
export async function approveSignup(
  signupId: string,
  o: { schoolCode: string; monthlyFee: number; paidUntil: string; graceDays?: number },
  by: string
) {
  const s = (await cloudSignups("PENDING")).find((x) => x.id === signupId);
  if (!s) throw new FirestoreError("This request is no longer waiting", 409);
  const made = await createSchool(
    {
      schoolCode: o.schoolCode,
      schoolName: s.schoolName,
      city: s.city,
      contactName: s.contactName,
      phone: s.whatsapp,
      email: s.email ?? undefined,
      students: s.students ?? 0,
      monthlyFee: o.monthlyFee,
      paidUntil: o.paidUntil,
      graceDays: o.graceDays,
    },
    by
  );
  await cloudSignupApproved(signupId, { schoolCode: made.schoolCode, accessKey: made.id, adminUsername: made.adminUsername, adminPassword: made.adminPassword });
  return { ...made, accessKey: made.id, whatsapp: s.whatsapp, contactName: s.contactName, schoolName: s.schoolName };
}
