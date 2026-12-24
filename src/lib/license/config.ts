// Licensing: which schools may use the web app, and whether they have paid.
// The list lives in Al-Huda's Firebase project (Firestore collection "licenses"):
//   owner   Al-Huda's own web app. Its super admin approves schools, records
//           payments and locks schools that have not paid (/super-admin).
//   client  A school's copy of the web app. It asks for access once, then checks
//           its licence every few hours and locks itself (read-only) when unpaid.
//   off     No licence checks (the default, so nothing changes until it is set).
// Set CAMPUSLY_LICENSE=owner or client in .env.

export type LicenseMode = "owner" | "client" | "off";

export function licenseMode(): LicenseMode {
  const v = (process.env.CAMPUSLY_LICENSE ?? "").trim().toLowerCase();
  return v === "owner" || v === "client" ? v : "off";
}

// Campusly's own Firebase project for licences (not the old mobile app's project).
// .env: LICENSE_FIREBASE_PROJECT_ID and LICENSE_FIREBASE_API_KEY (Firebase console >
// Project settings > General > Your apps > Web app). The super admin also needs the
// project's service account file (FIREBASE_SERVICE_ACCOUNT_FILE).
export const FIREBASE_PROJECT_ID = process.env.LICENSE_FIREBASE_PROJECT_ID || "";
export const FIREBASE_API_KEY = process.env.LICENSE_FIREBASE_API_KEY || "";

/** Days after the paid-until date before the school becomes read-only (unless set per school). */
export const DEFAULT_GRACE_DAYS = 7;
/** A warning shows this many days before the paid-until date. */
export const DUE_SOON_DAYS = 5;
/** How often a school's web app checks its licence. */
export const CHECK_HOURS = 6;

/** Today in Pakistan, as YYYY-MM-DD. */
export function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Same day `months` later (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
