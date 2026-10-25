import { assertOwner, checkOrigin, HttpError } from "@/lib/auth";
import { apiError, readForm } from "@/lib/http";
import { exportArchive, restoreArchive } from "@/lib/archive";
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const owner = await assertOwner();
    if (Number(request.headers.get("content-length") || 0) > 190 * 1024 * 1024)
      throw new HttpError(413, "Archive too large.");
    const form = await readForm(request, 190 * 1024 * 1024);
    const password = String(form.get("password") || "");
    if (password.length < 12)
      throw new HttpError(400, "Use a passphrase of at least 12 characters.");
    if (form.get("action") === "restore") {
      if (form.get("confirm") !== "RESTORE")
        throw new HttpError(400, "Type RESTORE to confirm.");
      const file = form.get("file");
      if (!(file instanceof File) || file.size > 180 * 1024 * 1024)
        throw new HttpError(400, "Choose an archive smaller than 180 MB.");
      return Response.json(
        await restoreArchive(
          owner,
          Buffer.from(await file.arrayBuffer()),
          password,
        ),
      );
    }
    const bytes = await exportArchive(owner, password);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": 'attachment; filename="my-thought.thought"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    return apiError(e);
  }
}
