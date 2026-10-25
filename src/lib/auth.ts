import {
  randomBytes,
  createHash,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { config } from "./config";
import { database } from "./db";
export const cookieName = "thought_session";
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export function passwordHash(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}
export function verifyPassword(password: string, stored: string) {
  try {
    const [salt, hash] = stored.split(":");
    const expected = Buffer.from(hash, "hex");
    const actual = scryptSync(password, salt, 64);
    return (
      expected.length === actual.length && timingSafeEqual(actual, expected)
    );
  } catch {
    return false;
  }
}
export async function assertOwner() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) throw new HttpError(401, "Please sign in.");
  const rows = await (
    await database()
  ).query<{ owner_id: string }>(
    "SELECT owner_id FROM private.sessions WHERE token_hash=$1 AND expires_at>now()",
    [digest(token)],
  );
  if (rows[0]?.owner_id !== config().owner)
    throw new HttpError(401, "Please sign in.");
  return rows[0].owner_id;
}
export function checkOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (origin !== new URL(config().origin).origin)
    throw new HttpError(403, "Request not allowed.");
}
export async function login(password: string) {
  const db = await database();
  const allowed = await db.transaction(async (q) => {
    const [attempt] = await q<{ attempts: number }>(
      `INSERT INTO private.login_attempts(key,attempts,reset_at) VALUES('owner',1,now()+interval '15 minutes') ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN private.login_attempts.reset_at<now() THEN 1 ELSE private.login_attempts.attempts+1 END,reset_at=CASE WHEN private.login_attempts.reset_at<now() THEN now()+interval '15 minutes' ELSE private.login_attempts.reset_at END RETURNING attempts`,
    );
    return attempt.attempts <= 10;
  });
  if (!allowed)
    throw new HttpError(429, "Too many attempts. Try again in 15 minutes.");
  let valid = false;
  if (config().local)
    valid = verifyPassword(password, process.env.OWNER_PASSWORD_HASH || "");
  else {
    // Resolve the single owner's identity on the server; the login UI only needs a password.
    const admin = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const owner = await admin.auth.admin.getUserById(config().owner);
    if (owner.error || !owner.data.user?.email)
      throw new HttpError(401, "Sign-in failed. Check your credentials.");
    const client = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_ANON_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { data, error } = await client.auth.signInWithPassword({
      email: owner.data.user.email,
      password,
    });
    valid = !error && data.user?.id === config().owner;
    if (data.session) await client.auth.signOut();
  }
  if (!valid)
    throw new HttpError(401, "Sign-in failed. Check your credentials.");
  const token = randomBytes(32).toString("hex");
  await db.query(
    "INSERT INTO private.sessions(token_hash,owner_id,expires_at) VALUES($1,$2,now()+interval '12 hours')",
    [digest(token), config().owner],
  );
  await db.query("DELETE FROM private.login_attempts WHERE key='owner'");
  (await cookies()).set(cookieName, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: new URL(config().origin).protocol === "https:",
    path: "/",
    maxAge: 43200,
  });
}
export async function logout() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token)
    await (
      await database()
    ).query("DELETE FROM private.sessions WHERE token_hash=$1", [
      digest(token),
    ]);
  jar.delete(cookieName);
}
