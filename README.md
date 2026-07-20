# Solo Posting

A browser extension for posting to Mastodon from a distraction-free side panel.

Built with [WXT](https://wxt.dev/) + Vue 3. Supports Chrome and Firefox.

---

## Features

### Composing

- **Distraction-free editor** — invisible textarea with no border or background; content is the focus
- **Auto-resize** — textarea grows and shrinks with content, including during IME composition
- **Auto-focus** — textarea is focused when the panel opens
- **Draft auto-save** — draft is saved on every keystroke and restored on reopen
- **Character limit** — fetched from the instance (`/api/v2/instance`, falls back to `/api/v1/instance`, defaults to 500); count shown as remaining characters, goes negative when exceeded
- **Post disabled when over limit** — Post button is disabled and char count is shown immediately when text exceeds the limit

### UI behaviour

- **Typing-aware UI** — char count, options, and action buttons fade in 800ms after typing stops; hidden while typing and when textarea is empty
- **IME-aware** — resize and idle timer follow native `input` events so they respond during composition; draft saving and char count wait for composition commit
- **Fade transition** — the controls block fades in/out smoothly (0.6s ease)

### Options

- **Language** — select post language (14 languages supported); defaults to browser language
- **Visibility** — Public / Unlisted / Followers / Direct
- **Quote policy** — Anyone / Followers / Nobody (Mastodon 4.3+); auto-set to Nobody when visibility is Followers-only
- **Persisted options** — last-used language, visibility, quote policy, and options panel state are restored on reopen
- **Options hint** — when the options panel is collapsed, current settings shown as subtle text (e.g. `Public · en · Anyone`)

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

```bash
pnpm install
pnpm run dev            # Chrome (HMR, reload with Alt+R)
pnpm run dev:firefox    # Firefox
pnpm run build          # Production build (Chrome)
pnpm run build:firefox  # Production build (Firefox)
pnpm run compile        # TypeScript type check
pnpm test               # Unit tests (Vitest)
```

---

## Credits

Icon: "Saxophone" by [OpenMoji](https://openmoji.org), licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
