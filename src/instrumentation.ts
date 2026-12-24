// Starts the background Cloud Sync when this web app is linked to the cloud
// (Settings > Cloud Sync). Does nothing for a web app that was never linked.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && !process.env.DESKTOP_APP) {
    const { startCloudSync } = await import("./lib/cloud-sync/engine");
    startCloudSync().catch((e) => console.error("Cloud Sync could not start", e));
  }
}
