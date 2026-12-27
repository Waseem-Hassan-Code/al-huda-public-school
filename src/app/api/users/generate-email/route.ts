import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";
import { CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";
import { MULTI_SCHOOL, requestSchoolCode } from "@/lib/tenant";
import { departmentPart, emailPart, staffEmailDomain } from "@/lib/staff-email";

// GET /api/users/generate-email?first=John&last=Doe&department=Finance[&except=<user id>]
// A sign-in email for a staff member that no one else has: john.doe@<school>.user.at.finance.campusly.app
// (john.doe2@... when taken). Its username (the part before @) is free too.
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.CREATE_USER) && !hasPermission(session.user.role, Permission.UPDATE_USER)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const q = request.nextUrl.searchParams;
  const base = emailPart(q.get("first"), q.get("last"));
  const department = (q.get("department") ?? "").trim();
  const except = q.get("except") ?? undefined;
  if (!base) return NextResponse.json({ error: "Enter the first and last name first" }, { status: 400 });
  if (!departmentPart(department)) return NextResponse.json({ error: "Choose a department" }, { status: 400 });

  // String(): the desktop app fills the school code in at run time (an object with toString)
  const code = (MULTI_SCHOOL ? await requestSchoolCode() : null) ?? String(CAMPUSLY_SCHOOL_CODE);
  if (!code) return NextResponse.json({ error: "This app is not linked to a school yet. Link it in Settings, then try again." }, { status: 400 });
  const domain = staffEmailDomain(code, department);
  for (let n = 1; n < 500; n++) {
    const local = n === 1 ? base : `${base}${n}`;
    const email = `${local}@${domain}`;
    const taken = await prisma.user.findFirst({
      where: { OR: [{ email }, { username: local }], ...(except ? { id: { not: except } } : {}) },
      select: { id: true },
    });
    if (!taken) return NextResponse.json({ email, username: local, domain });
  }
  return NextResponse.json({ error: "Could not find a free email; add a middle name" }, { status: 409 });
}
