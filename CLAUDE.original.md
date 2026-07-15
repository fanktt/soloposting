# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A browser extension built with [WXT](https://wxt.dev/) + Vue 3 that lets users post statuses to Mastodon (fediverse) from a side panel inside the browser.

## Package Manager

This project uses **pnpm**. Do not use `npm install` — it will fail with a cryptic null error due to pnpm's symlink store. Use `pnpm add` / `pnpm install` instead.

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

> During development, the extension reloads with Alt+R (bound via WXT's dev command).

## Architecture

This is a **Manifest V3** extension. WXT auto-generates the manifest from file conventions — no `manifest.json` to edit directly; configure via `wxt.config.ts`.

### Entrypoints (`entrypoints/`)

WXT uses a file-based entrypoint system:

| File                        | Role                                                   |
| --------------------------- | ------------------------------------------------------ |
| `entrypoints/sidepanel/`    | Side panel (Vue 3 app) — opens on extension icon click |
| `entrypoints/background.ts` | MV3 service worker                                     |
| `entrypoints/content.ts`    | Content script injected into pages                     |

Each entrypoint exports a `defineBackground()`, `defineContentScript()`, etc. call, or for popup/sidepanel, contains an `index.html` + `main.ts` Vue app.

## ESLint

This project uses [`@antfu/eslint-config`](https://github.com/antfu/eslint-config) with Vue and formatter support. Run `pnpm lint` to check.

Key rules to keep in mind:
- Regexes must be declared at **module scope** (`e18e/prefer-static-regex`) — do not define them inline inside functions
- Arrow function bodies with multiple statements must be **multi-line** (`style/max-statements-per-line`)
- The `docs/` directory is excluded from linting (markdown plan files contain JSON code blocks that trip the parser)

### Key conventions

- **Path alias `@/`** resolves to the project root (set in `.wxt/tsconfig.json`)
- Shared Vue components live in `components/`
- Static assets in `public/` are copied as-is; `assets/` are processed by the bundler
- WXT generates `.wxt/` (gitignored) — run `pnpm run postinstall` (`wxt prepare`) after cloning

### Adding a side panel

WXT supports side panels as an entrypoint. Create `entrypoints/sidepanel/index.html` + `main.ts` and register it in `wxt.config.ts` under the manifest options.

### Cross-browser compatibility

All features must work on **both Chrome and Firefox**. Key differences to keep in mind:

- `browser.sidePanel` is Chrome-only — use optional chaining (`browser.sidePanel?.`) and handle Firefox via `browser.sidebarAction` where needed
- `sidePanel` permission is Chrome-only — in `wxt.config.ts`, the `manifest` option is a function that conditionally includes it only for non-Firefox builds
- Firefox requires a stable extension ID (`browser_specific_settings.gecko.id`) for `browser.identity.launchWebAuthFlow` to produce a consistent OAuth redirect URL
- WXT automatically converts the `sidepanel` entrypoint to `sidebar_action` for Firefox builds — no extra entrypoint needed
- Avoid Chrome-specific APIs without guards; prefer the cross-browser `browser.*` polyfill over `chrome.*`

### Mastodon API

The Mastodon REST API is used for posting. Authentication uses OAuth 2.0 — the extension will need to store the instance URL and access token (use `browser.storage.local` or WXT's `storage` module). Posting a status is a `POST` to `https://<instance>/api/v1/statuses`.
