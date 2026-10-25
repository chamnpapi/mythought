import { beforeAll, describe, expect, test } from "vitest";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { migrate, database, asOwner } from "../src/lib/db";
import {
  savePost,
  listPosts,
  getPost,
  visibility,
  deletePost,
  interaction,
  setTags,
  tags,
  replies,
  saveReply,
} from "../src/lib/posts";
import {
  overflowCount,
  normalizeTags,
  type PostInput,
} from "../src/lib/schema";
import {
  encryptArchive,
  decryptArchive,
  exportArchive,
  restoreArchive,
} from "../src/lib/archive";
import { upload, asset, readBytes, cleanup } from "../src/lib/media";
import { passwordHash, verifyPassword, checkOrigin } from "../src/lib/auth";
import sharp from "sharp";
const owner = "00000000-0000-4000-8000-000000000001",
  other = "00000000-0000-4000-8000-000000000002";
const input = (text: string, parentId: string | null = null): PostInput => ({
  id: randomUUID(),
  revision: 0,
  content: {
    schema_version: 1,
    blocks: [{ id: randomUUID(), type: "paragraph", text }],
  },
  mediaIds: [],
  parentId,
  showInFeed: !parentId,
  publish: true,
});
beforeAll(async () => {
  process.env.APP_MODE = "local";
  process.env.OWNER_ID = owner;
  process.env.DATA_DIR = await mkdtemp(path.join(tmpdir(), "thought-test-"));
  process.env.APP_ORIGIN = "http://localhost:3000";
  await migrate();
});
describe("Phase 0 security", () => {
  test("hashes passwords and rejects incorrect ones", () => {
    const hash = passwordHash("test strong password");
    expect(verifyPassword("test strong password", hash)).toBe(true);
    expect(verifyPassword("incorrect", hash)).toBe(false);
  });
  test("rejects cross-origin writes and missing Origin", () => {
    expect(() =>
      checkOrigin(
        new Request("http://localhost:3000/api/data", {
          headers: { origin: "https://evil.invalid" },
        }),
      ),
    ).toThrow();
    expect(() =>
      checkOrigin(new Request("http://localhost:3000/api/data")),
    ).toThrow();
    expect(() =>
      checkOrigin(
        new Request("http://localhost:3000/api/data", {
          headers: { origin: "http://localhost:3000" },
        }),
      ),
    ).not.toThrow();
  });
  test("RLS denies another authenticated user and anonymous claims", async () => {
    await savePost(owner, input("owner secret"));
    const db = await database();
    for (const uid of [other, ""])
      await db.transaction(async (q) => {
        await q("SET LOCAL ROLE authenticated");
        await q("SELECT set_config('request.jwt.claim.sub',$1,true)", [uid]);
        expect(await q("SELECT * FROM posts")).toHaveLength(0);
        expect(await q("SELECT * FROM profiles")).toHaveLength(0);
      });
    await expect(
      asOwner(other, (q) => q("SELECT * FROM posts")),
    ).rejects.toThrow("Unauthorized");
  });
  test("RLS rejects forged owner writes", async () => {
    const db = await database();
    await expect(
      db.transaction(async (q) => {
        await q("SET LOCAL ROLE authenticated");
        await q("SELECT set_config('request.jwt.claim.sub',$1,true)", [other]);
        await q("INSERT INTO profiles(id) VALUES($1)", [other]);
      }),
    ).rejects.toThrow();
  });
});
describe("Phases 1–3 persistence and branches", () => {
  test("media block references must belong to the submitted attachment list", async () => {
    const p = input("invalid media");
    p.content.blocks.push({
      id: randomUUID(),
      type: "image_grid",
      text: "",
      mediaIds: [randomUUID()],
    });
    await expect(savePost(owner, p)).rejects.toMatchObject({ status: 400 });
  });
  test("drafts excluded; hidden branches searchable; visibility preserves date", async () => {
    const root = await savePost(owner, input("root UTF-8 🌱"));
    const child = await savePost(
      owner,
      input("unique hidden café 🌱", root.id),
    );
    const draft = input("unique hidden draft");
    draft.publish = false;
    await savePost(owner, draft);
    expect(
      (await listPosts(owner, {})).items.some((p) => p.id === child.id),
    ).toBe(false);
    expect(
      (await listPosts(owner, { kind: "search", q: "HIDDEN" })).items.map(
        (p) => p.id,
      ),
    ).toEqual([child.id]);
    await visibility(owner, child.id, true, child.revision);
    const changed = await getPost(owner, child.id);
    expect(changed.published_at).toEqual(child.published_at);
    expect(
      (await listPosts(owner, {})).items.some((p) => p.id === child.id),
    ).toBe(true);
  });
  test("publish retry is idempotent; stale revisions cannot overwrite", async () => {
    const draft = input("original");
    draft.publish = false;
    const saved = await savePost(owner, draft);
    const publish = { ...draft, publish: true, revision: saved.revision };
    const a = await savePost(owner, publish),
      b = await savePost(owner, publish);
    expect(a.id).toBe(b.id);
    const edit = {
      ...publish,
      revision: a.revision,
      content: {
        ...publish.content,
        blocks: [{ ...publish.content.blocks[0], text: "newer" }],
      },
    };
    await savePost(owner, edit);
    await expect(
      savePost(owner, { ...edit, content: draft.content }),
    ).rejects.toMatchObject({ status: 409 });
  });
  test("parent deletion preserves grandchildren and prohibits reparenting", async () => {
    const root = await savePost(owner, input("root tombstone"));
    const child = await savePost(owner, input("child", root.id));
    const grand = await savePost(owner, input("grandchild", child.id));
    await deletePost(owner, root.id, root.revision);
    const graph = await listPosts(owner, { kind: "branches", root: root.id });
    expect(graph.items).toHaveLength(3);
    expect((await getPost(owner, root.id)).status).toBe("deleted");
    expect((await getPost(owner, grand.id)).root_post_id).toBe(root.id);
    await expect(
      asOwner(owner, (q) =>
        q("UPDATE posts SET parent_post_id=$2 WHERE id=$1", [
          root.id,
          grand.id,
        ]),
      ),
    ).rejects.toThrow();
  });
  test("like, replies, and independent bookmark tags persist", async () => {
    const p = await savePost(owner, input("bookmark target"));
    await interaction(owner, p.id, "like", true);
    await interaction(owner, p.id, "bookmark", true);
    await setTags(owner, p.id, [" #Memories ", "thoughts", "memories"]);
    expect((await getPost(owner, p.id)).tags).toEqual(["memories", "thoughts"]);
    await setTags(owner, p.id, ["thoughts"]);
    expect((await tags(owner)).map((t) => t.slug)).not.toContain("memories");
    expect((await getPost(owner, p.id)).bookmarked).toBe(true);
    expect(
      (await listPosts(owner, { kind: "bookmarks", tag: "memories" })).items,
    ).toHaveLength(0);
    await interaction(owner, p.id, "bookmark", false);
    expect((await getPost(owner, p.id)).liked).toBe(true);
    await saveReply(owner, randomUUID(), p.id, "remember this");
    expect(await replies(owner, p.id)).toHaveLength(1);
  });
  test("validates content types and roots", async () => {
    await expect(
      savePost(owner, {
        ...input("bad"),
        content: {
          schema_version: 1,
          blocks: [
            { id: randomUUID(), type: "script" as never, text: "alert(1)" },
          ],
        },
      }),
    ).rejects.toThrow();
    const self = input("self");
    self.parentId = self.id;
    await expect(savePost(owner, self)).rejects.toThrow();
  });
  test("chronological cursor has no duplicates", async () => {
    for (let i = 0; i < 22; i++) await savePost(owner, input(`page ${i}`));
    const first = await listPosts(owner, {});
    expect(first.items).toHaveLength(20);
    const second = await listPosts(owner, { cursor: first.next! });
    expect(
      second.items.every((p) => !first.items.some((f) => f.id === p.id)),
    ).toBe(true);
  });
});
describe("Phase 2 media", () => {
  test("probes real H.264 video and stores a validated preview", async () => {
    const bytes = await readFile("tests/fixtures/short-h264.mp4");
    const poster = await sharp({
      create: { width: 160, height: 90, channels: 3, background: "#90a77f" },
    })
      .webp()
      .toBuffer();
    const media = await upload(owner, bytes, poster);
    expect(media.mime_type).toBe("video/mp4");
    expect(media.duration_ms).toBeGreaterThan(0);
    expect(media.duration_ms).toBeLessThan(60000);
    expect(media.has_thumbnail).toBe(true);
  });
  test.each([1, 2, 3, 4, 5, 9, 20])("correct +N for %i items", (n) =>
    expect(overflowCount(n)).toBe(Math.max(0, n - 4)),
  );
  test("sniffs bytes, rejects SVG and fake MP4, stores private derivatives", async () => {
    await expect(
      upload(owner, Buffer.from('<svg onload="alert(1)"/>')),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      upload(owner, Buffer.from("not really an mp4")),
    ).rejects.toThrow();
    const bytes = await sharp({
      create: { width: 30, height: 20, channels: 3, background: "#aabbcc" },
    })
      .png()
      .toBuffer();
    const m = await upload(owner, bytes);
    const a = await asset(owner, m.id);
    expect(a.mime_type).toBe("image/png");
    expect((await readBytes(a.thumbnail_path!)).length).toBeGreaterThan(0);
    await expect(asset(other, m.id)).rejects.toThrow();
  });
  test("cleanup only removes aged unreferenced media", async () => {
    const bytes = await sharp({
      create: { width: 2, height: 2, channels: 3, background: "#fff" },
    })
      .png()
      .toBuffer();
    const orphan = await upload(owner, bytes),
      used = await upload(owner, bytes);
    const p = input("with image");
    p.mediaIds = [used.id];
    await savePost(owner, p);
    await asOwner(owner, (q) =>
      q(
        "UPDATE media_assets SET created_at=now()-interval '2 days' WHERE id=ANY($1::uuid[])",
        [[orphan.id, used.id]],
      ),
    );
    expect(await cleanup(owner)).toBe(1);
    expect(await asset(owner, used.id)).toBeDefined();
    await expect(asset(owner, orphan.id)).rejects.toThrow();
  });
});
describe("Phase 4 backup", () => {
  test("normalizes tags", () =>
    expect(normalizeTags([" #Hello ", "hello", ""])).toEqual(["hello"]));
  test("encrypted archive authenticates contents and passphrase", () => {
    const a = {
      version: 1,
      owner,
      created: new Date().toISOString(),
      tables: {},
      files: {},
    };
    const encrypted = encryptArchive(a, "test-passphrase-123");
    expect(encrypted.includes(Buffer.from(owner))).toBe(false);
    expect(decryptArchive(encrypted, "test-passphrase-123")).toEqual(a);
    expect(() => decryptArchive(encrypted, "wrong-password")).toThrow();
    encrypted[encrypted.length - 1] ^= 1;
    expect(() => decryptArchive(encrypted, "test-passphrase-123")).toThrow();
  });
  test("real export restores database and media into separate empty instance", async () => {
    const archive = await exportArchive(owner, "restore-test-secret");
    const before = await listPosts(owner, { kind: "search", q: "" });
    const globalDb = globalThis as unknown as { thoughtDb?: unknown };
    const source = globalDb.thoughtDb;
    globalDb.thoughtDb = undefined;
    const dir = process.env.DATA_DIR;
    process.env.DATA_DIR = await mkdtemp(
      path.join(tmpdir(), "thought-restore-"),
    );
    try {
      await migrate();
      const result = await restoreArchive(
        owner,
        archive,
        "restore-test-secret",
      );
      expect(result.posts).toBeGreaterThan(20);
      expect(result.media).toBeGreaterThan(0);
      const after = await listPosts(owner, { kind: "search", q: "" });
      expect(after.items.map((p) => p.id)).toEqual(
        before.items.map((p) => p.id),
      );
      const withMedia = (
        await asOwner(owner, (q) =>
          q<{ id: string }>("SELECT id FROM media_assets LIMIT 1"),
        )
      )[0];
      const a = await asset(owner, withMedia.id);
      expect((await readBytes(a.storage_path)).length).toBeGreaterThan(0);
      await expect(
        restoreArchive(owner, archive, "restore-test-secret"),
      ).rejects.toMatchObject({ status: 409 });
    } finally {
      globalDb.thoughtDb = source;
      process.env.DATA_DIR = dir;
    }
  });
});
