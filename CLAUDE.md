# CLAUDE.md

Guidance for Claude Code when working in this repo.

## Project Overview

Browser extension (WXT + Vue 3) — post statuses to Mastodon (fediverse) from browser side panel.

## Package Manager

Use **pnpm**. Never `npm install` — fails with cryptic null error (pnpm symlink store). Use `pnpm add` / `pnpm install`.

## Commands

```bash
pnpm run dev            # Start dev server (Chrome, with HMR)
pnpm run dev:firefox    # Start dev server (Firefox)
pnpm run build          # Production build for Chrome
pnpm run build:firefox  # Production build for Firefox
pnpm run zip            # Build + zip for Chrome Web Store
pnpm run zip:firefox    # Build + zip for Firefox Add-ons
pnpm run compile        # TypeScript type check (vue-tsc, no emit)
pnpm test               # Run Vitest unit tests (pure logic only; browser APIs tested manually)
pnpm lint               # Run ESLint (must pass before merging)
```

> Dev: extension reloads with Alt+R (WXT dev command).

## Architecture

**Manifest V3** extension. WXT auto-generates manifest from file conventions — no `manifest.json`; configure via `wxt.config.ts`.

### Entrypoints (`entrypoints/`)

File-based entrypoint system:

| File                        | Role                                                   |
| --------------------------- | ------------------------------------------------------ |
| `entrypoints/sidepanel/`    | Side panel (Vue 3 app) — opens on extension icon click |
| `entrypoints/background.ts` | MV3 service worker                                     |

Each entrypoint exports `defineBackground()`, `defineContentScript()`, etc., or for popup/sidepanel, contains `index.html` + `main.ts` Vue app.

### Directory layout

| Directory      | Role                                                                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `services/`    | Core business logic (framework-free TS): `authService`, `cryptoService`, `postingService`, `editorContentService`, `highlightService`, `pendingInsertService`, `themeService`, `visibilityLockService` |
| `composables/` | Vue composables (e.g. `useTimer`)                                                                                                                 |
| `components/`  | Shared Vue components                                                                                                                             |
| `types/`       | Shared TypeScript types                                                                                                                           |

Unit tests are co-located in `__tests__/` folders next to the code they test.

## ESLint

Uses [`@antfu/eslint-config`](https://github.com/antfu/eslint-config) with Vue + formatter support. Run `pnpm lint`.

Key rules:
- Regexes declared at **module scope** (`e18e/prefer-static-regex`) — not inline inside functions
- Arrow function bodies with multiple statements must be **multi-line** (`style/max-statements-per-line`)
- `docs/` excluded from linting (markdown plan files have JSON code blocks that trip parser)

### Key conventions

- **Path alias `@/`** resolves to project root (set in `.wxt/tsconfig.json`)
- Static assets in `public/` copied as-is; `assets/` processed by bundler
- WXT generates `.wxt/` (gitignored) — run `pnpm run postinstall` (`wxt prepare`) after cloning

### Cross-browser compatibility

All features must work on **both Chrome and Firefox**:

- `browser.sidePanel` Chrome-only — use optional chaining (`browser.sidePanel?.`), handle Firefox via `browser.sidebarAction`
- `sidePanel` permission Chrome-only — in `wxt.config.ts`, `manifest` is a function that conditionally includes it for non-Firefox builds
- Firefox needs stable extension ID (`browser_specific_settings.gecko.id`) for `browser.identity.launchWebAuthFlow` to produce consistent OAuth redirect URL
- WXT auto-converts `sidepanel` entrypoint to `sidebar_action` for Firefox — no extra entrypoint needed
- Avoid Chrome-specific APIs without guards; prefer `browser.*` polyfill over `chrome.*`

### Mastodon API

Mastodon REST API for posting. Auth via OAuth 2.0 — handled by `services/authService.ts`; credentials (instance URL + access token) are AES-GCM encrypted via `services/cryptoService.ts` before being written to `browser.storage.local`. Post status: `POST` to `https://<instance>/api/v1/statuses` (see `services/postingService.ts`).
