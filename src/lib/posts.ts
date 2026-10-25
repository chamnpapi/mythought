import { randomUUID } from "node:crypto";
import { asOwner, type Query } from "./db";
import { HttpError } from "./auth";
import { config } from "./config";
import {
  postInput,
  contentSchema,
  searchable,
  normalizeTags,
  profileSchema,
  type Post,
  type PostInput,
  type Profile,
} from "./schema";
const projection = `p.*,
 EXISTS(SELECT 1 FROM likes l WHERE l.post_id=p.id) AS liked,
 EXISTS(SELECT 1 FROM bookmarks b WHERE b.post_id=p.id) AS bookmarked,
 COALESCE((SELECT jsonb_agg(t.slug ORDER BY t.slug) FROM bookmarks b JOIN bookmark_tag_links bl ON bl.bookmark_id=b.id JOIN bookmark_tags t ON t.id=bl.tag_id WHERE b.post_id=p.id),'[]') AS tags,
 COALESCE((SELECT jsonb_agg(jsonb_build_object('id',m.id,'mime_type',m.mime_type,'bytes',m.bytes,'width',m.width,'height',m.height,'duration_ms',m.duration_ms,'has_thumbnail',m.thumbnail_path IS NOT NULL) ORDER BY pm.sort_order) FROM post_media pm JOIN media_assets m ON m.id=pm.media_id WHERE pm.post_id=p.id),'[]') AS media,
 (SELECT count(*)::int FROM replies r WHERE r.post_id=p.id AND r.deleted_at IS NULL) AS reply_count,
 (SELECT count(*)::int FROM posts c WHERE c.parent_post_id=p.id AND c.status<>'draft') AS branch_count`;
export async function getPost(owner: string, id: string) {
  return asOwner(owner, async (q) => {
    const rows = await q<Post>(
      `SELECT ${projection} FROM posts p WHERE p.id=$1`,
      [id],
    );
    if (!rows[0]) throw new HttpError(404, "Thought not found.");
    return rows[0];
  });
}
export async function listPosts(
  owner: string,
  opts: {
    kind?: string;
    q?: string;
    tag?: string;
    cursor?: string;
    root?: string;
    selected?: string;
    tab?: string;
  },
) {
  return asOwner(owner, async (q) => {
    const args: unknown[] = [];
    const param = (v: unknown) => {
      args.push(v);
      return "$" + args.length;
    };
    let where = "p.status='published'";
    let order = "p.published_at DESC,p.id DESC";
    if (opts.kind === "drafts") {
      where = "p.status='draft'";
      order = "p.updated_at DESC,p.id DESC";
    } else if (opts.kind === "search") {
      where += ` AND strpos(lower(p.search_text),lower(${param((opts.q || "").slice(0, 500))}))>0`;
    } else if (opts.kind === "branches") {
      where = "p.status<>'draft'";
      if (opts.root) {
        where += ` AND p.root_post_id=${param(opts.root)}`;
        order = "p.created_at ASC,p.id ASC";
      } else
        where +=
          " AND p.parent_post_id IS NULL AND EXISTS(SELECT 1 FROM posts ch WHERE ch.parent_post_id=p.id AND ch.status<>'draft')";
    } else if (opts.kind === "bookmarks") {
      where += " AND EXISTS(SELECT 1 FROM bookmarks b WHERE b.post_id=p.id)";
      order =
        "(SELECT b.created_at FROM bookmarks b WHERE b.post_id=p.id) DESC,p.id DESC";
      if (opts.tag)
        where += ` AND EXISTS(SELECT 1 FROM bookmarks b JOIN bookmark_tag_links bl ON bl.bookmark_id=b.id JOIN bookmark_tags t ON t.id=bl.tag_id WHERE b.post_id=p.id AND t.slug=${param(opts.tag)})`;
    } else if (opts.tab === "likes")
      where += " AND EXISTS(SELECT 1 FROM likes l WHERE l.post_id=p.id)";
    else {
      where += " AND p.show_in_feed=true";
      if (opts.tab === "media")
        where += " AND EXISTS(SELECT 1 FROM post_media m WHERE m.post_id=p.id)";
    }
    // Stable keyset pagination for chronological feed/search. Other lists use a bounded offset.
    const chronological = !["drafts", "branches", "bookmarks"].includes(
      opts.kind || "",
    );
    if (opts.cursor && chronological) {
      try {
        const [date, id] = JSON.parse(
          Buffer.from(opts.cursor, "base64url").toString(),
        );
        if (typeof date !== "string" || typeof id !== "string") throw 0;
        where += ` AND (p.published_at,p.id)<(${param(date)}::timestamptz,${param(id)}::uuid)`;
      } catch {
        throw new HttpError(400, "Invalid cursor.");
      }
    }
    const offset = chronological
      ? 0
      : Math.max(0, Math.min(100000, Number(opts.cursor) || 0));
    const limit = opts.root ? 201 : 21;
    const rows = await q<Post>(
      `SELECT ${projection} FROM posts p WHERE ${where} ORDER BY ${order} LIMIT ${limit} OFFSET ${offset}`,
      args,
    );
    const hasMore = rows.length === limit;
    const items = rows.slice(0, limit - 1);
    const last = items.at(-1);
    const batchLength = items.length;
    if (opts.root && opts.selected) {
      const ancestors = await q<Post>(
        `WITH RECURSIVE ancestors AS (SELECT id,parent_post_id FROM posts WHERE id=$1 AND root_post_id=$2 AND status<>'draft' UNION ALL SELECT p.id,p.parent_post_id FROM posts p JOIN ancestors a ON a.parent_post_id=p.id) SELECT ${projection} FROM posts p WHERE p.id IN(SELECT id FROM ancestors)`,
        [opts.selected, opts.root],
      );
      for (const post of ancestors)
        if (!items.some((p) => p.id === post.id)) items.push(post);
    }
    return {
      items,
      next:
        hasMore && last
          ? chronological
            ? Buffer.from(
                JSON.stringify([last.published_at, last.id]),
              ).toString("base64url")
            : String(offset + batchLength)
          : null,
    };
  });
}
export async function savePost(owner: string, raw: PostInput) {
  const input = postInput.parse(raw);
  if (
    new Set(input.content.blocks.map((b) => b.id)).size !==
    input.content.blocks.length
  )
    throw new HttpError(400, "Block identifiers must be unique.");
  const placedMedia = input.content.blocks.flatMap((b) => b.mediaIds || []);
  if (
    placedMedia.some((id) => !input.mediaIds.includes(id)) ||
    new Set(placedMedia).size !== placedMedia.length
  )
    throw new HttpError(400, "Invalid media block.");
  if (
    input.publish &&
    input.content.blocks.some((b) => b.type === "link" && !b.target)
  )
    throw new HttpError(400, "Choose a thought for every linked block.");
  if (
    input.mediaIds.length > config().maxMedia ||
    new Set(input.mediaIds).size !== input.mediaIds.length
  )
    throw new HttpError(400, "Too many or duplicate media items.");
  if (
    !searchable(input.content).trim() &&
    !input.mediaIds.length &&
    !input.content.blocks.some((b) => b.type === "link" && b.target)
  )
    throw new HttpError(400, "Add a thought or media first.");
  return asOwner(owner, async (q) => {
    const [existing] = await q<Post>(
      "SELECT * FROM posts WHERE id=$1 FOR UPDATE",
      [input.id],
    );
    // A retry of the successful publish returns the same record and cannot publish twice.
    if (
      existing?.status === "published" &&
      input.publish &&
      existing.revision === input.revision + 1 &&
      existing.parent_post_id === input.parentId &&
      existing.show_in_feed === input.showInFeed &&
      JSON.stringify(contentSchema.parse(existing.content_json)) ===
        JSON.stringify(input.content)
    ) {
      const media = await q<{ media_id: string }>(
        "SELECT media_id FROM post_media WHERE post_id=$1 ORDER BY sort_order",
        [input.id],
      );
      if (
        JSON.stringify(media.map((m) => m.media_id)) ===
        JSON.stringify(input.mediaIds)
      )
        return existing;
    }
    if (
      existing &&
      (existing.revision !== input.revision || existing.status === "deleted")
    )
      throw new HttpError(
        409,
        "This thought changed elsewhere. Your version is still available.",
      );
    if (!existing && input.revision !== 0)
      throw new HttpError(409, "Thought version not found.");
    if (existing && existing.parent_post_id !== input.parentId)
      throw new HttpError(400, "Parent cannot be changed.");
    let root = input.id;
    if (input.parentId) {
      const [parent] = await q<Post>(
        "SELECT * FROM posts WHERE id=$1 AND status<>'draft'",
        [input.parentId],
      );
      if (!parent || parent.id === input.id)
        throw new HttpError(400, "Invalid parent thought.");
      root = parent.root_post_id;
    }
    if (input.mediaIds.length) {
      const assets = await q(
        "SELECT id FROM media_assets WHERE id=ANY($1::uuid[]) AND upload_state='ready'",
        [input.mediaIds],
      );
      if (assets.length !== input.mediaIds.length)
        throw new HttpError(400, "An attachment is not ready.");
    }
    const refs = [
      ...new Set(
        input.content.blocks
          .filter((b) => b.type === "link" && b.target)
          .map((b) => b.target!),
      ),
    ];
    for (const id of refs) {
      if (
        !(await q("SELECT id FROM posts WHERE id=$1 AND status<>'draft'", [id]))
          .length
      )
        throw new HttpError(400, "Linked thought not found.");
    }
    const status =
      input.publish || existing?.status === "published" ? "published" : "draft";
    let saved: Post;
    if (existing) {
      [saved] = await q<Post>(
        `UPDATE posts SET content_json=$2,search_text=$3,show_in_feed=$4,status=$5,published_at=CASE WHEN $5='published' THEN COALESCE(published_at,now()) ELSE published_at END,revision=revision+1,updated_at=now() WHERE id=$1 RETURNING *`,
        [
          input.id,
          JSON.stringify(input.content),
          searchable(input.content),
          input.showInFeed,
          status,
        ],
      );
    } else {
      [saved] = await q<Post>(
        `INSERT INTO posts(id,owner_id,parent_post_id,root_post_id,status,show_in_feed,content_json,search_text,published_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,CASE WHEN $5='published' THEN now() ELSE NULL END) RETURNING *`,
        [
          input.id,
          owner,
          input.parentId,
          root,
          status,
          input.showInFeed,
          JSON.stringify(input.content),
          searchable(input.content),
        ],
      );
    }
    await q("DELETE FROM post_media WHERE post_id=$1", [input.id]);
    for (const [index, id] of input.mediaIds.entries())
      await q(
        "INSERT INTO post_media(post_id,media_id,sort_order) VALUES($1,$2,$3)",
        [input.id, id, index],
      );
    await q("DELETE FROM post_links WHERE source_post_id=$1", [input.id]);
    for (const target of refs)
      await q(
        "INSERT INTO post_links(source_post_id,target_post_id) VALUES($1,$2)",
        [input.id, target],
      );
    return saved;
  });
}
async function published(q: Query, id: string) {
  if (
    !(await q("SELECT id FROM posts WHERE id=$1 AND status='published'", [id]))
      .length
  )
    throw new HttpError(404, "Thought not found.");
}
export async function deletePost(owner: string, id: string, revision: number) {
  return asOwner(owner, async (q) => {
    const rows = await q(
      `UPDATE posts SET status='deleted',content_json='{"schema_version":1,"blocks":[]}',search_text='',deleted_at=now(),updated_at=now(),revision=revision+1 WHERE id=$1 AND revision=$2 RETURNING id`,
      [id, revision],
    );
    if (!rows.length)
      throw new HttpError(409, "Thought changed. Refresh before deleting.");
    await q("DELETE FROM post_media WHERE post_id=$1", [id]);
    await q("DELETE FROM post_links WHERE source_post_id=$1", [id]);
  });
}
export async function visibility(
  owner: string,
  id: string,
  visible: boolean,
  revision: number,
) {
  return asOwner(owner, async (q) => {
    const rows = await q(
      "UPDATE posts SET show_in_feed=$2,revision=revision+1,updated_at=now() WHERE id=$1 AND revision=$3 RETURNING id",
      [id, visible, revision],
    );
    if (!rows.length)
      throw new HttpError(409, "Thought changed. Refresh first.");
  });
}
export async function interaction(
  owner: string,
  id: string,
  kind: "like" | "bookmark",
  enabled: boolean,
) {
  return asOwner(owner, async (q) => {
    await published(q, id);
    if (kind === "like") {
      if (enabled)
        await q(
          "INSERT INTO likes(owner_id,post_id) VALUES($1,$2) ON CONFLICT DO NOTHING",
          [owner, id],
        );
      else await q("DELETE FROM likes WHERE post_id=$1", [id]);
    } else {
      if (enabled)
        await q(
          "INSERT INTO bookmarks(id,owner_id,post_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
          [randomUUID(), owner, id],
        );
      else await q("DELETE FROM bookmarks WHERE post_id=$1", [id]);
    }
  });
}
export async function setTags(owner: string, id: string, tags: string[]) {
  return asOwner(owner, async (q) => {
    const [b] = await q<{ id: string }>(
      "SELECT id FROM bookmarks WHERE post_id=$1",
      [id],
    );
    if (!b) throw new HttpError(400, "Bookmark the thought first.");
    await q("DELETE FROM bookmark_tag_links WHERE bookmark_id=$1", [b.id]);
    for (const slug of normalizeTags(tags)) {
      const [t] = await q<{ id: string }>(
        "INSERT INTO bookmark_tags(id,owner_id,slug) VALUES($1,$2,$3) ON CONFLICT(owner_id,slug) DO UPDATE SET slug=EXCLUDED.slug RETURNING id",
        [randomUUID(), owner, slug],
      );
      await q("INSERT INTO bookmark_tag_links VALUES($1,$2)", [b.id, t.id]);
    }
  });
}
export async function tags(owner: string) {
  return asOwner(owner, (q) =>
    q<{ slug: string }>(`SELECT DISTINCT t.slug FROM bookmark_tags t
      JOIN bookmark_tag_links l ON l.tag_id=t.id
      JOIN bookmarks b ON b.id=l.bookmark_id
      JOIN posts p ON p.id=b.post_id
      WHERE p.status='published' ORDER BY t.slug`),
  );
}
export async function replies(owner: string, postId?: string) {
  return asOwner(owner, (q) =>
    q(
      `SELECT * FROM replies WHERE deleted_at IS NULL ${postId ? "AND post_id=$1" : ""} ORDER BY created_at ASC LIMIT 500`,
      postId ? [postId] : [],
    ),
  );
}
export async function saveReply(
  owner: string,
  id: string,
  postId: string,
  body: string,
) {
  return asOwner(owner, async (q) => {
    await published(q, postId);
    await q(
      "INSERT INTO replies(id,owner_id,post_id,body) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO UPDATE SET body=EXCLUDED.body,updated_at=now() WHERE replies.post_id=EXCLUDED.post_id",
      [id, owner, postId, body],
    );
  });
}
export async function deleteReply(owner: string, id: string) {
  return asOwner(owner, (q) =>
    q("UPDATE replies SET deleted_at=now(),body='' WHERE id=$1", [id]),
  );
}
export async function profile(owner: string) {
  return asOwner(
    owner,
    async (q) =>
      (await q<Profile>("SELECT * FROM profiles WHERE id=$1", [owner]))[0],
  );
}
export async function updateProfile(owner: string, input: unknown) {
  const p = profileSchema.parse(input);
  return asOwner(owner, async (q) => {
    for (const id of [p.avatar_media_id, p.cover_media_id].filter(Boolean))
      if (
        !(
          await q(
            "SELECT id FROM media_assets WHERE id=$1 AND mime_type LIKE 'image/%'",
            [id],
          )
        ).length
      )
        throw new HttpError(400, "Select an uploaded image.");
    await q(
      "UPDATE profiles SET display_name=$2,username=$3,bio=$4,theme_preference=$5,avatar_media_id=$6,cover_media_id=$7,updated_at=now() WHERE id=$1",
      [
        owner,
        p.display_name,
        p.username,
        p.bio,
        p.theme_preference,
        p.avatar_media_id,
        p.cover_media_id,
      ],
    );
  });
}
