import { spawn } from "node:child_process";
const env = { ...process.env, RENDER: "true" };
const web = spawn(
  process.execPath,
  [
    "node_modules/vinext/dist/cli.js",
    "start",
    "--port",
    process.env.PORT || "3000",
    "--hostname",
    "0.0.0.0",
  ],
  { env, stdio: "inherit" },
);
const worker =
  process.env.SITE_MAINTENANCE_ENABLED === "true"
    ? spawn(
        process.execPath,
        ["--import", "tsx", "scripts/commerce-worker.ts"],
        { env, stdio: "inherit" },
      )
    : null;
let shutting = false;
function stop(code) {
  if (shutting) return;
  shutting = true;
  web.kill("SIGTERM");
  worker?.kill("SIGTERM");
  setTimeout(() => process.exit(code), 1000);
}
process.on("SIGTERM", () => stop(0));
process.on("SIGINT", () => stop(0));
web.on("exit", (code) => stop(code ?? 1));
worker?.on("exit", (code) => {
  if (!shutting) {
    console.error("commerce_worker_stopped");
    stop(code || 1);
  }
});
