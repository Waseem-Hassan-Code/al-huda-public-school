import { prisma } from "./prisma";
import { SYSTEM_USER_ID } from "./system-user-id";

/** The main admin's id: the oldest Super Admin (the same account the Campusly admin app resets) */
export async function mainAdminId(): Promise<string | null> {
  const u = await prisma.user.findFirst({
    where: { role: "SUPER_ADMIN", id: { not: SYSTEM_USER_ID } },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  return u?.id ?? null;
}
