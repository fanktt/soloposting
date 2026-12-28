# Solo Posting

A browser extension for posting to Mastodon from a distraction-free side panel.

Built with [WXT](https://wxt.dev/) + Vue 3. Supports Chrome and Firefox.

---

## Features

### Composing

- **Distraction-free editor** — invisible textarea with no border or background; content is the focus
- **Auto-resize** — textarea grows and shrinks with content, including during IME composition
- **Auto-focus** — textarea is focused when the panel opens
- **Character limit** — fetched from the instance (`/api/v2/instance`, falls back to `/api/v1/instance`, defaults to 500); count shown as remaining characters, goes negative when exceeded
- **Post disabled when over limit** — Post button is disabled and char count is shown immediately when text exceeds the limit
- **IME-aware** — the editor leaves text alone during IME composition and updates once composition commits
- **Image attachments** — paste up to 4 images (JPEG, PNG, GIF, WebP, HEIC, HEIF, AVIF) into the editor; size and type limits come from the instance. Each image needs alt text, edited in the attachment strip. Turn on media upload in Settings; it needs the `write:media` scope, so older logins are asked to reauthorize

### Options

- **Language** — select post language (14 languages supported); defaults to browser language
- **Visibility** — Public / Unlisted / Followers / Direct
- **Quote policy** — Anyone / Followers / Nobody (Mastodon 4.3+); auto-set to Nobody when visibility is Followers-only
- **Persisted options** — last-used language, visibility, quote policy, and options panel state are restored on reopen

### Share from browser

- **Context menu** — right-click any page and select "Share with Solo Posting" to insert the page title and URL into the textarea; with text selected, the selection is appended as a markdown quote. Opens the side panel automatically

### Settings

- **Mastodon OAuth** — connects to any Mastodon-compatible instance via OAuth 2.0
- **Account display** — shows avatar, display name, and `@username@instance` in settings
- **Logout** — revokes token on the server and clears local storage

---

## Browser support

| Browser | Notes                                                                |
| ------- | -------------------------------------------------------------------- |
| Chrome  | Side panel opens on extension icon click                             |
| Firefox | Sidebar via `sidebar_action`; stable extension ID required for OAuth |

---

## Development

### Prerequisites

- [Node.js](https://nodejs.org/) 22.13 or later (22.x, 24.x, or 26+)
- [pnpm](https://pnpm.io/) 12; run `corepack enable` to use the version pinned in `package.json`

### Commands

```bash
pnpm install
pnpm run dev            # Chrome (HMR, reload with Alt+R)
pnpm run dev:firefox    # Firefox
pnpm run build          # Production build (Chrome)
pnpm run build:firefox  # Production build (Firefox)
pnpm run compile        # TypeScript type check
pnpm test               # Unit tests (Vitest)
```

### Load a build in your browser

**Chrome:** run `pnpm run build`, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and select the `.output/chrome-mv3` folder.

**Firefox:** run `pnpm run build:firefox`, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…**, and select `.output/firefox-mv2/manifest.json`. Firefox removes temporary add-ons when it restarts.

---

## License

Licensed under either of

- Apache License, Version 2.0 ([LICENSE-APACHE](LICENSE-APACHE))
- MIT license ([LICENSE-MIT](LICENSE-MIT))

at your option.

Unless you explicitly state otherwise, any contribution you intentionally submit for inclusion in this project, as defined in the Apache-2.0 license, is dual licensed as above, without any additional terms or conditions.

---

## Credits

Icon: "Saxophone" by [OpenMoji](https://openmoji.org), licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
