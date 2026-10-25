# Security model and operational boundaries

This is access-controlled private storage, not end-to-end encryption. The server/database operator can read plaintext thoughts. Export archives are separately encrypted with a passphrase.

## Enforcement

- A singleton owner record in a private database schema controls `is_owner()`. A valid session whose UID differs from configured `OWNER_ID` is rejected. There is no signup API.
- Session tokens are 256 random bits. Only SHA-256 digests are stored. Cookies are HttpOnly, SameSite=Strict, and Secure on HTTPS. Logout revokes the token and clears cache/storage.
- Data queries execute with `SET LOCAL ROLE authenticated` and the owner's claim, on one transaction-bound connection. RLS defaults to deny. Public tables and join-table policies check owner relationships. Additional triggers reject invalid relationships and reparenting. Private operational tables have RLS and no browser grants.
- Every API and media handler checks the session; pages check it before rendering. Mutations require the configured Origin. Client navigation is not a security boundary.
- Login throttling persists in the database and survives restarts. Its single-account window intentionally trades availability for resistance to password guessing. Put edge rate limits in front of public production ingress too.
- JSON blocks use a versioned whitelist. No raw HTML rendering, SVG uploads, executable attachments, external analytics, remote image proxies, or social widgets are used.
- Media is MIME-sniffed and decoded/probed; randomized paths live outside public assets. Size, resolution, duration, item count and total quota are enforced server-side. Images strip EXIF during re-encoding. Video metadata is retained in the original; avoid attaching videos with sensitive embedded metadata.
- Uploads have progress, cancellation and retry in the UI. Successfully uploaded but unattached assets are eligible for cleanup after 24 hours. Registered draft/profile attachments are preserved. An exceptional process crash between object write and database commit may require storage-level orphan reconciliation; do not delete objects solely by filename without checking database references and age.
- Response headers prohibit shared caching. The application stores no permanent public media URL. No service key is referenced by client components. `SUPABASE_SERVICE_ROLE_KEY` bypasses RLS and is used only after server authorization for private storage.

## Drafts and shared devices

IndexedDB contains temporary, unencrypted local copies for network failure recovery. It is not full offline synchronization. Logout clears it. Closing a browser without logging out does not securely erase it. A malicious extension or someone with the unlocked local browser profile could read it. Avoid shared devices or sign out before leaving. Server drafts remain private and synchronized online. Changes are revision-checked; conflicts display both versions and never silently overwrite.

## Backups and restore

Archive encryption uses AES-256-GCM with a random salt/nonce and scrypt-derived key. Restore authenticates before parsing, validates the owner, content version, manifest paths and graph, and uses a database transaction. Only an empty instance accepts restoration. Passphrases are not saved or logged. The in-memory archive size limit is intentional; use encrypted provider/database/storage snapshots for larger datasets.

## Maintenance

Keep Node, Next.js, PostgreSQL, image codecs, FFprobe and dependencies updated. Review `npm audit`, follow upstream security advisories, and repeat the RLS/API/browser suite after updates. The bundled FFprobe binary is an additional native dependency; production hosts should manage and patch native media tooling. Use HTTPS, secure environment variables, and least access to the host filesystem. Do not expose the local PGlite/password adapter publicly.
