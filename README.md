# mythought.

A private, single-owner social application built from the supplied proposal. This is a working Next.js application with persisted PostgreSQL data, authenticated media, drafts, replies, likes, tagged bookmarks, search, and three views of branching thoughts.

## Start locally

Requirements: Node.js 24 LTS, npm, and a modern browser. No Docker or hosted credentials are needed for local use.

```powershell
npm ci
npm run owner:setup
npm run db:migrate
npm run db:seed
npm run dev
```

Open **http://localhost:3000**. Use the password you chose during `owner:setup`. Keep this exact hostname: mutation requests are checked against `APP_ORIGIN`. There is no default password and no registration endpoint. Local setup prompts in the terminal; input is visible, so run it privately.

The login screen has only the name and a password field. Press Enter (or Go on a phone keyboard) to sign in. A keyboard-accessible submit button appears when focused. In Supabase mode, the server resolves the configured owner's email through the admin API; the browser never receives it. Owner UID validation, login throttling, and private sessions still apply.

In the delivered workspace a unique local password was generated in `.data/owner-password.txt`, and `.env.local` already contains its hash. You can use that password immediately or replace it with `npm run owner:setup` and restart the server. These files are ignored by Git. Seed content is fictional and can be deleted through the application. Seeding skips databases that already contain posts.

Interface icons use the official Bootstrap Icons font bundled locally (no remote font requests or SVG icons). The branch graph still uses SVG for its connecting lines. The interface uses short focus, press, and dialog transitions and respects reduced-motion preferences.

Text inputs retain plain borders on focus. Composer blocks, replies, and the profile bio resize automatically with their content. Text blocks in feed cards are native links to the post detail; linked-post blocks retain their own destination and media opens the viewer. Bookmark tag filters follow the URL, including browser Back/Forward, and only show tags attached to published bookmarks.

The local adapter is **PGlite**, a real embedded PostgreSQL engine stored in `.data/database`, with the same tables, triggers, and RLS policies as the hosted backend. Local media lives in `.data/media`, outside the web root. Run only one application process per local data directory. Stop the dev server before running migration/seed/cleanup scripts against that directory. Production mode rejects the local adapter unless `ALLOW_LOCAL_PRODUCTION=true` is explicitly set for loopback production-build testing.

## What works

- `/`: chronological feed, paginated by timestamp and ID; text, headings, quotes, lists, checklists, dividers, linked posts selected through search, and ordered image/video blocks. The feed compacts media into one grid; post detail preserves media positions among text blocks.
- `/post/:id`: post detail, edit, confirmed soft deletion, replies, likes, bookmark tags, branching.
- `/drafts`: server drafts; the composer autosaves after about a second. IndexedDB retains temporary browser copies while disconnected. Conflicts display both versions; keep a separate draft or choose the server copy.
- `/branches` and `/branches/:rootId?view=tree&post=:id`: collapsible tree, keyboard-accessible conversation, and React Flow pan/zoom network. Reference links use dashed edges. All three views share one dataset and selected node.
- `/explore`: case-insensitive substring search over published block text, including branches hidden from Home. Drafts are excluded.
- `/bookmarks`: independently persisted bookmarks, normalized multiple tags, tag suggestions, tag filtering.
- `/profile`: editable name, username, bio, private avatar/cover, Posts/Replies/Media/Likes tabs.
- `/settings`: persistent light/dark preference, media usage, orphan cleanup, encrypted archive export/restore, logout.

Branches default to MyBranches Only. Changing visibility preserves the original publication timestamp. Parent links cannot be changed after creation; database triggers prevent self-parenting and invalid roots. Deleting a parent replaces its content with a tombstone and preserves descendants.

## Tests and checks

```powershell
npm run typecheck
npm run lint
npm test
npx playwright install webkit
npm run test:e2e
npm run build
```

Desktop tests use installed Chrome by default. Set `PLAYWRIGHT_CHROME_CHANNEL=chromium` and install Playwright Chromium to use its bundled browser. Mobile tests use Playwright WebKit with an iPhone viewport. The test server runs on port 3100 with a separate temporary database and its own test-only password; it does not mutate your local thoughts.

The domain suite executes real SQL/RLS, verifies cross-owner denial, revision conflict handling, idempotent publish retries, chronology, search visibility, tombstones, tags, media rejection/cleanup, and encrypted backup restore into another empty data directory. Browser tests exercise the interface and authenticated API boundary. See `docs/VERIFICATION.md` for results and remaining external verification.

## Configuration

Copy `.env.example` for a new environment. No secret or owner allowlist uses a `NEXT_PUBLIC_` variable.

| Variable                            | Purpose                                                      |
| ----------------------------------- | ------------------------------------------------------------ |
| `APP_MODE`                          | `local` or `supabase`                                        |
| `APP_ORIGIN`                        | Exact browser origin, HTTPS in production                    |
| `OWNER_ID`                          | The one provisioned owner UUID; checked by server and RLS    |
| `OWNER_PASSWORD_HASH`               | Local password scrypt hash, generated by setup               |
| `DATA_DIR`                          | Local database and media directory                           |
| `DATABASE_URL`                      | Supabase PostgreSQL connection URL; TLS required             |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Server-side Supabase Auth configuration                      |
| `SUPABASE_SERVICE_ROLE_KEY`         | Server-only private storage operations                       |
| `MEDIA_BUCKET`                      | Keep `thought-media` unless you update storage migration too |
| `MAX_MEDIA_PER_POST`                | Default 20, schema safety maximum 100                        |
| `MEDIA_QUOTA_MB`                    | Default 2048 MB                                              |

Images: verified JPEG/PNG/WebP, 10 MB maximum, 40 MP decode cap. Re-encoding strips metadata, including GPS, and creates a small WebP derivative. Videos: sniffed MP4, H.264, up to 100 MB and 60 seconds, verified with a platform FFprobe binary. Originals are served only through `/api/media/:id`, with byte-range support and no-store responses. No signed/public URLs are persisted.

## Architecture

`src/lib/schema.ts` defines versioned, validated content. `posts.ts` provides transactional application services. `db.ts` uses embedded PostgreSQL locally and the `postgres` client for Supabase. Every data operation assumes the authenticated role inside a transaction and supplies the owner's claim; RLS applies even though the connection can administer migrations. `auth.ts` keeps random, revocable session tokens in HttpOnly, SameSite=Strict cookies and only hashes in the database. Supabase sign-in is exchanged for a 12-hour app session after checking the owner's UID.

All application/API/media routes authorize independently. Mutations also validate Origin. Login attempts are persisted and limited to 10 per 15-minute window for the single account. React renders text instead of HTML. Block types, IDs, payloads, and writes are validated. Private responses are marked no-store; no service worker or tracking is installed. Logout revokes the session and clears browser draft storage/cache. Cached drafts are not end-to-end encrypted; use a trusted device. See `docs/SECURITY.md`.

Migrations are versioned and recorded in `schema_migrations`. `001_core.sql` and `003_integrity.sql` run through `npm run db:migrate`. Supabase's storage-specific `002_storage.sql` runs separately in its SQL editor. See `docs/DEPLOYMENT.md` for provisioning, private storage, hosting limits, and two-device release checks.

## Backup and recovery

Settings exports all records and media in an authenticated AES-256-GCM archive. The passphrase is derived with scrypt, is never stored, and must contain at least 12 characters. Each archive includes schema version, owner, records, and canonical media-path mapping. Restore validates the manifest, owner, block schema, and parent order, then imports transactionally into an **empty instance with the same owner UUID**. It never overwrites an existing collection. Use a separate environment for recovery verification.

The in-app archive has a 128 MB decoded media limit to bound memory. For larger collections, use PostgreSQL backups plus the entire private storage bucket, with encrypted storage at rest. Locally, stop the application and make an encrypted copy of the entire `DATA_DIR` together with securely retained owner configuration. Do not copy a live PGlite directory. Test restores periodically. Automated backup scheduling is intentionally outside v1 scope.

## Scope and release status

The implementation covers Phases 0–4 locally. Hosting/domain and real owner profile data remain owner decisions. No public deployment, real Supabase project, or two-device hosted check is claimed. The proposal's final release gate requires those external checks. Phase 5 (PWA, nostalgia/archive calendar, advanced offline sync) is not implemented.

The Markdown specification in this repository was extracted in full from the supplied Word document because no original Markdown file existed. It is the product specification, not a claim of deployment or verification.
