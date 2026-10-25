# Verification evidence

Verified locally on 2026-10-25, using Windows, Node.js 24.21.0, Next.js 16.4.3, and persistent PGlite PostgreSQL. The initial workspace was empty. No hosted deployment is claimed.

| Check                                     | Result                                                                                                                          |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `npm run typecheck`                       | Passed                                                                                                                          |
| `npm run lint`                            | Passed, no findings                                                                                                             |
| `npm test`                                | 24 tests passed                                                                                                                 |
| `npm run test:e2e`                        | 12 tests passed: 6 desktop Chromium and 6 mobile WebKit                                                                         |
| Targeted responsive regression            | 2 additional runs passed, one per browser, including 320 px width                                                               |
| `npm run build`                           | Production build passed with no build warnings                                                                                  |
| `npm audit`                               | 0 known vulnerabilities reported                                                                                                |
| Production runtime smoke                  | Owner login, feed, branch Network view, private no-store API response, 320 px layout, and logout passed; no browser page errors |
| Client bundle and deployment trace review | No server secret variable names found in client chunks; local data and `.env.local` excluded from traced server output          |
| Git exclusions                            | `.env.local` and `.data/owner-password.txt` confirmed ignored                                                                   |

## Tests actually exercised

The database suite runs real PostgreSQL statements and RLS policies. It verifies denied reads/writes for another UID and missing claims; password hashing; rejected cross-origin requests; hidden-branch search; draft exclusion; chronological pagination; immutable roots and parents; deletion tombstones; revision conflicts; idempotent publication; independent likes/bookmarks/tags; media reference validation; actual H.264 probing; image sniffing/derivatives; safe cleanup of aged unreferenced assets; and encrypted archive authentication.

Backup verification exports a populated database and private media, creates another empty database directory, restores the archive, compares post IDs/order, and reads restored media bytes. It also rejects a second restore into the now-populated instance. This is a real restore test rather than a mocked serializer check.

Each browser project exercises ordered text/media blocks through publish and edit; server draft access from another browser context; offline edits and reconnect; visible conflicts with preservation as a separate draft; verified video upload and HTTP range reads; anonymous page/API/original/thumbnail denial; persisted posts, replies, likes and bookmark tags; hidden branch search; all three graph modes; theme persistence; logout; and five-image +1 overlay with second-index viewer, navigation and Escape.

Visual inspection covered desktop 1440 px and mobile 320/390 px. A 320 px overflow in post action spacing was found, fixed, and retested. The tag-editor refresh lifecycle and media block positioning were also corrected before the final passing checks. Native dialogs provide focus containment and restore focus; media controls include keyboard navigation, close, swipe, zoom and authenticated download.

Raw local logs and screenshots are retained under ignored `.data/` for this workspace: `domain.log`, `e2e-all.log`, `e2e-responsive.log`, `build.log`, `lint.log`, `typecheck.log`, `audit.json`, and the desktop/mobile screenshots. Screenshots may include local user content and are not deployment assets.

## Interface revision

The minimalist interface revision passed production build (including TypeScript), lint, and all 14 browser tests (7 Chromium and 7 mobile WebKit). Checks now include the password-only login, local Bootstrap icon font loading, removal of decorative panels, 320 px layout, and reduced-motion behavior. Desktop and mobile screenshots were visually inspected. Testing exposed a pre-hydration form submission race: input is now disabled until the client is ready, and the form explicitly uses POST to prevent password values appearing in a URL. Supabase owner identity is resolved server-side for password-only login; the live provider still needs deployment verification.

Logs: `.data/restyle-build-final.log`, `.data/restyle-lint-final.log`, `.data/restyle-e2e-final.log`.

## Checks still needed before a hosted private release

### Input, composer, bookmarks, and navigation follow-up

Plain input focus, expanding/shrinking textareas, URL-backed bookmark filters, unused-tag filtering, and native links from post text to detail were checked on desktop Chromium and mobile WebKit. The 320 px bookmark screen was visually inspected with long tags. Build, lint, TypeScript, and all 24 database tests passed. The expanded browser suite initially passed 14/16 cases; the two failures were test synchronization issues (focusing the intentionally disabled pre-hydration password field and navigating away before a tag URL change completed). After waiting for the actual enabled/navigation states, all four targeted interaction runs passed across both browsers. Logs are `.data/interaction-*.log`.

### Hosted release checks

- Apply migrations and validate owner/non-owner/anonymous access on the actual Supabase project, including Storage REST access. Local tests execute the database RLS but cannot prove provider settings or the live bucket policy.
- Configure HTTPS hosting, origin, body-size/time limits, no-store proxy behavior, production credentials and disabled public signup.
- Repeat the flows on an actual laptop and phone against that hosted origin. Playwright mobile WebKit is browser emulation on Windows, not a physical iPhone.
- Test backup/restore with the chosen provider and a representative real collection. In-app archives cap decoded media at 128 MB; use encrypted database/storage backups beyond that.
- Schedule backups and maintain native media tooling according to the owner's deployment choices. Optional MFA and full offline synchronization are not implemented.

See `DEPLOYMENT.md` and `SECURITY.md` for the exact operational steps and limits. These external release gates remain open because no Supabase project or hosting credentials were supplied.
