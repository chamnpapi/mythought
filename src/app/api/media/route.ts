import { assertOwner, checkOrigin, HttpError } from "@/lib/auth";
import { apiError, readForm } from "@/lib/http";
import { upload } from "@/lib/media";
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const owner = await assertOwner();
    if (Number(request.headers.get("content-length") || 0) > 101 * 1024 * 1024)
      throw new HttpError(413, "File too large.");
    const data = await readForm(request, 101 * 1024 * 1024);
    const file = data.get("file");
    const poster = data.get("poster");
    if (!(file instanceof File) || file.size > 100 * 1024 * 1024)
      throw new HttpError(400, "Choose a supported file.");
    return Response.json(
      await upload(
        owner,
        Buffer.from(await file.arrayBuffer()),
        poster instanceof File
          ? Buffer.from(await poster.arrayBuffer())
          : undefined,
      ),
    );
  } catch (e) {
    return apiError(e);
  }
}
