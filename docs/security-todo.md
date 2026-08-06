# Security TODO

Remaining items from the 2026-03-25 security assessment.

## Low

- **Token revocation failure is silent** — `logout()` swallows revocation errors. Consider showing a non-blocking warning if revocation fails, so the user knows the token may still be active on the server.
- **No per-instance storage isolation** — Currently only one account is supported, so not an issue. If multi-account support is added, credentials should be keyed by instance URL.
- **Upgrade encryption key to session storage** — The AES-256-GCM key is currently stored alongside encrypted data in `browser.storage.local` (scheme B). For stronger protection, move the key to `browser.storage.session` (scheme A) at the cost of requiring re-auth on browser restart.

## Done / obsolete (kept for history)

- ~~**Storage change handler lacks type validation**~~ — Done: `isPendingInsert()` in `services/pendingInsertService.ts` guards load + storage-change paths.
- ~~**Avatar SVG XSS — add `crossorigin="anonymous"` to the avatar `<img>`**~~ — Won't do: the vector doesn't exist (SVG loaded via `<img>` runs in image context — scripts never execute and external resources never load, same in the extension's side panel), and `crossorigin="anonymous"` switches the load to CORS mode, which would hide avatars on instances whose object storage sends no `Access-Control-Allow-Origin` header.
