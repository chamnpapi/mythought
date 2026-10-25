import {
  randomBytes,
  scryptSync,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { z } from "zod";
import { fileTypeFromBuffer } from "file-type";
import { asOwner } from "./db";
import { HttpError } from "./auth";
import { readBytes, storeBytes, removeBytes } from "./media";
import { contentSchema } from "./schema";
const tables = [
  "profiles",
  "posts",
  "media_assets",
  "post_media",
  "replies",
  "likes",
  "bookmarks",
  "bookmark_tags",
  "bookmark_tag_links",
  "post_links",
] as const;
const columns: Record<(typeof tables)[number], string[]> = {
  profiles: [
    "id",
    "username",
    "display_name",
    "bio",
    "theme_preference",
    "avatar_media_id",
    "cover_media_id",
    "created_at",
    "updated_at",
  ],
  posts: [
    "id",
    "owner_id",
    "parent_post_id",
    "root_post_id",
    "status",
    "show_in_feed",
    "content_json",
    "search_text",
    "revision",
    "published_at",
    "created_at",
    "updated_at",
    "deleted_at",
  ],
  media_assets: [
    "id",
    "owner_id",
    "storage_path",
    "thumbnail_path",
    "mime_type",
    "bytes",
    "width",
    "height",
    "duration_ms",
    "upload_state",
    "created_at",
  ],
  post_media: ["post_id", "media_id", "sort_order"],
  replies: [
    "id",
    "owner_id",
    "post_id",
    "body",
    "created_at",
    "updated_at",
    "deleted_at",
  ],
  likes: ["owner_id", "post_id", "created_at"],
  bookmarks: ["id", "owner_id", "post_id", "created_at"],
  bookmark_tags: ["id", "owner_id", "slug", "created_at"],
  bookmark_tag_links: ["bookmark_id", "tag_id"],
  post_links: ["source_post_id", "target_post_id", "link_type"],
};
const archiveSchema = z.object({
  version: z.literal(1),
  owner: z.uuid(),
  created: z.string(),
  tables: z.record(
    z.string(),
    z.array(z.record(z.string(), z.unknown())).max(100000),
  ),
  files: z.record(z.string(), z.string()),
});
type Archive = z.infer<typeof archiveSchema>;
export function encryptArchive(data: unknown, password: string) {
  if (password.length < 12)
    throw new HttpError(
      400,
      "Use a backup passphrase of at least 12 characters.",
    );
  const salt = randomBytes(16),
    iv = randomBytes(12),
    key = scryptSync(password, salt, 32);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const bytes = Buffer.concat([
    cipher.update(JSON.stringify(data), "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([
    Buffer.from("THOUGHT1"),
    salt,
    iv,
    cipher.getAuthTag(),
    bytes,
  ]);
}
export function decryptArchive(bytes: Buffer, password: string): Archive {
  try {
    if (bytes.subarray(0, 8).toString() !== "THOUGHT1") throw 0;
    const key = scryptSync(password, bytes.subarray(8, 24), 32);
    const decipher = createDecipheriv(
      "aes-256-gcm",
      key,
      bytes.subarray(24, 36),
    );
    decipher.setAuthTag(bytes.subarray(36, 52));
    return archiveSchema.parse(
      JSON.parse(
        Buffer.concat([
          decipher.update(bytes.subarray(52)),
          decipher.final(),
        ]).toString("utf8"),
      ),
    );
  } catch {
    throw new HttpError(400, "Invalid archive or passphrase.");
  }
}
export async function exportArchive(owner: string, password: string) {
  const data = await asOwner(owner, async (q) => {
    const result: Archive = {
      version: 1,
      owner,
      created: new Date().toISOString(),
      tables: {},
      files: {},
    };
    for (const table of tables)
      result.tables[table] = await q(`SELECT * FROM ${table}`);
    let total = 0;
    for (const asset of result.tables.media_assets) {
      for (const path of [asset.storage_path, asset.thumbnail_path])
        if (typeof path === "string") {
          const bytes = await readBytes(path);
          total += bytes.length;
          if (total > 128 * 1024 * 1024)
            throw new HttpError(
              413,
              "Use the filesystem/database backup procedure for archives above 128 MB.",
            );
          result.files[path] = bytes.toString("base64");
        }
    }
    return result;
  });
  return encryptArchive(data, password);
}
export async function restoreArchive(
  owner: string,
  bytes: Buffer,
  password: string,
) {
  const data = decryptArchive(bytes, password);
  if (data.owner !== owner)
    throw new HttpError(400, "Archive belongs to a different owner.");
  const paths = new Map<string, string>();
  for (const table of tables)
    if (!data.tables[table])
      throw new HttpError(400, "Archive is missing a table.");
  for (const asset of data.tables.media_assets) {
    for (const key of ["storage_path", "thumbnail_path"]) {
      const value = asset[key];
      if (value === null) continue;
      if (
        typeof value !== "string" ||
        !new RegExp(
          `^${owner}/[a-f0-9-]+\\.(?:jpg|jpeg|png|webp|mp4|thumb\\.webp)$`,
        ).test(value) ||
        !data.files[value]
      )
        throw new HttpError(400, "Invalid media manifest.");
      paths.set(
        value,
        key === "thumbnail_path" ? "image/webp" : String(asset.mime_type),
      );
    }
  }
  for (const key of Object.keys(data.files))
    if (!paths.has(key)) throw new HttpError(400, "Unexpected archive file.");
  for (const [key, mime] of paths) {
    if (!["image/jpeg", "image/png", "image/webp", "video/mp4"].includes(mime))
      throw new HttpError(400, "Unsupported archive media.");
    const bytes = Buffer.from(data.files[key], "base64");
    const detected = await fileTypeFromBuffer(bytes);
    if (
      detected?.mime !== mime ||
      bytes.length > (mime === "video/mp4" ? 100 : 10) * 1024 * 1024
    )
      throw new HttpError(400, "Invalid archive media.");
  }
  for (const post of data.tables.posts) contentSchema.parse(post.content_json);
  const uploaded: string[] = [];
  try {
    return await asOwner(owner, async (q) => {
      await q("SELECT id FROM profiles WHERE id=$1 FOR UPDATE", [owner]);
      if (
        (await q("SELECT 1 FROM posts LIMIT 1")).length ||
        (await q("SELECT 1 FROM media_assets LIMIT 1")).length
      )
        throw new HttpError(
          409,
          "Restore requires an empty instance. Export your current data and restore into a separate environment.",
        );
      for (const [key, mime] of paths) {
        await storeBytes(key, Buffer.from(data.files[key], "base64"), mime);
        uploaded.push(key);
      }
      // Insert parent-first, rejecting cycles and missing parents before writes can commit.
      const pending = [...data.tables.posts],
        sorted: typeof pending = [],
        seen = new Set<unknown>();
      while (pending.length) {
        const index = pending.findIndex(
          (p) => p.parent_post_id === null || seen.has(p.parent_post_id),
        );
        if (index < 0) throw new HttpError(400, "Invalid branch graph.");
        const [post] = pending.splice(index, 1);
        seen.add(post.id);
        sorted.push(post);
      }
      data.tables.posts = sorted;
      for (const table of tables) {
        if (table === "profiles") await q("DELETE FROM profiles");
        for (const row of data.tables[table]) {
          if ("owner_id" in row && row.owner_id !== owner)
            throw new HttpError(400, "Invalid owner in archive.");
          if (table === "profiles" && row.id !== owner)
            throw new HttpError(400, "Invalid profile.");
          const cols = columns[table];
          const values = cols.map((c) =>
            c === "content_json" ? JSON.stringify(row[c]) : (row[c] ?? null),
          );
          await q(
            `INSERT INTO ${table}(${cols.join(",")}) VALUES(${cols.map((_, i) => "$" + (i + 1)).join(",")})`,
            values,
          );
        }
      }
      return { posts: sorted.length, media: data.tables.media_assets.length };
    });
  } catch (error) {
    for (const key of uploaded) await removeBytes(key);
    throw error;
  }
}
