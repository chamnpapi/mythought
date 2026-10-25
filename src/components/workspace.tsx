"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { clear } from "idb-keyval";
import {
  House,
  GitBranch,
  Search,
  Bookmark,
  UserRound,
  Settings,
  Feather,
  FileText,
  ArrowUpRight,
  Sun,
  Moon,
  ArrowLeft,
  X,
  LogOut,
} from "./icons";
import { en } from "@/lib/i18n";
import { api } from "@/lib/client";
import type { Post, Profile } from "@/lib/schema";
import { Composer } from "./composer";
import { PostCard } from "./post-card";
import { Dialog } from "./dialog";
import { BranchExplorer } from "./branches";
import { Uploader } from "./uploader";
import { AutoTextarea } from "./auto-textarea";
type Reply = { id: string; post_id: string; body: string; created_at: string };
const nav = [
  ["home", "/", House],
  ["branches", "/branches", GitBranch],
  ["explore", "/explore", Search],
  ["bookmarks", "/bookmarks", Bookmark],
  ["profile", "/profile", UserRound],
] as const;
export function Workspace({
  initialProfile,
  route,
  id,
  maxMedia,
}: {
  initialProfile: Profile;
  route: string;
  id?: string;
  maxMedia: number;
}) {
  const router = useRouter(),
    searchParams = useSearchParams();
  const [profile, setProfile] = useState(initialProfile),
    [posts, setPosts] = useState<Post[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [cursor, setCursor] = useState<string | null>(null),
    [query, setQuery] = useState(""),
    [debounced, setDebounced] = useState(""),
    [allTags, setAllTags] = useState<string[]>([]),
    [tab, setTab] = useState("posts"),
    [modal, setModal] = useState<{ post?: Post; parent?: Post } | null>(null),
    [replies, setReplies] = useState<Reply[]>([]),
    [reply, setReply] = useState(""),
    [replyEdit, setReplyEdit] = useState<string | null>(null),
    [selected, setSelected] = useState(searchParams.get("post") || id || ""),
    [editingProfile, setEditingProfile] = useState(false),
    [version, setVersion] = useState(0);
  const tag = searchParams.get("tag") || "";
  function setTag(value: string) {
    router.push(
      value ? `/bookmarks?tag=${encodeURIComponent(value)}` : "/bookmarks",
      { scroll: false },
    );
  }
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query), 300);
    return () => clearTimeout(timer);
  }, [query]);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const buildUrl = useCallback(
    (next?: string) => {
      const p = new URLSearchParams({
        kind:
          route === "home" || route === "profile"
            ? "feed"
            : route === "post"
              ? "post"
              : route,
      });
      if (route === "post" && id) p.set("id", id);
      if (route === "branches" && id) {
        p.set("root", id);
        if (searchParams.get("post")) p.set("post", searchParams.get("post")!);
      }
      if (route === "explore") {
        p.set("kind", "search");
        p.set("q", debounced);
      }
      if (tag) p.set("tag", tag);
      if (route === "profile") p.set("tab", tab);
      if (next) p.set("cursor", next);
      return "/api/data?" + p;
    },
    [route, id, debounced, tag, tab, searchParams],
  );
  useEffect(() => {
    let active = true;
    if (route === "settings") {
      setLoading(false);
      return;
    }
    if (version === 0) setLoading(true);
    setError("");
    (async () => {
      try {
        if (route === "profile" && tab === "replies") {
          const data = await api<Reply[]>("/api/data?kind=replies");
          if (active) {
            setReplies(data);
            setPosts([]);
            setCursor(null);
          }
        } else {
          const data = await api<Post | { items: Post[]; next: string | null }>(
            buildUrl(),
          );
          if (active) {
            if ("items" in data) {
              setPosts(data.items);
              setCursor(data.next);
            } else {
              setPosts([data]);
              setCursor(null);
            }
          }
        }
        if (route === "post" && id) {
          const data = await api<Reply[]>(`/api/data?kind=replies&id=${id}`);
          if (active) setReplies(data);
        }
        if (route === "bookmarks") {
          const tags = await api<{ slug: string }[]>("/api/data?kind=tags");
          if (active) setAllTags(tags.map((t) => t.slug));
        }
      } catch (e) {
        if (active) setError((e as Error).message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [buildUrl, route, id, tab, version]);
  async function loadMore() {
    try {
      const data = await api<{ items: Post[]; next: string | null }>(
        buildUrl(cursor!),
      );
      setPosts((p) => [
        ...new Map(
          [...p, ...data.items].map((post) => [post.id, post]),
        ).values(),
      ]);
      setCursor(data.next);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function theme() {
    const next = {
      ...profile,
      theme_preference:
        profile.theme_preference === "light"
          ? ("dark" as const)
          : ("light" as const),
    };
    try {
      await api("/api/data", { action: "profile", profile: next });
      setProfile(next);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const onDone = () => {
    setModal(null);
    refresh();
  };
  const card = (p: Post) => (
    <PostCard
      key={p.id}
      post={p}
      profile={profile}
      onRefresh={refresh}
      onEdit={(p) => setModal({ post: p })}
      onBranch={(p) => setModal({ parent: p })}
      detail={route === "post"}
    />
  );
  const current = posts.find((p) => p.id === selected) || posts[0];
  return (
    <div className="app" data-theme={profile.theme_preference}>
      <div className="app-layout">
        <aside className="sidebar">
          <Link className="brand" href="/">
            {en.brand}
          </Link>
          <nav aria-label="Main">
            {nav.map(([key, href, Icon]) => (
              <Link
                key={key}
                href={href}
                className={route === key ? "nav-item active" : "nav-item"}
                aria-current={route === key ? "page" : undefined}
              >
                <Icon size={22} />
                <span>{en[key]}</span>
                {route === key && <i />}
              </Link>
            ))}
            <Link
              href="/drafts"
              className={route === "drafts" ? "nav-item active" : "nav-item"}
            >
              <FileText size={22} />
              <span>{en.drafts}</span>
            </Link>
            <Link
              href="/settings"
              className={route === "settings" ? "nav-item active" : "nav-item"}
            >
              <Settings size={22} />
              <span>{en.settings}</span>
            </Link>
          </nav>
          <button
            className="primary create-button"
            onClick={() => setModal({})}
          >
            <Feather size={19} />
            <span>{en.newDraft}</span>
          </button>
          <div className="sidebar-bottom">
            <button
              className="theme-button"
              onClick={() => void theme()}
              aria-label={
                profile.theme_preference === "light" ? en.dark : en.light
              }
            >
              {profile.theme_preference === "light" ? (
                <Moon size={18} />
              ) : (
                <Sun size={18} />
              )}
              <span>
                {profile.theme_preference === "light" ? en.dark : en.light}
              </span>
            </button>
            <Link href="/profile" className="sidebar-profile">
              <div className="avatar">
                {profile.avatar_media_id ? (
                  <img
                    src={`/api/media/${profile.avatar_media_id}?thumb`}
                    alt=""
                  />
                ) : (
                  profile.display_name.slice(0, 1).toLowerCase()
                )}
              </div>
              <span>
                <strong>{profile.display_name}</strong>
                <small>@{profile.username}</small>
              </span>
            </Link>
          </div>
        </aside>
        <main className="main-column">
          <header className="page-header">
            <div>
              {(route === "post" || (route === "branches" && id)) && (
                <Link
                  href={route === "post" ? "/" : "/branches"}
                  aria-label={en.back}
                >
                  <ArrowLeft size={19} />
                </Link>
              )}
              <h1>
                {route === "post"
                  ? en.post
                  : en[route as keyof typeof en] || en.home}
              </h1>
            </div>
            <Link
              href="/settings"
              className="mobile-settings"
              aria-label={en.settings}
            >
              <Settings size={19} />
            </Link>
          </header>
          {route === "home" && (
            <>
              <Composer
                maxMedia={maxMedia}
                avatar={profile.avatar_media_id}
                onDone={onDone}
              />
            </>
          )}
          {route === "explore" && (
            <section className="section-intro">
              <label className="search-field">
                <Search size={20} />
                <input
                  autoFocus
                  aria-label={en.search}
                  placeholder={en.searchPlaceholder}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                {query && (
                  <button aria-label={en.close} onClick={() => setQuery("")}>
                    <X size={17} />
                  </button>
                )}
              </label>
            </section>
          )}
          {route === "bookmarks" && (
            <>
              <div
                className="tag-filter"
                role="group"
                aria-label="Filter bookmarks by tag"
              >
                <button
                  className={!tag ? "active" : ""}
                  aria-pressed={!tag}
                  onClick={() => setTag("")}
                >
                  {en.all}
                </button>
                {allTags.map((t) => (
                  <button
                    className={tag === t ? "active" : ""}
                    aria-pressed={tag === t}
                    aria-label={`#${t}`}
                    key={t}
                    onClick={() => setTag(t)}
                  >
                    <span className="tag-hash" aria-hidden="true">
                      #
                    </span>
                    <span className="tag-name">{t}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          {route === "drafts" && (
            <section className="section-intro">
              <button className="text-button" onClick={() => setModal({})}>
                <Feather size={17} />
                {en.newDraft}
              </button>
            </section>
          )}
          {route === "branches" && !id && (
            <section className="section-intro">
              <p>{en.noBranchesHint}</p>
            </section>
          )}
          {route === "profile" && (
            <>
              <div className="profile-cover">
                {profile.cover_media_id ? (
                  <img src={`/api/media/${profile.cover_media_id}`} alt="" />
                ) : (
                  <div className="cover-art" />
                )}
              </div>
              <section className="profile-details">
                <div className="profile-top">
                  <div className="avatar profile-avatar">
                    {profile.avatar_media_id ? (
                      <img
                        src={`/api/media/${profile.avatar_media_id}?thumb`}
                        alt=""
                      />
                    ) : (
                      profile.display_name.slice(0, 1).toLowerCase()
                    )}
                  </div>
                  <button onClick={() => setEditingProfile(true)}>
                    {en.editProfile}
                  </button>
                </div>
                <h2>{profile.display_name}</h2>
                <p className="muted">@{profile.username}</p>
                {profile.bio && <p>{profile.bio}</p>}
                <small className="muted">
                  {en.joined}{" "}
                  {new Date(profile.created_at).toLocaleDateString(undefined, {
                    month: "long",
                    year: "numeric",
                  })}
                </small>
                <Link className="profile-settings" href="/settings">
                  {en.settings} ↗
                </Link>
              </section>
              <div className="profile-tabs">
                {(["posts", "replies", "media", "likes"] as const).map((t) => (
                  <button
                    className={tab === t ? "active" : ""}
                    key={t}
                    onClick={() => setTab(t)}
                  >
                    {en[t]}
                  </button>
                ))}
              </div>
            </>
          )}
          {route === "settings" ? (
            <SettingsPanel
              profile={profile}
              setProfile={setProfile}
              editProfile={() => setEditingProfile(true)}
              theme={theme}
            />
          ) : (
            <>
              {error && (
                <div className="error error-banner" role="alert">
                  {error}
                  <button onClick={refresh}>{en.tryAgain}</button>
                </div>
              )}
              {loading ? (
                <div className="loading" role="status">
                  {en.loading}
                </div>
              ) : route === "profile" && tab === "replies" ? (
                <div>
                  {replies.length ? (
                    replies.map((r) => (
                      <div className="reply-card" key={r.id}>
                        <p>{r.body}</p>
                        <Link href={`/post/${r.post_id}`}>
                          {en.viewThought} ↗
                        </Link>
                      </div>
                    ))
                  ) : (
                    <Empty />
                  )}
                </div>
              ) : route === "branches" && id ? (
                <>
                  <BranchExplorer
                    posts={posts}
                    selected={selected}
                    onSelect={setSelected}
                    profile={profile}
                  />
                  {cursor && (
                    <button
                      className="load-more"
                      onClick={() => void loadMore()}
                    >
                      {en.expandMore}
                    </button>
                  )}
                  {current && (
                    <>
                      <div className="feed-label">{en.selected}</div>
                      {card(current)}
                    </>
                  )}
                </>
              ) : posts.length ? (
                <div className="feed">
                  {posts.map((p) =>
                    route === "drafts" ? (
                      <article className="draft-card" key={p.id}>
                        <div>
                          <span className="eyebrow">
                            {en.drafts} ·{" "}
                            {new Date(p.updated_at).toLocaleDateString()}
                          </span>
                          <h3>
                            {p.content_json.blocks
                              .find((b) => b.text)
                              ?.text.slice(0, 100) || en.untitled}
                          </h3>
                          <small className="muted">
                            {p.media.length > 0 &&
                              `${p.media.length} ${en.media}`}
                          </small>
                        </div>
                        <button onClick={() => setModal({ post: p })}>
                          {en.resume}
                          <ArrowUpRight size={16} />
                        </button>
                      </article>
                    ) : (
                      card(p)
                    ),
                  )}
                </div>
              ) : (
                <Empty
                  title={
                    route === "branches"
                      ? en.noBranches
                      : route === "explore"
                        ? en.noResults
                        : route === "drafts"
                          ? en.noDrafts
                          : en.empty
                  }
                />
              )}
              {cursor && !(route === "branches" && id) && (
                <button className="load-more" onClick={() => void loadMore()}>
                  {en.loadMore}
                </button>
              )}
              {route === "post" && posts[0]?.status === "published" && (
                <section className="replies-section">
                  <h3>{en.replies}</h3>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        await api("/api/data", {
                          action: "reply",
                          id: replyEdit || crypto.randomUUID(),
                          postId: id,
                          body: reply,
                        });
                        setReply("");
                        setReplyEdit(null);
                        refresh();
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }}
                  >
                    <AutoTextarea
                      aria-label={en.newReply}
                      placeholder={en.newReply}
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      required
                    />
                    <button className="primary" disabled={!reply.trim()}>
                      {replyEdit ? en.save : en.reply}
                    </button>
                  </form>
                  {replies.map((r) => (
                    <article className="reply-card" key={r.id}>
                      <div className="avatar small">
                        {profile.display_name.slice(0, 1)}
                      </div>
                      <div>
                        <strong>{profile.display_name}</strong>
                        <small className="muted">
                          {" "}
                          · {new Date(r.created_at).toLocaleDateString()}
                        </small>
                        <p>{r.body}</p>
                        <button
                          className="plain"
                          onClick={() => {
                            setReplyEdit(r.id);
                            setReply(r.body);
                          }}
                        >
                          {en.edit}
                        </button>
                        <button
                          className="plain danger"
                          onClick={async () => {
                            if (window.confirm(en.deleteConfirm)) {
                              await api("/api/data", {
                                action: "deleteReply",
                                id: r.id,
                              });
                              refresh();
                            }
                          }}
                        >
                          {en.delete}
                        </button>
                      </div>
                    </article>
                  ))}
                </section>
              )}
            </>
          )}
        </main>
      </div>
      <nav className="mobile-nav" aria-label="Mobile">
        {nav.map(([key, href, Icon]) => (
          <Link
            key={key}
            href={href}
            className={route === key ? "active" : ""}
            aria-label={en[key]}
          >
            <Icon size={22} />
            <small>{en[key]}</small>
          </Link>
        ))}
      </nav>
      <button
        className="floating-create"
        aria-label={en.newDraft}
        onClick={() => setModal({})}
      >
        <Feather size={23} />
      </button>
      {modal && (
        <Dialog
          title={modal.parent ? en.branch : modal.post ? en.edit : en.newDraft}
          onClose={() => setModal(null)}
          wide
        >
          <Composer
            key={modal.post?.id || modal.parent?.id || "new"}
            post={modal.post}
            parentId={modal.parent?.id}
            maxMedia={maxMedia}
            avatar={profile.avatar_media_id}
            onDone={onDone}
          />
          <p className="composer-help">{en.mediaHint}</p>
        </Dialog>
      )}
      {editingProfile && (
        <ProfileEditor
          profile={profile}
          onClose={() => setEditingProfile(false)}
          onSave={(p) => {
            setProfile(p);
            setEditingProfile(false);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
function Empty({ title = en.empty }: { title?: string }) {
  return (
    <section className="empty-state">
      <h3>{title}</h3>
    </section>
  );
}
function ProfileEditor({
  profile,
  onClose,
  onSave,
}: {
  profile: Profile;
  onClose: () => void;
  onSave: (p: Profile) => void;
}) {
  const [p, setP] = useState(profile),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <Dialog title={en.editProfile} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api("/api/data", { action: "profile", profile: p });
            onSave(p);
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        <label>
          {en.displayName}
          <input
            required
            maxLength={80}
            value={p.display_name}
            onChange={(e) => setP({ ...p, display_name: e.target.value })}
          />
        </label>
        <label>
          {en.username}
          <input
            required
            pattern="[a-z0-9_]{1,30}"
            value={p.username}
            onChange={(e) => setP({ ...p, username: e.target.value })}
          />
        </label>
        <label>
          {en.bio}
          <AutoTextarea
            maxLength={500}
            value={p.bio}
            onChange={(e) => setP({ ...p, bio: e.target.value })}
          />
        </label>
        <Uploader
          imagesOnly
          remaining={1}
          label={en.uploadAvatar}
          onBusy={setBusy}
          onReady={(a) => setP({ ...p, avatar_media_id: a.id })}
        />
        <Uploader
          imagesOnly
          remaining={1}
          label={en.uploadCover}
          onBusy={setBusy}
          onReady={(a) => setP({ ...p, cover_media_id: a.id })}
        />
        {error && <p className="error">{error}</p>}
        <div className="dialog-actions">
          <button className="primary" disabled={busy}>
            {en.savingProfile}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
function SettingsPanel({
  profile,
  setProfile,
  editProfile,
  theme,
}: {
  profile: Profile;
  setProfile: (p: Profile) => void;
  editProfile: () => void;
  theme: () => Promise<void>;
}) {
  const [usage, setUsage] = useState({ bytes: "0", quota: 0 }),
    [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState(""),
    [file, setFile] = useState<File | null>(null),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    api<typeof usage>("/api/data?kind=usage")
      .then(setUsage)
      .catch((e) => setStatus(e.message));
  }, []);
  async function archive(action: "export" | "restore") {
    setBusy(true);
    setStatus("");
    try {
      const form = new FormData();
      form.set("action", action);
      form.set("password", password);
      if (file) form.set("file", file);
      form.set("confirm", confirm);
      const response = await fetch("/api/archive", {
        method: "POST",
        body: form,
      });
      if (!response.ok) throw new Error((await response.json()).error);
      if (action === "export") {
        const url = URL.createObjectURL(await response.blob());
        const a = document.createElement("a");
        a.href = url;
        a.download = "my-thought.thought";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setStatus(en.exportDone);
      } else {
        setProfile(await api<Profile>("/api/data?kind=profile"));
        setStatus(en.restoreDone);
      }
      setPassword("");
    } catch (e) {
      setStatus((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="settings-panel">
      <section>
        <h3>{en.appearance}</h3>
        <button onClick={() => void theme()}>
          {profile.theme_preference === "light" ? (
            <Sun size={18} />
          ) : (
            <Moon size={18} />
          )}{" "}
          {en[profile.theme_preference]}
        </button>
      </section>
      <section>
        <h3>{en.profile}</h3>
        <button onClick={editProfile}>{en.editProfile}</button>
      </section>
      <section>
        <h3>{en.quota}</h3>
        <progress value={Number(usage.bytes)} max={usage.quota || 1} />
        <p>
          {(Number(usage.bytes) / 1024 / 1024).toFixed(1)} /{" "}
          {Math.round(usage.quota / 1024 / 1024)} MB
        </p>
        <button
          onClick={async () => {
            try {
              await api("/api/data", { action: "cleanup" });
              setStatus(en.cleanupDone);
              setUsage(await api("/api/data?kind=usage"));
            } catch (e) {
              setStatus((e as Error).message);
            }
          }}
        >
          {en.cleanup}
        </button>
      </section>
      <section>
        <h3>{en.data}</h3>
        <p>{en.backupNote}</p>
        <label>
          {en.passphrase}
          <input
            type="password"
            autoComplete="new-password"
            minLength={12}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button
          disabled={busy || password.length < 12}
          onClick={() => void archive("export")}
        >
          {en.export}
        </button>
        <details>
          <summary>{en.restore}</summary>
          <p>{en.restoreHint}</p>
          <input
            type="file"
            aria-label={en.restore}
            accept=".thought"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
          <label>
            {en.confirmRestore}
            <input
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </label>
          <button
            disabled={
              busy || password.length < 12 || confirm !== "RESTORE" || !file
            }
            onClick={() => void archive("restore")}
          >
            {en.restore}
          </button>
        </details>
      </section>
      <section>
        <h3>{en.session}</h3>
        <p>{en.privacyNote}</p>
        <button
          onClick={async () => {
            await api("/api/auth", { action: "logout" });
            await clear();
            location.href = "/login";
          }}
        >
          <LogOut size={16} />
          {en.logout}
        </button>
      </section>
      {status && (
        <p className="settings-status" role="status">
          {status}
        </p>
      )}
    </div>
  );
}
