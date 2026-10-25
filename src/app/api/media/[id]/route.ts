import { z } from "zod";
import { assertOwner } from "@/lib/auth";
import { apiError } from "@/lib/http";
import { asset, readBytes } from "@/lib/media";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const owner = await assertOwner();
    const { id } = await params;
    const a = await asset(owner, z.uuid().parse(id));
    const thumb =
      new URL(request.url).searchParams.has("thumb") && a.thumbnail_path;
    const bytes = await readBytes(thumb || a.storage_path);
    const headers: Record<string, string> = {
      "Content-Type": thumb ? "image/webp" : a.mime_type,
      "Cache-Control": "private, no-store",
      "Accept-Ranges": "bytes",
      "Content-Disposition": new URL(request.url).searchParams.has("download")
        ? "attachment"
        : "inline",
    };
    const range = request.headers.get("range");
    if (range) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(range);
      if (!match)
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${bytes.length}` },
        });
      const start = Number(match[1]),
        end = Math.min(
          match[2] ? Number(match[2]) : bytes.length - 1,
          bytes.length - 1,
        );
      if (start > end || start >= bytes.length)
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${bytes.length}` },
        });
      headers["Content-Range"] = `bytes ${start}-${end}/${bytes.length}`;
      headers["Content-Length"] = String(end - start + 1);
      return new Response(new Uint8Array(bytes.subarray(start, end + 1)), {
        status: 206,
        headers,
      });
    }
    headers["Content-Length"] = String(bytes.length);
    return new Response(new Uint8Array(bytes), { headers });
  } catch (e) {
    return apiError(e);
  }
}
