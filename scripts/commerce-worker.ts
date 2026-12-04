import { runMaintenance } from "../lib/commerce/maintenance";
import { database } from "../lib/commerce/db";
let stopped = false;
process.on("SIGTERM", () => {
  stopped = true;
});
process.on("SIGINT", () => {
  stopped = true;
});
do {
  try {
    const result = await runMaintenance();
    if (result) console.log("commerce_maintenance", JSON.stringify(result));
  } catch {
    console.error("commerce_maintenance_failed");
  }
  if (process.argv.includes("--once")) break;
  await new Promise((resolve) => setTimeout(resolve, 60000));
} while (!stopped);
if (process.env.SITE_DATABASE_URL) await database().end();
