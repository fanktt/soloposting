# Security TODO

Remaining items from the 2026-03-25 security assessment.

## Medium

- **Storage change handler lacks type validation** — `handleStorageChange` in PostView casts `pendingInsert` as `{ title, url }` without runtime validation. Add a guard to verify the shape before using.
- **Avatar SVG XSS** — Avatar URL from Mastodon instance loaded via `<img>` tag (mitigated, scripts won't execute). Consider adding `crossorigin="anonymous"` to the `<img>` tag as an extra layer.

## Low

- **Token revocation failure is silent** — `logout()` swallows revocation errors. Consider showing a non-blocking warning if revocation fails, so the user knows the token may still be active on the server.
- **No per-instance storage isolation** — Currently only one account is supported, so not an issue. If multi-account support is added, credentials should be keyed by instance URL.
- **Upgrade encryption key to session storage** — The AES-256-GCM key is currently stored alongside encrypted data in `browser.storage.local` (scheme B). For stronger protection, move the key to `browser.storage.session` (scheme A) at the cost of requiring re-auth on browser restart.
