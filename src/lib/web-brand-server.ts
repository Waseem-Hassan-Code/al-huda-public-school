// The school of the current request, for API routes and server pages (see web-brand.ts).
import { MULTI_SCHOOL, findSchool, requestSchoolCode } from "./tenant";
import { SCHOOL } from "./school-info";
import { CAMPUSLY, HOME_SCHOOL_CODE } from "./web-brand";

export interface RequestBrand {
  multi: boolean;
  /** null: nobody signed in (online app) */
  code: string | null;
  name: string;
  /** Al-Huda's own names, logo and numbering */
  home: boolean;
}

export async function requestBrand(): Promise<RequestBrand> {
  if (!MULTI_SCHOOL) return { multi: false, code: HOME_SCHOOL_CODE, name: SCHOOL.name, home: true };
  const code = await requestSchoolCode().catch(() => null);
  if (!code) return { multi: true, code: null, name: CAMPUSLY.name, home: false };
  const upper = code.toUpperCase();
  if (upper === HOME_SCHOOL_CODE) return { multi: true, code: upper, name: SCHOOL.name, home: true };
  const school = await findSchool(upper).catch(() => null);
  return { multi: true, code: upper, name: school?.name ?? upper, home: false };
}
