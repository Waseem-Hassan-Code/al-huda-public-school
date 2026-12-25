import { NextResponse } from "next/server";
import { MULTI_SCHOOL, findSchool, requestSchoolCode, schoolClosed } from "@/lib/tenant";

export const dynamic = "force-dynamic";

// Is this school paused from the super admin portal? Then everyone signs out
// (components/layout/PauseWatch.tsx) and the sign-in page says why.
//   desktop app: the Campusly server said so at the last sync (lib/license/client.ts)
//   online app for every school: the signed-in school's status on Campusly
const MESSAGE = "Your school's Campusly account is paused. Please contact your school office.";

export async function GET() {
  if ((globalThis as { __licensePhase?: string }).__licensePhase === "paused") {
    return NextResponse.json({ paused: true, message: MESSAGE });
  }
  if (MULTI_SCHOOL) {
    const code = await requestSchoolCode().catch(() => null);
    const school = code ? await findSchool(code).catch(() => null) : null;
    if (school && schoolClosed(school)) return NextResponse.json({ paused: true, message: MESSAGE });
  }
  return NextResponse.json({ paused: false });
}
