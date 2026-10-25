import { randomBytes, scryptSync } from "node:crypto";
import { access, mkdir, writeFile, readFile } from "node:fs/promises";
try {
  await access(".env.local");
  console.log("Existing .env.local preserved.");
} catch {
  const password = randomBytes(18).toString("base64url"),
    salt = randomBytes(16).toString("hex");
  const template = await readFile(".env.example", "utf8");
  await mkdir(".data", { recursive: true });
  await writeFile(
    ".env.local",
    template.replace(
      /^OWNER_PASSWORD_HASH=.*$/m,
      `OWNER_PASSWORD_HASH=${salt}:${scryptSync(password, salt, 64).toString("hex")}`,
    ),
  );
  await writeFile(".data/owner-password.txt", password + "\n", { mode: 0o600 });
  console.log(
    "Generated a unique local owner password in ignored .data/owner-password.txt. Use owner:setup to replace it.",
  );
}
