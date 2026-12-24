import { notFound, redirect } from "next/navigation";
import { licenseMode } from "@/lib/license/config";
import { superAdminSession } from "@/lib/license/super-auth";
import SuperAdminConsole from "./console";

export const dynamic = "force-dynamic";

export default async function SuperAdminPage() {
  if (licenseMode() !== "owner") notFound();
  const session = await superAdminSession();
  if (!session) redirect("/super-admin/login");
  return <SuperAdminConsole email={session.email} />;
}
