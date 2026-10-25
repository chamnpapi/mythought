import { z } from "zod";
import { assertOwner, checkOrigin, HttpError } from "@/lib/auth";
import { apiError, readJson } from "@/lib/http";
import * as posts from "@/lib/posts";
import { asOwner } from "@/lib/db";
import { config } from "@/lib/config";
import { cleanup } from "@/lib/media";
export async function GET(request: Request) {
  try {
    const owner = await assertOwner();
    const p = new URL(request.url).searchParams;
    const kind = p.get("kind") || "feed";
    if (kind === "profile") return Response.json(await posts.profile(owner));
    if (kind === "post")
      return Response.json(
        await posts.getPost(owner, z.uuid().parse(p.get("id"))),
      );
    if (kind === "tags") return Response.json(await posts.tags(owner));
    if (kind === "replies")
      return Response.json(
        await posts.replies(
          owner,
          p.get("id") ? z.uuid().parse(p.get("id")) : undefined,
        ),
      );
    if (kind === "usage") {
      const [usage] = await asOwner(owner, (q) =>
        q("SELECT COALESCE(sum(bytes),0)::text AS bytes FROM media_assets"),
      );
      return Response.json({
        ...usage,
        quota: config().quota,
        maxMedia: config().maxMedia,
      });
    }
    return Response.json(
      await posts.listPosts(owner, {
        kind,
        q: p.get("q") || "",
        tag: p.get("tag") || "",
        cursor: p.get("cursor") || "",
        root: p.get("root") ? z.uuid().parse(p.get("root")) : undefined,
        selected: p.get("post") ? z.uuid().parse(p.get("post")) : undefined,
        tab: p.get("tab") || "",
      }),
    );
  } catch (e) {
    return apiError(e);
  }
}
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const owner = await assertOwner();
    const data = await readJson(request);
    switch (data.action) {
      case "save":
        return Response.json(await posts.savePost(owner, data.post));
      case "delete":
        await posts.deletePost(
          owner,
          z.uuid().parse(data.id),
          z.number().int().parse(data.revision),
        );
        break;
      case "visibility":
        await posts.visibility(
          owner,
          z.uuid().parse(data.id),
          z.boolean().parse(data.visible),
          z.number().int().parse(data.revision),
        );
        break;
      case "like":
      case "bookmark":
        await posts.interaction(
          owner,
          z.uuid().parse(data.id),
          data.action,
          z.boolean().parse(data.enabled),
        );
        break;
      case "tags":
        await posts.setTags(
          owner,
          z.uuid().parse(data.id),
          z.array(z.string().max(40)).max(20).parse(data.tags),
        );
        break;
      case "reply":
        await posts.saveReply(
          owner,
          z.uuid().parse(data.id),
          z.uuid().parse(data.postId),
          z.string().trim().min(1).max(100000).parse(data.body),
        );
        break;
      case "deleteReply":
        await posts.deleteReply(owner, z.uuid().parse(data.id));
        break;
      case "profile":
        await posts.updateProfile(owner, data.profile);
        break;
      case "cleanup":
        return Response.json({ removed: await cleanup(owner) });
      default:
        throw new HttpError(400, "Unknown action.");
    }
    return Response.json({ ok: true });
  } catch (e) {
    return apiError(e);
  }
}
