"use client";
import { useEffect, useRef, useState } from "react";
import { get, set, del } from "idb-keyval";
import {
  Plus,
  ArrowUp,
  ArrowDown,
  X,
  Feather,
  Check,
  LoaderCircle,
} from "./icons";
import { en } from "@/lib/i18n";
import { api, ApiError } from "@/lib/client";
import type { Block, Media, Post, PostInput } from "@/lib/schema";
import { Uploader } from "./uploader";
import { LinkPicker } from "./link-picker";
import { AutoTextarea } from "./auto-textarea";
type Draft = PostInput & { assets: Media[] };
export function Composer({
  post,
  parentId = null,
  onDone,
  maxMedia,
  avatar,
}: {
  post?: Post;
  parentId?: string | null;
  onDone: () => void;
  maxMedia: number;
  avatar?: string | null;
}) {
  const blank = (): Draft => ({
    id: crypto.randomUUID(),
    revision: 0,
    content: {
      schema_version: 1,
      blocks: [{ id: crypto.randomUUID(), type: "paragraph", text: "" }],
    },
    mediaIds: [],
    parentId,
    showInFeed: !parentId,
    publish: false,
    assets: [],
  });
  const initial = (): Draft =>
    post
      ? {
          id: post.id,
          revision: post.revision,
          content: post.content_json,
          mediaIds: post.media.map((m) => m.id),
          assets: post.media,
          parentId: post.parent_post_id,
          showInFeed: post.show_in_feed,
          publish: false,
        }
      : blank();
  const [draft, setDraft] = useState<Draft>(initial),
    [status, setStatus] = useState(""),
    [dirty, setDirty] = useState(false),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [uploads, setUploads] = useState(false),
    [conflict, setConflict] = useState<Post | null>(null),
    [error, setError] = useState("");
  const latest = useRef(draft),
    inflight = useRef<Promise<void> | null>(null),
    revision = useRef(draft.revision),
    changed = useRef(0),
    saved = useRef(0);
  const cacheKey = `thought.pending.${post?.id || parentId || "new"}`;
  latest.current = draft;
  useEffect(() => {
    let active = true;
    get<Draft>(cacheKey)
      .then(async (cached) => {
        if (!active) return;
        if (cached) {
          setDraft(cached);
          latest.current = cached;
          revision.current = cached.revision;
          setDirty(true);
          changed.current++;
          setStatus(en.draftConflict);
          if (cached.revision > 0) {
            try {
              const server = await api<Post>(
                `/api/data?kind=post&id=${cached.id}`,
              );
              if (server.revision !== cached.revision) {
                setConflict(server);
                setStatus(en.conflict);
              }
            } catch {
              /* keep local version available */
            }
          }
        }
        setReady(true);
      })
      .catch(() => {
        setReady(true);
        setError(en.offline);
      });
    return () => {
      active = false;
    };
  }, [cacheKey]);
  const meaningful = (d: Draft) =>
    d.mediaIds.length > 0 ||
    d.content.blocks.some((b) => b.text.trim() || b.target);
  function change(fn: (d: Draft) => Draft) {
    setDraft((d) => {
      const next = fn(d);
      latest.current = next;
      void set(cacheKey, { ...next, revision: revision.current });
      return next;
    });
    changed.current++;
    setDirty(true);
    setStatus(en.saving);
    setError("");
  }
  async function persist(publish = false) {
    if (inflight.current) {
      await inflight.current;
      if (publish) return persist(true);
      return;
    }
    if (!meaningful(latest.current) || conflict || !ready) return;
    const snapshot = structuredClone(latest.current),
      version = changed.current;
    snapshot.revision = revision.current;
    snapshot.publish = publish;
    setStatus(en.saving);
    if (publish) setBusy(true);
    const task = (async () => {
      try {
        const result = await api<Post>("/api/data", {
          action: "save",
          post: snapshot,
        });
        revision.current = result.revision;
        latest.current = { ...latest.current, revision: result.revision };
        setDraft((d) => ({ ...d, revision: result.revision }));
        saved.current = version;
        if (publish) {
          await del(cacheKey);
          setDirty(false);
          changed.current = 0;
          saved.current = 0;
          revision.current = 0;
          setDraft(blank());
          setStatus("");
          onDone();
        } else {
          await set(cacheKey, { ...latest.current, revision: result.revision });
          if (changed.current === version) {
            setDirty(false);
            setStatus(en.saved);
          } else setStatus(en.saving);
        }
      } catch (e) {
        await set(cacheKey, { ...latest.current, revision: revision.current });
        if (e instanceof ApiError && e.status === 409) {
          try {
            setConflict(
              await api<Post>(`/api/data?kind=post&id=${snapshot.id}`),
            );
          } catch {}
          setStatus(en.conflict);
        } else {
          setStatus(navigator.onLine ? en.retry : en.offline);
          setError((e as Error).message);
        }
      } finally {
        inflight.current = null;
        setBusy(false);
      }
    })();
    inflight.current = task;
    await task;
  }
  const saveRef = useRef(persist);
  saveRef.current = persist;
  useEffect(() => {
    if (!ready || !dirty || conflict) return;
    const timer = setTimeout(() => void saveRef.current(), 1000);
    return () => clearTimeout(timer);
  }, [draft, dirty, ready, conflict]);
  useEffect(() => {
    const flush = () => {
      if (changed.current > saved.current) void saveRef.current();
    };
    const hide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    const unload = (e: BeforeUnloadEvent) => {
      if (changed.current > saved.current) {
        void set(cacheKey, { ...latest.current, revision: revision.current });
        e.preventDefault();
      }
    };
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("beforeunload", unload);
    return () => {
      window.removeEventListener("online", flush);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("beforeunload", unload);
    };
  }, [cacheKey]);
  function updateBlock(id: string, value: Partial<Block>) {
    change((d) => ({
      ...d,
      content: {
        ...d.content,
        blocks: d.content.blocks.map((b) =>
          b.id === id ? { ...b, ...value } : b,
        ),
      },
    }));
  }
  function moveBlock(index: number, delta: number) {
    change((d) => {
      const blocks = [...d.content.blocks];
      const target = index + delta;
      if (target < 0 || target >= blocks.length) return d;
      [blocks[index], blocks[target]] = [blocks[target], blocks[index]];
      return { ...d, content: { ...d.content, blocks } };
    });
  }
  function addMedia(asset: Media, targetId?: string) {
    change((d) => {
      const type = asset.mime_type.startsWith("video") ? "video" : "image_grid";
      const target =
        d.content.blocks.find((b) => b.id === targetId && b.type === type) ||
        d.content.blocks.findLast((b) => b.type === type);
      const blocks = target
        ? d.content.blocks.map((b) =>
            b.id === target.id
              ? { ...b, mediaIds: [...(b.mediaIds || []), asset.id] }
              : b,
          )
        : [
            ...d.content.blocks,
            {
              id: crypto.randomUUID(),
              type,
              text: "",
              mediaIds: [asset.id],
            } as Block,
          ];
      return {
        ...d,
        assets: [...d.assets, asset],
        mediaIds: [...d.mediaIds, asset.id],
        content: { ...d.content, blocks },
      };
    });
  }
  return (
    <section
      className="composer"
      aria-label={en.newDraft}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget) && dirty) void persist();
      }}
    >
      <div className="composer-main">
        <div className="avatar">
          {avatar ? <img src={`/api/media/${avatar}?thumb`} alt="" /> : "m"}
        </div>
        <div className="blocks-editor">
          {parentId && <span className="eyebrow">{en.branch}</span>}
          {draft.content.blocks.map((block, index) => (
            <div className={`editor-block ${block.type}`} key={block.id}>
              {block.type === "image_grid" || block.type === "video" ? (
                <div className="media-block-editor">
                  <span>
                    {en[block.type]} · {(block.mediaIds || []).length}
                  </span>
                </div>
              ) : block.type === "divider" ? (
                <hr />
              ) : (
                <>
                  {block.type === "checklist" && (
                    <input
                      aria-label={en.checklist}
                      type="checkbox"
                      checked={block.checked || false}
                      onChange={(e) =>
                        updateBlock(block.id, { checked: e.target.checked })
                      }
                    />
                  )}
                  <AutoTextarea
                    aria-label={`${en[block.type]} ${index + 1}`}
                    rows={block.type === "paragraph" ? 2 : 1}
                    placeholder={index === 0 ? en.placeholder : en[block.type]}
                    value={block.text}
                    onChange={(e) =>
                      updateBlock(block.id, { text: e.target.value })
                    }
                    disabled={!ready || busy}
                  />
                  {block.type === "link" && (
                    <LinkPicker
                      value={block.target}
                      onChange={(target) => updateBlock(block.id, { target })}
                    />
                  )}
                </>
              )}
            </div>
          ))}
          {draft.content.blocks.length > 1 && (
            <div className="block-order">
              {draft.content.blocks.map((b, i) => (
                <span key={b.id}>
                  {i + 1} · {en[b.type]}
                  <button
                    type="button"
                    aria-label={`${en.moveUp} ${i + 1}`}
                    disabled={i === 0}
                    onClick={() => moveBlock(i, -1)}
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    aria-label={`${en.moveDown} ${i + 1}`}
                    disabled={i === draft.content.blocks.length - 1}
                    onClick={() => moveBlock(i, 1)}
                  >
                    <ArrowDown size={12} />
                  </button>
                  <button
                    type="button"
                    aria-label={`${en.remove} ${i + 1}`}
                    onClick={() =>
                      change((d) => ({
                        ...d,
                        assets: d.assets.filter(
                          (a) => !b.mediaIds?.includes(a.id),
                        ),
                        mediaIds: d.mediaIds.filter(
                          (id) => !b.mediaIds?.includes(id),
                        ),
                        content: {
                          ...d.content,
                          blocks: d.content.blocks.filter((x) => x.id !== b.id),
                        },
                      }))
                    }
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
          {draft.assets.length > 0 && (
            <div className="attachment-strip">
              {draft.assets.map((asset, index) => (
                <div key={asset.id}>
                  {asset.mime_type.startsWith("image") ? (
                    <img
                      src={`/api/media/${asset.id}?thumb`}
                      alt={`${en.media} ${index + 1}`}
                    />
                  ) : (
                    <video
                      src={`/api/media/${asset.id}`}
                      preload="metadata"
                      muted
                    />
                  )}
                  <div>
                    <button
                      type="button"
                      aria-label={`${en.moveUp} ${en.media} ${index + 1}`}
                      disabled={index === 0}
                      onClick={() =>
                        change((d) => {
                          const assets = [...d.assets];
                          [assets[index - 1], assets[index]] = [
                            assets[index],
                            assets[index - 1],
                          ];
                          return {
                            ...d,
                            assets,
                            mediaIds: assets.map((a) => a.id),
                          };
                        })
                      }
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      aria-label={`${en.remove} ${en.media} ${index + 1}`}
                      onClick={() =>
                        change((d) => ({
                          ...d,
                          assets: d.assets.filter((a) => a.id !== asset.id),
                          mediaIds: d.mediaIds.filter((id) => id !== asset.id),
                          content: {
                            ...d.content,
                            blocks: d.content.blocks.map((b) => ({
                              ...b,
                              mediaIds: b.mediaIds?.filter(
                                (id) => id !== asset.id,
                              ),
                            })),
                          },
                        }))
                      }
                    >
                      <X size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {draft.parentId && (
        <label className="visibility-control">
          <input
            type="checkbox"
            checked={draft.showInFeed}
            onChange={(e) =>
              change((d) => ({ ...d, showInFeed: e.target.checked }))
            }
          />
          {draft.showInFeed ? en.timeline : en.branchOnly}
        </label>
      )}
      <footer className="composer-toolbar">
        <div className="composer-tools">
          <Uploader
            remaining={maxMedia - draft.assets.length}
            onBusy={setUploads}
            onReady={(asset) => addMedia(asset)}
          />
          <label className="block-select">
            <Plus size={19} />
            <select
              aria-label={en.addBlock}
              value=""
              onChange={(e) => {
                if (e.target.value)
                  change((d) => ({
                    ...d,
                    content: {
                      ...d.content,
                      blocks: [
                        ...d.content.blocks,
                        {
                          id: crypto.randomUUID(),
                          type: e.target.value as Block["type"],
                          text: "",
                        },
                      ],
                    },
                  }));
              }}
            >
              <option value="">{en.addBlock}</option>
              {(
                [
                  "paragraph",
                  "heading",
                  "quote",
                  "list",
                  "checklist",
                  "divider",
                  "link",
                  "image_grid",
                  "video",
                ] as const
              ).map((type) => (
                <option value={type} key={type}>
                  {en[type]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <span className="save-status" role="status">
          {status === en.saved && <Check size={13} />}
          <button
            type="button"
            className="plain"
            onClick={() => void persist()}
          >
            {status}
          </button>
        </span>
        <button
          type="button"
          className="primary"
          disabled={
            busy || uploads || !!conflict || !meaningful(draft) || !ready
          }
          onClick={() => void persist(true)}
        >
          {busy ? <LoaderCircle size={16} /> : <Feather size={16} />}
          <span>{post?.status === "published" ? en.save : en.publish}</span>
        </button>
      </footer>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {conflict && (
        <div className="conflict">
          <h3>{en.conflict}</h3>
          <div className="compare">
            <div>
              <strong>{en.localVersion}</strong>
              <p>{draft.content.blocks.map((b) => b.text).join("\n")}</p>
            </div>
            <div>
              <strong>{en.serverVersion}</strong>
              <p>
                {conflict.content_json.blocks.map((b) => b.text).join("\n") ||
                  en.deleted}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              revision.current = conflict.revision;
              setDraft({
                id: conflict.id,
                revision: conflict.revision,
                content: conflict.content_json,
                mediaIds: conflict.media.map((m) => m.id),
                assets: conflict.media,
                parentId: conflict.parent_post_id,
                showInFeed: conflict.show_in_feed,
                publish: false,
              });
              setConflict(null);
              setDirty(false);
              void del(cacheKey);
              setStatus(en.saved);
            }}
          >
            {en.useServer}
          </button>
          <button
            onClick={() => {
              revision.current = 0;
              change((d) => ({ ...d, id: crypto.randomUUID(), revision: 0 }));
              setConflict(null);
            }}
          >
            {en.keepLocal}
          </button>
        </div>
      )}
    </section>
  );
}
