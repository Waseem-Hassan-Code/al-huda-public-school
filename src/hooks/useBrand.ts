"use client";

// Whose name to show on screen (see lib/web-brand.ts). In the online app for every
// school this is the signed-in school; elsewhere always the school's own.
import { useSession } from "next-auth/react";
import { CAMPUSLY, MULTI_SCHOOL_APP, isHomeSchool } from "@/lib/web-brand";

export interface ScreenBrand {
  multi: boolean;
  code: string | null;
  /** The other school's name in the online app; null = show the school's own (built-in) name */
  otherName: string | null;
  home: boolean;
}

export function useBrand(): ScreenBrand {
  const { data } = useSession();
  const user = data?.user as { schoolCode?: string; schoolName?: string } | undefined;
  const code = user?.schoolCode ?? null;
  if (!MULTI_SCHOOL_APP) return { multi: false, code: null, otherName: null, home: true };
  const home = !!code && isHomeSchool(code);
  return { multi: true, code, otherName: home ? null : user?.schoolName || (code ? code : CAMPUSLY.name), home };
}
