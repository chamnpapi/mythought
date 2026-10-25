import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import sharp from "sharp";
import { fileTypeFromBuffer } from "file-type";
import { createClient } from "@supabase/supabase-js";
import { asOwner, type Query } from "./db";
import { config } from "./config";
import { HttpError } from "./auth";
export type Asset = {
  id: string;
  storage_path: string;
  thumbnail_path: string | null;
  mime_type: string;
  bytes: number;
  width: number;
  height: number;
  duration_ms: number | null;
};
function storage() {
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  ).storage.from(config().bucket);
}
export async function storeBytes(key: string, bytes: Buffer, mime: string) {
  if (config().local) {
    const dest = path.join(config().dir, "media", key);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, bytes);
  } else {
    const { error } = await storage().upload(key, bytes, {
      contentType: mime,
      upsert: false,
    });
    if (error) throw new HttpError(503, "Media storage unavailable.");
  }
}
export async function readBytes(key: string) {
  if (config().local) return readFile(path.join(config().dir, "media", key));
  const { data, error } = await storage().download(key);
  if (error || !data) throw new HttpError(404, "Media unavailable.");
  return Buffer.from(await data.arrayBuffer());
}
export async function removeBytes(key: string) {
  if (config().local)
    await unlink(path.join(config().dir, "media", key)).catch(() => {});
  else {
    const { error } = await storage().remove([key]);
    if (error) throw new HttpError(503, "Media cleanup unavailable.");
  }
}
export async function upload(owner: string, buffer: Buffer, poster?: Buffer) {
  const type = await fileTypeFromBuffer(buffer);
  if (
    !type ||
    !["image/jpeg", "image/png", "image/webp", "video/mp4"].includes(type.mime)
  )
    throw new HttpError(400, "Choose a JPEG, PNG, WebP, or H.264 MP4 file.");
  const video = type.mime === "video/mp4";
  if (buffer.length > (video ? 100 : 10) * 1024 * 1024)
    throw new HttpError(413, "File exceeds the upload limit.");
  let width = 0,
    height = 0,
    duration: number | null = null,
    thumbnail: Buffer | null = null;
  if (!video) {
    try {
      const image = sharp(buffer, { limitInputPixels: 40000000 }).rotate();
      const meta = await image.metadata();
      width = meta.width || 0;
      height = meta.height || 0;
      // Re-encode the private full-size image too, removing GPS/EXIF by default.
      buffer = await image
        .toFormat(type.ext === "jpg" ? "jpeg" : (type.ext as "png" | "webp"))
        .toBuffer();
      thumbnail = await sharp(buffer)
        .resize({
          width: 640,
          height: 640,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 80 })
        .toBuffer();
    } catch {
      throw new HttpError(400, "Image is invalid or too large to decode.");
    }
  } else {
    const temp = path.join(tmpdir(), `thought-${randomUUID()}.mp4`);
    await writeFile(temp, buffer);
    try {
      const ffprobe = (await import("@ffprobe-installer/ffprobe")).default;
      const { stdout } = await promisify(execFile)(
        ffprobe.path,
        ["-v", "error", "-show_streams", "-show_format", "-of", "json", temp],
        { timeout: 20000, maxBuffer: 1024 * 1024, windowsHide: true },
      );
      const data = JSON.parse(stdout);
      const stream = data.streams.find(
        (s: { codec_type: string }) => s.codec_type === "video",
      );
      duration = Math.round(Number(data.format.duration) * 1000);
      if (
        !stream ||
        stream.codec_name !== "h264" ||
        !Number.isFinite(duration) ||
        duration <= 0 ||
        duration > 60000
      )
        throw new Error("Invalid video");
      width = stream.width;
      height = stream.height;
    } catch {
      throw new HttpError(
        400,
        "Video must be H.264 MP4 and no longer than 60 seconds.",
      );
    } finally {
      await unlink(temp).catch(() => {});
    }
  }
  if (video && poster) {
    try {
      if (
        poster.length > 1024 * 1024 ||
        (await fileTypeFromBuffer(poster))?.mime !== "image/webp"
      )
        throw new Error();
      thumbnail = await sharp(poster, { limitInputPixels: 4000000 })
        .resize({ width: 640, height: 640, fit: "inside" })
        .webp({ quality: 80 })
        .toBuffer();
    } catch {
      throw new HttpError(400, "Invalid video preview.");
    }
  }
  const id = randomUUID(),
    key = `${owner}/${id}.${type.ext}`,
    thumb = thumbnail ? `${owner}/${id}.thumb.webp` : null;
  await asOwner(owner, async (q) => {
    // Serialize quota checks, including simultaneous upload requests.
    await q("SELECT id FROM profiles WHERE id=$1 FOR UPDATE", [owner]);
    const [usage] = await q<{ bytes: string }>(
      "SELECT COALESCE(sum(bytes),0)::text AS bytes FROM media_assets",
    );
    if (Number(usage.bytes) + buffer.length > config().quota)
      throw new HttpError(413, "Your media quota is full.");
    await storeBytes(key, buffer, type.mime);
    try {
      if (thumb && thumbnail) await storeBytes(thumb, thumbnail, "image/webp");
      await q(
        "INSERT INTO media_assets(id,owner_id,storage_path,thumbnail_path,mime_type,bytes,width,height,duration_ms) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)",
        [
          id,
          owner,
          key,
          thumb,
          type.mime,
          buffer.length,
          width,
          height,
          duration,
        ],
      );
    } catch (error) {
      await removeBytes(key);
      if (thumb) await removeBytes(thumb);
      throw error;
    }
  });
  return {
    id,
    mime_type: type.mime,
    bytes: buffer.length,
    width,
    height,
    duration_ms: duration,
    has_thumbnail: !!thumb,
  };
}
export async function asset(owner: string, id: string) {
  return asOwner(owner, async (q) => {
    const [a] = await q<Asset>(
      "SELECT * FROM media_assets WHERE id=$1 AND upload_state='ready'",
      [id],
    );
    if (!a) throw new HttpError(404, "Media not found.");
    return a;
  });
}
export async function cleanup(owner: string) {
  return asOwner(owner, async (q: Query) => {
    await q("SELECT id FROM profiles WHERE id=$1 FOR UPDATE", [owner]);
    const assets = await q<Asset>(
      `SELECT * FROM media_assets m WHERE created_at<now()-interval '24 hours' AND NOT EXISTS(SELECT 1 FROM post_media pm WHERE pm.media_id=m.id) AND NOT EXISTS(SELECT 1 FROM profiles p WHERE p.avatar_media_id=m.id OR p.cover_media_id=m.id) FOR UPDATE`,
    );
    for (const a of assets) {
      await removeBytes(a.storage_path);
      if (a.thumbnail_path) await removeBytes(a.thumbnail_path);
      await q("DELETE FROM media_assets WHERE id=$1", [a.id]);
    }
    return assets.length;
  });
}
