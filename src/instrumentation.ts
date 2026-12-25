// Starts the background Cloud Sync when this web app is linked to the cloud
// (Settings > Cloud Sync). Does nothing for a web app that was never linked.
// On a school's copy (CAMPUSLY_LICENSE=client) also checks its licence every few hours.
export async function register() {
  // The online app for every school (MULTI_SCHOOL=1) has no Cloud Sync of its own: it works in Campusly's databases
  if (process.env.NEXT_RUNTIME === "nodejs" && !process.env.DESKTOP_APP && process.env.MULTI_SCHOOL?.trim() !== "1") {
    const { startCloudSync } = await import("./lib/cloud-sync/engine");
    startCloudSync().catch((e) => console.error("Cloud Sync could not start", e));
    if (process.env.CAMPUSLY_LICENSE?.trim().toLowerCase() === "client") {
      const { startLicenseChecks } = await import("./lib/license/client");
      startLicenseChecks().catch((e) => console.error("Licence check could not start", e));
    }
  }
}
