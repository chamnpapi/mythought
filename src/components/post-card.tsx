"use client";
import { useState } from "react";
import Link from "next/link";
import {
  Heart,
  MessageCircle,
  Bookmark,
  GitBranch,
  MoreHorizontal,
  ArrowUpRight,
  Eye,
  EyeOff,
} from "./icons";
import type { Content, Post, Profile } from "@/lib/schema";
import { api } from "@/lib/client";
import { en } from "@/lib/i18n";
import { Dialog } from "./dialog";
import { Viewer } from "./viewer";
import { MediaGrid } from "./media-grid";
export function ContentView({
  content,
  renderMedia,
  href,
}: {
  content: Content;
  renderMedia?: (ids: string[]) => React.ReactNode;
  href?: string;
}) {
  return (
    <div className="post-content">
      {content.blocks.map((b) => {
        const block = (() => {
          switch (b.type) {
            case "image_grid":
            case "video":
              return renderMedia ? (
                <div key={b.id}>{renderMedia(b.mediaIds || [])}</div>
              ) : null;
            case "heading":
              return <h3 key={b.id}>{b.text}</h3>;
            case "quote":
              return <blockquote key={b.id}>{b.text}</blockquote>;
            case "list":
              return (
                <ul key={b.id}>
                  {b.text.split("\n").map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              );
            case "checklist":
              return (
                <p key={b.id}>
                  {b.checked ? "☑" : "☐"} {b.text}
                </p>
              );
            case "divider":
              return <hr key={b.id} />;
            case "link":
              if (!b.target) return <p key={b.id}>{b.text}</p>;
              return (
                <Link
                  className="linked-post"
                  key={b.id}
                  href={`/post/${b.target}`}
                >
                  <ArrowUpRight size={15} />
                  {b.text || en.viewThought}
                </Link>
              );
            default:
              return <p key={b.id}>{b.text}</p>;
          }
        })();
        return href &&
          b.text.trim() &&
          !["link", "divider", "image_grid", "video"].includes(b.type) ? (
          <Link className="post-content-link" key={b.id} href={href}>
            {block}
          </Link>
        ) : (
          block
        );
      })}
    </div>
  );
}
export function PostCard({
  post,
  profile,
  onRefresh,
  onEdit,
  onBranch,
  detail = false,
}: {
  post: Post;
  profile: Profile;
  onRefresh: () => void;
  onEdit: (p: Post) => void;
  onBranch: (p: Post) => void;
  detail?: boolean;
}) {
  const [viewer, setViewer] = useState<number | null>(null),
    [menu, setMenu] = useState(false),
    [tagging, setTagging] = useState(false),
    [tagInput, setTagInput] = useState(post.tags.join(", ")),
    [suggestions, setSuggestions] = useState<string[]>([]),
    [confirm, setConfirm] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const mutate = async (action: string, data: Record<string, unknown> = {}) => {
    setError("");
    setBusy(true);
    try {
      await api("/api/data", { action, id: post.id, ...data });
      onRefresh();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return (
    <article
      className={`post-card ${post.status === "deleted" ? "tombstone" : ""}`}
      data-post-id={post.id}
    >
      {post.parent_post_id && (
        <div className="branch-context">
          <GitBranch size={13} />
          <Link href={`/branches/${post.root_post_id}?post=${post.id}`}>
            {en.branches}
          </Link>
          <span>· {post.show_in_feed ? en.timeline : en.branchOnly}</span>
        </div>
      )}
      <div className="post-row">
        <Link href="/profile" className="avatar" aria-label={en.profile}>
          {profile.avatar_media_id ? (
            <img src={`/api/media/${profile.avatar_media_id}?thumb`} alt="" />
          ) : (
            profile.display_name.slice(0, 1).toLowerCase()
          )}
        </Link>
        <div className="post-body">
          <header className="post-header">
            <Link href="/profile">
              <strong>{profile.display_name}</strong>
              <span className="handle"> @{profile.username}</span>
            </Link>
            <Link href={`/post/${post.id}`} className="post-date">
              <time dateTime={post.published_at || post.created_at}>
                {new Date(
                  post.published_at || post.created_at,
                ).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })}
              </time>
            </Link>
            <button
              className="icon-button more"
              aria-label={en.more}
              onClick={() => setMenu(!menu)}
            >
              <MoreHorizontal size={19} />
            </button>
          </header>
          {menu && post.status !== "deleted" && (
            <div className="post-menu">
              <button
                onClick={() => {
                  setMenu(false);
                  onEdit(post);
                }}
              >
                {en.edit}
              </button>
              {post.parent_post_id && (
                <button
                  disabled={busy}
                  onClick={() =>
                    void mutate("visibility", {
                      visible: !post.show_in_feed,
                      revision: post.revision,
                    })
                  }
                >
                  {post.show_in_feed ? <EyeOff size={14} /> : <Eye size={14} />}{" "}
                  {post.show_in_feed ? en.branchOnly : en.timeline}
                </button>
              )}
              <button
                className="danger"
                onClick={() => {
                  setMenu(false);
                  setConfirm(true);
                }}
              >
                {en.delete}
              </button>
            </div>
          )}
          {post.status === "deleted" ? (
            <div className="deleted-content">
              <p>{en.deleted}</p>
              <small>{en.tombstone}</small>
            </div>
          ) : (
            <>
              <ContentView
                content={post.content_json}
                href={detail ? undefined : `/post/${post.id}`}
                renderMedia={
                  detail
                    ? (ids) => (
                        <MediaGrid
                          media={post.media.filter((m) => ids.includes(m.id))}
                          onOpen={(id) =>
                            setViewer(post.media.findIndex((m) => m.id === id))
                          }
                        />
                      )
                    : undefined
                }
              />
              <MediaGrid
                media={
                  detail
                    ? post.media.filter(
                        (m) =>
                          !post.content_json.blocks.some((b) =>
                            b.mediaIds?.includes(m.id),
                          ),
                      )
                    : post.media
                }
                onOpen={(id) =>
                  setViewer(post.media.findIndex((m) => m.id === id))
                }
              />
              <div className="post-actions">
                <Link href={`/post/${post.id}`} aria-label={en.reply}>
                  <MessageCircle size={18} />
                  {post.reply_count > 0 && <span>{post.reply_count}</span>}
                </Link>
                <button
                  disabled={busy}
                  className={post.liked ? "liked" : ""}
                  aria-label={post.liked ? en.unlike : en.like}
                  aria-pressed={post.liked}
                  onClick={() => void mutate("like", { enabled: !post.liked })}
                >
                  <Heart
                    size={18}
                    fill={post.liked ? "currentColor" : "none"}
                  />
                </button>
                <button onClick={() => onBranch(post)} aria-label={en.branch}>
                  <GitBranch size={18} />
                  {post.branch_count > 0 && <span>{post.branch_count}</span>}
                </button>
                <button
                  disabled={busy}
                  className={post.bookmarked ? "bookmarked" : ""}
                  aria-label={post.bookmarked ? en.unbookmark : en.bookmark}
                  aria-pressed={post.bookmarked}
                  onClick={async () => {
                    if (
                      (await mutate("bookmark", {
                        enabled: !post.bookmarked,
                      })) &&
                      !post.bookmarked
                    ) {
                      setTagging(true);
                      const tags = await api<{ slug: string }[]>(
                        "/api/data?kind=tags",
                      );
                      setSuggestions(tags.map((t) => t.slug));
                    }
                  }}
                >
                  <Bookmark
                    size={18}
                    fill={post.bookmarked ? "currentColor" : "none"}
                  />
                </button>
                <Link
                  className="open-post"
                  href={`/post/${post.id}`}
                  aria-label={en.viewThought}
                >
                  <ArrowUpRight size={17} />
                </Link>
              </div>
              {post.bookmarked && (
                <div className="post-tags">
                  {post.tags.map((t) => (
                    <Link
                      key={t}
                      href={`/bookmarks?tag=${encodeURIComponent(t)}`}
                      aria-label={`#${t}`}
                    >
                      <span className="tag-hash" aria-hidden="true">
                        #
                      </span>
                      <span className="tag-name">{t}</span>
                    </Link>
                  ))}
                  <button
                    className="plain"
                    onClick={async () => {
                      setTagInput(post.tags.join(", "));
                      setTagging(true);
                      const tags = await api<{ slug: string }[]>(
                        "/api/data?kind=tags",
                      );
                      setSuggestions(tags.map((t) => t.slug));
                    }}
                  >
                    {en.tags} +
                  </button>
                </div>
              )}
            </>
          )}
          {(detail || post.parent_post_id || post.branch_count > 0) && (
            <Link
              className="branch-link"
              href={`/branches/${post.root_post_id}?post=${post.id}`}
            >
              <GitBranch size={14} />
              {en.viewBranches}
              <ArrowUpRight size={14} />
            </Link>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
      {viewer !== null && (
        <Viewer
          media={post.media}
          start={viewer}
          date={post.published_at}
          onClose={() => setViewer(null)}
        />
      )}
      {confirm && (
        <Dialog title={en.delete} onClose={() => setConfirm(false)}>
          <p>{en.deleteConfirm}</p>
          <div className="dialog-actions">
            <button onClick={() => setConfirm(false)}>{en.cancel}</button>
            <button
              className="danger"
              disabled={busy}
              onClick={async () => {
                if (await mutate("delete", { revision: post.revision }))
                  setConfirm(false);
              }}
            >
              {en.delete}
            </button>
          </div>
        </Dialog>
      )}
      {tagging && (
        <Dialog title={en.tags} onClose={() => setTagging(false)}>
          <label>
            {en.tagsHint}
            <input
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              list="bookmark-tag-options"
            />
          </label>
          <datalist id="bookmark-tag-options">
            {suggestions.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
          <div className="tag-suggestions">
            {suggestions
              .filter(
                (t) =>
                  !tagInput
                    .split(",")
                    .map((s) => s.trim())
                    .includes(t),
              )
              .map((t) => (
                <button
                  key={t}
                  onClick={() => setTagInput((s) => (s ? s + ", " + t : t))}
                >
                  #{t}
                </button>
              ))}
          </div>
          <div className="dialog-actions">
            <button
              className="primary"
              disabled={busy}
              onClick={async () => {
                if (await mutate("tags", { tags: tagInput.split(",") }))
                  setTagging(false);
              }}
            >
              {en.saveTags}
            </button>
          </div>
        </Dialog>
      )}
    </article>
  );
}
