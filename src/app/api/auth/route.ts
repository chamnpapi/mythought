import { z } from "zod";
import { login, logout, checkOrigin } from "@/lib/auth";
import { apiError, readJson } from "@/lib/http";
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const data = z
      .object({
        action: z.enum(["login", "logout"]),
        password: z.string().max(1024).default(""),
      })
      .parse(await readJson(request, 4096));
    if (data.action === "login") await login(data.password);
    else await logout();
    return Response.json(
      { ok: true },
      {
        headers: {
          "Clear-Site-Data":
            data.action === "logout" ? '"cache", "storage"' : '"cache"',
        },
      },
    );
  } catch (e) {
    return apiError(e);
  }
}
