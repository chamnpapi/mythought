import { randomBytes, scryptSync } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
const rl = createInterface({ input: process.stdin, output: process.stdout });
console.log(
  "Local owner setup. Password input is visible in this terminal. Use a unique local password.",
);
const password = await rl.question("Password (at least 12 characters): ");
rl.close();
if (password.length < 12) throw new Error("Use at least 12 characters.");
const salt = randomBytes(16).toString("hex");
let env = await readFile(".env.local", "utf8").catch(() =>
  readFile(".env.example", "utf8"),
);
env = env.replace(
  /^OWNER_PASSWORD_HASH=.*$/m,
  `OWNER_PASSWORD_HASH=${salt}:${scryptSync(password, salt, 64).toString("hex")}`,
);
await writeFile(".env.local", env);
console.log("Owner configured in ignored .env.local. Run npm run db:migrate.");
