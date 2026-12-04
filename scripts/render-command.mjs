import { spawn } from "node:child_process";
const action = process.argv[2] || "build";
if (!["build", "dev", "start"].includes(action))
  throw new Error("Invalid command");
const child = spawn(
  process.execPath,
  ["node_modules/vinext/dist/cli.js", action, ...process.argv.slice(3)],
  { stdio: "inherit", env: { ...process.env, RENDER: "true" } },
);
child.on("exit", (code) => process.exit(code ?? 1));
