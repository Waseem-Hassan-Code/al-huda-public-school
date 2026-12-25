// The super admin portal talking to the Campusly API's owner routes, so a school
// added here also gets its cloud database (and first admin), and the server knows
// each school's subscription (it refuses changes from unpaid schools).
// .env: CAMPUSLY_API_URL (already there) and CAMPUSLY_OWNER_KEY (= OWNER_API_KEY in campusly/apps/api/.env)
import { FirestoreError } from "./firestore";

function config() {
  const base = (process.env.CAMPUSLY_API_URL ?? "").replace(/\/+$/, "");
  const key = process.env.CAMPUSLY_OWNER_KEY ?? "";
  if (!base || !key) throw new FirestoreError("Connect the portal to the Campusly server: add CAMPUSLY_OWNER_KEY (the API's OWNER_API_KEY) to .env and restart.", 500);
  return { base, key };
}

async function owner<T>(path: string, method: string, body?: unknown): Promise<T> {
  const { base, key } = config();
  let res: Response;
  try {
    res = await fetch(`${base}/api/v1/owner${path}`, {
      method,
      headers: { "Content-Type": "application/json", "x-owner-key": key },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
      cache: "no-store",
    });
  } catch {
    throw new FirestoreError("The Campusly server is not responding. Is the API running?", 503);
  }
  const data = (await res.json().catch(() => ({}))) as { message?: string | string[] };
  if (!res.ok) {
    const msg = Array.isArray(data.message) ? data.message.join(", ") : data.message;
    throw new FirestoreError(msg || `Campusly server answered ${res.status}`, res.status);
  }
  return data as T;
}

export function createCloudSchool(s: { code: string; name: string; city: string; phone?: string; admin: { name: string; username: string; email: string; password: string } }) {
  return owner<{ code: string; database: string }>("/schools", "POST", s);
}

export interface CloudLicence {
  code: string;
  managed: boolean;
  paidUntil?: string | null;
  graceDays?: number | null;
  suspended?: boolean;
  contact?: string | null;
  accessKey?: string;
}

export function pushLicence(l: CloudLicence) {
  const { code, ...rest } = l;
  return owner<{ ok: boolean }>(`/schools/${encodeURIComponent(code)}/licence`, "PUT", rest);
}

export function pushLicences(list: CloudLicence[]) {
  return owner<{ code: string; ok: boolean; error?: string }[]>("/licences", "PUT", { schools: list });
}

/** Starter classes (Playgroup to Class 12) and subjects, for a school with no classes yet. */
export function seedCloudStarter(code: string) {
  return owner<{ classes: number; subjects: number }>(`/schools/${encodeURIComponent(code)}/starter-data`, "POST", {});
}

/** A new password for the school's first admin. */
export function resetCloudAdminPassword(code: string, username?: string) {
  return owner<{ username: string; password: string }>(`/schools/${encodeURIComponent(code)}/admin-password`, "POST", username ? { username } : {});
}

/** Hard delete of the school and its database on the Campusly server. */
export function deleteCloudSchool(code: string) {
  return owner<{ code: string; databaseDropped: boolean }>(`/schools/${encodeURIComponent(code)}`, "DELETE", { confirm: code });
}

export const cloudConfigured = () => !!process.env.CAMPUSLY_API_URL && !!process.env.CAMPUSLY_OWNER_KEY;

// ---- Platform view and controls (super admin portal tabs) ----

export const cloudOverview = () => owner<Record<string, unknown>>("/overview", "GET");
export const cloudDatabases = () => owner<unknown[]>("/databases", "GET");
export const cloudDevices = (code: string) => owner<Record<string, unknown>>(`/schools/${encodeURIComponent(code)}/devices`, "GET");
export const cloudRevokeDevice = (code: string, id: string) =>
  owner<{ ok: boolean }>(`/schools/${encodeURIComponent(code)}/devices/${encodeURIComponent(id)}/revoke`, "POST", {});
/** Signs everyone of the school out (phones, desktop apps, online app) until restored */
export const cloudPause = (code: string, reason: string) =>
  owner<{ ok: boolean; signedOutPhones?: number }>(`/schools/${encodeURIComponent(code)}/pause`, "POST", { reason });
export const cloudRestore = (code: string) => owner<{ ok: boolean; status?: string }>(`/schools/${encodeURIComponent(code)}/restore`, "POST", {});
export const cloudAudit = (code?: string) => owner<unknown[]>(`/audit?limit=200${code ? `&school=${encodeURIComponent(code)}` : ""}`, "GET");
export const cloudSignups = (status = "ALL") => owner<CloudSignup[]>(`/signups?status=${encodeURIComponent(status)}`, "GET");
export const cloudSignupApproved = (id: string, d: { schoolCode: string; accessKey: string; adminUsername: string; adminPassword: string }) =>
  owner<{ ok: boolean }>(`/signups/${encodeURIComponent(id)}/approved`, "POST", d);
export const cloudSignupRejected = (id: string, reason: string) => owner<{ ok: boolean }>(`/signups/${encodeURIComponent(id)}/reject`, "POST", { reason });

export interface CloudSignup {
  id: string;
  source: "WEBSITE" | "DESKTOP";
  schoolName: string;
  city: string;
  address: string | null;
  contactName: string;
  whatsapp: string;
  phone: string | null;
  email: string | null;
  students: number | null;
  message: string | null;
  deviceName: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectReason: string | null;
  schoolCode: string | null;
  claimed: boolean;
  requests: number;
  createdAt: string;
  decidedAt: string | null;
}
