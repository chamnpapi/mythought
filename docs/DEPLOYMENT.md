# Private deployment

Use a Node.js host that supports long-running Node processes and request bodies above 100 MB, plus Supabase PostgreSQL, Auth, and private Storage. A static host is insufficient. Some serverless providers have small body limits; do not deploy the current server-mediated uploader there without a validated upload gateway. Keep the app private until the checks below pass.

1. Create a Supabase project. Disable public user signup in Authentication settings. Provision exactly one owner manually. Record its UID in `OWNER_ID`; do not put it or service credentials in browser configuration.
2. Configure server environment from `.env.example`: `APP_MODE=supabase`, exact HTTPS `APP_ORIGIN`, owner UUID, PostgreSQL URL (TLS), Supabase URL/anon key/service key. Use a dedicated deployment secret manager. Local password variables and `.data` must not be deployed.
3. Run `npm ci` and `npm run db:migrate` with the production database URL. The command provisions `private.owner` and refuses to silently switch an existing database to another owner.
4. Execute `migrations/002_storage.sql` in Supabase SQL editor. Verify `thought-media` is private. It grants only owner-scoped object reads; browser upload policies are deliberately absent, so content checks cannot be bypassed by uploading directly. Server storage operations authorize the app session first.
5. Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e`, and `npm run build` before releasing. Start with `next start --hostname 0.0.0.0` behind an HTTPS reverse proxy. Configure a 101 MB upload body limit, request timeout, and a lower default JSON body limit. Restrict ingress to HTTPS.
6. Set strict private/no-store caching on the reverse proxy too. Never cache API, media, RSC, or application responses. Add HSTS at the HTTPS proxy. Avoid request-body logging and query/body capture in observability tools.
7. Confirm anonymous requests to pages, JSON, original media and thumbnails are denied. Create a temporary non-owner test identity through admin only and prove sign-in is rejected. With a non-owner JWT, query every table and Storage directly; require zero records/no access. Delete the temporary identity after the check.
8. Verify owner sign-in on a laptop and phone. Create a server draft on device A and open it on B. Edit the same revision on both and verify a visible conflict. Test 5-photo publication, 60-second H.264 video upload/playback, hidden branch search, all graph modes, bookmark tags, logout, and dark preference across devices.
9. Export an encrypted archive, restore into a separate empty environment using the same owner ID, and compare posts, branch edges, interactions, profile, and original media. The application tests perform this locally; repeat against your actual provider.
10. Enable encrypted database/storage backups according to your desired cadence. Never place unencrypted exports in third-party storage. Keep the backup passphrase separately.

MFA is optional in the proposal and is not implemented in the custom sign-in flow. If you require Supabase MFA, add the AAL2 challenge flow and enforce it before issuing app sessions. Disabling an owner in Supabase does not immediately revoke existing app sessions; revoke `private.sessions` during an emergency. Session lifetime is 12 hours with no refresh token retained.

For production performance, enable `pg_trgm` and add a GIN trigram index on `posts.search_text` if the collection grows. The current literal substring search deliberately handles punctuation and emoji; the portable full-text index is available for future query tuning. Graphs load in bounded batches. Monitor resource use for large media/archives; byte-range responses currently read an original into server memory.

No hosting/domain has been chosen and no credentials have been supplied in this session. These steps are release gates, not completed deployment claims.
