import path from "node:path";
export function config() {
  const local = process.env.APP_MODE !== "supabase";
  if (
    local &&
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_LOCAL_PRODUCTION !== "true"
  )
    throw new Error(
      "Local adapter is disabled in production. Set up Supabase or explicitly opt in for loopback testing.",
    );
  const owner = process.env.OWNER_ID;
  if (!owner || !/^[0-9a-f-]{36}$/i.test(owner))
    throw new Error("Run owner:setup or configure OWNER_ID.");
  return {
    local,
    owner,
    dir: path.resolve(
      /* turbopackIgnore: true */ process.env.DATA_DIR || ".data",
    ),
    origin: process.env.APP_ORIGIN || "http://localhost:3000",
    maxMedia: Number(process.env.MAX_MEDIA_PER_POST || 20),
    quota: Number(process.env.MEDIA_QUOTA_MB || 2048) * 1024 * 1024,
    bucket: process.env.MEDIA_BUCKET || "thought-media",
  };
}
