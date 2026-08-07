# Development and architecture

## Setup and development

- Run `pnpm run postinstall` (`wxt prepare`) after cloning or when generated WXT types are missing. WXT generates `.wxt/`, which is gitignored.
- `pnpm run dev` starts the Chrome development server with HMR.
- `pnpm run dev:firefox` starts the Firefox development server.
- During development, reload the extension with `Alt+R` as configured by the WXT dev command.

## Build and packaging

- `pnpm run build` creates a production Chrome build.
- `pnpm run build:firefox` creates a production Firefox build.
- `pnpm run zip` builds and packages the Chrome extension for the Chrome Web Store.
- `pnpm run zip:firefox` builds and packages the Firefox extension for Firefox Add-ons.

## WXT architecture

This is a Manifest V3 extension. WXT generates the manifest from file conventions; do not create or edit a `manifest.json`. Configure manifest options in `wxt.config.ts`.

WXT uses file-based entrypoints:

| Path | Role |
| --- | --- |
| `entrypoints/sidepanel/` | Vue 3 side-panel app opened from the extension icon |
| `entrypoints/background.ts` | MV3 service worker |

The side-panel app contains `index.html` and `main.ts`; background entrypoints use WXT entrypoint APIs such as `defineBackground()`.

## Directory roles

| Directory | Role |
| --- | --- |
| `services/` | Framework-free TypeScript business logic and API/storage services |
| `composables/` | Reusable Vue composables |
| `components/` | Shared Vue components |
| `types/` | Shared TypeScript types |
| `public/` | Static assets copied as-is |
| `assets/` | Assets processed by the bundler |
