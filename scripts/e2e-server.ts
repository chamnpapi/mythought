import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { scryptSync } from "node:crypto";
process.env.NEXT_DIST_DIR = ".next-e2e";
process.env.APP_MODE = "local";
process.env.APP_ORIGIN = "http://localhost:3100";
process.env.OWNER_ID = "00000000-0000-4000-8000-000000000001";
process.env.DATA_DIR = await mkdtemp(path.join(tmpdir(), "thought-e2e-"));
process.env.OWNER_PASSWORD_HASH =
  "e2e-salt:" +
  scryptSync("e2e-private-password", "e2e-salt", 64).toString("hex");
process.env.NEXT_TELEMETRY_DISABLED = "1";
// Run migration in a separate process to release the embedded database before Next starts.
await new Promise<void>((resolve, reject) => {
  const proc = spawn(
    process.execPath,
    ["--import", "tsx", "scripts/migrate.ts"],
    { stdio: "inherit", env: process.env, windowsHide: true },
  );
  proc.on("exit", (code) =>
    code === 0 ? resolve() : reject(new Error("Migration failed")),
  );
});
const next = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "dev",
    "--port",
    "3100",
    "--hostname",
    "127.0.0.1",
  ],
  { stdio: "inherit", env: process.env, windowsHide: true },
);
next.on("exit", (code) => process.exit(code || 0));
process.on("SIGTERM", () => next.kill());
