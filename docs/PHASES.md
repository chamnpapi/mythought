# Implementation phases

The original directory was empty and was not a Git repository. The attached Word proposal was extracted to `my_thought_proposal_codex.md` and read in full before scaffolding. The repository now contains a Next.js App Router/TypeScript application. The supplied AGENTS.md Next.js guidance is retained.

| Phase              | Delivered                                                                                                                                                                                  | Verification                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| 0 Foundation       | Next.js, TypeScript, lint/test scripts, environment template, local PostgreSQL adapter, Supabase adapter, owner-only sessions, RLS, private storage migration, local provisioning/seed     | Real RLS denial tests and anonymous page/API/media browser tests; hosted Supabase checks require credentials   |
| 1 Core social      | Responsive navigation, light-first theme, profile, chronological feed, versioned blocks, post details/edit/tombstones, replies, likes, published-text search                               | Database tests and desktop/mobile browser flows, refresh persistence                                           |
| 2 Media and drafts | Verified images/H.264 MP4, private derivatives, grid/+N, fullscreen viewer, progress/retry/cancel, server autosave, IndexedDB fallback, explicit revision conflicts, orphan cleanup        | Five-image and video browser flows, separate browser sessions, offline recovery, actual FFprobe, cleanup tests |
| 3 MyBranches       | Immutable parent/root structure, hidden-by-default branch creation, visibility changes preserving dates, Tree/Network/Conversation, reference edges, deep links, preserved deleted parents | Tree integrity, search/feed visibility tests, same selected branch across all three browser views              |
| 4 Hardening        | Tagged bookmarks, profile tabs, encrypted backup/export/empty-instance restore, accessibility controls, security headers, documented deployment and limits                                 | Real separate-database restore including media; typecheck/lint/build; browser and authorization suite          |

## External release gates

The application is runnable locally. A private hosted release still requires provisioned Supabase credentials, disabled public signup, applying and checking the private Storage policy, an HTTPS hosting target, testing the PostgreSQL/Supabase adapter with real provider credentials, and a laptop/phone check against that hosted origin. None of these external steps is represented as already completed.

Phase 5 remains outside scope: installable PWA, history, nostalgia/calendar, and advanced offline synchronization. The current implementation does not claim end-to-end encryption, comprehensive offline availability, or unlimited in-memory archives.
