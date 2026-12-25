// Whose name and logo the app shows. Al-Huda's own server and the desktop app
// always show the school's own. The online app for every school (MULTI_SCHOOL=1)
// shows Campusly before sign-in, Al-Huda's details only when signed in to Al-Huda,
// and every other school's own name, logo and code.
// Safe for pages and API routes (no database access here).

/** Al-Huda's school code on Campusly */
export const HOME_SCHOOL_CODE = "AHPS";

/** The online app for every school (pages read the public flag, the server MULTI_SCHOOL) */
export const MULTI_SCHOOL_APP =
  process.env.NEXT_PUBLIC_MULTI_SCHOOL === "1" || process.env.MULTI_SCHOOL?.trim() === "1";

export const CAMPUSLY = {
  name: "Campusly",
  tagline: "School management",
  logo: "/campusly-logo.png",
} as const;

/** true when Al-Huda's own names, logo and numbering apply */
export function isHomeSchool(code: string | null | undefined): boolean {
  return !MULTI_SCHOOL_APP || (code ?? "").toUpperCase() === HOME_SCHOOL_CODE;
}

/** "AHPS-S-2026-001" -> "GHS-S-2026-001" for another school in the online app */
export function withSchoolCode(text: string, code: string | null | undefined): string {
  if (!code || isHomeSchool(code)) return text;
  return text.replace(/^AHPS(?=[-/])/, code.toUpperCase());
}

/** Placeholder sign-in emails made for students without one */
export function studentEmailDomain(code: string | null | undefined): string {
  return isHomeSchool(code) ? "stdatalhuda.com" : `${code!.toLowerCase()}.students.campusly.app`;
}
