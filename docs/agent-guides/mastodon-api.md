# Mastodon API and credential handling

- Authentication uses OAuth 2.0 and is implemented in `services/authService.ts`.
- Encrypt the instance URL and access token with AES-GCM through `services/cryptoService.ts` before writing credentials to `browser.storage.local`.
- Post statuses with `POST https://<instance>/api/v1/statuses`; the implementation lives in `services/postingService.ts`.
- Preserve the existing encrypted-storage boundary when changing authentication, settings, or posting code; do not introduce plaintext credential persistence.
