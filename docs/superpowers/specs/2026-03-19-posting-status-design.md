# Posting Status — Design Spec

**Date:** 2026-03-19
**Status:** Approved
**Scope:** Compose and post Mastodon statuses from the side panel, with language/visibility/quote-policy options and a recent statuses list.

---

## Overview

The PostView (currently a placeholder) becomes a functional posting UI. Users can compose a status with language, visibility, and quote-policy options, post it, and see their 5 most recent statuses with links to open them in a new tab. A gear icon navigates to Settings.

---

## Architecture

### New file

**`services/postingService.ts`** — all Mastodon posting API calls. Called directly from PostView (no background routing needed — plain `fetch()`, not a privileged browser API).

Two exported functions:

- `postStatus(params)` → `POST /api/v1/statuses`
- `fetchRecentStatuses(accountId, accessToken, instanceUrl)` → `GET /api/v1/accounts/:id/statuses?limit=5`

Both functions receive credentials from the caller (PostView reads them via `getStoredAuth()`). `accountId` is `storedAuth.account.id` — the numeric Mastodon account ID stored during OAuth, not the username.

### Modified files

**`entrypoints/sidepanel/views/PostView.vue`** — replaces the placeholder. Owns all UI state: compose form, options, submission, and list.

**`entrypoints/sidepanel/App.vue`** — the existing PostView binding has no `@navigate` listener. Add `@navigate="navigate"` to the PostView element so gear-icon navigation works. The `navigate()` function already handles all view names; no other changes needed.

---

## PostView Layout

Single scrollable page. Top to bottom:

1. Top bar (gear icon)
2. Compose form (textarea + options chips + post button)
3. Divider
4. Recent statuses list

---

## Compose Form

### Top bar

- Title: "Post"
- Gear icon (⚙) top-right → emits `navigate` with `'settings'`

### Textarea

- Large: ~120px tall minimum
- Placeholder: `"What's on your mind?"`
- 500 character limit
- Live character counter shown below-right of textarea (remaining chars)

### Options chips

Three tappable chips in a row. Each tap cycles to the next option. No modal or dropdown.

| Chip         | Options                                                                                  | Default                                                         | API field    |
| ------------ | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------ |
| Language     | Common BCP-47 codes (en, fr, de, es, ja, zh-CN, zh-TW, zh-HK, zh-SG, pt, ar, ko, it, ru) | `navigator.language` matched against the list (fallback `"en"`) | `language`   |
| Visibility   | `public` → `unlisted` → `private` → `direct`                                             | `public`                                                        | `visibility` |
| Quote policy | `Anyone` → `Followers` → `Nobody`                                                        | `Anyone`                                                        | See note     |

**Quote policy note:** Mastodon 4.3+ feature. Sent as a parameter on `POST /api/v1/statuses` — exact parameter name to be confirmed against Mastodon API docs during implementation. If the initial post request (with the quote-policy field included) returns any non-2xx response, the request is retried once without the quote-policy field. If the retry also fails, show the error inline. Always shown in the UI regardless of instance version.

**Chip display:** Each chip shows an icon and the current value label. Example: `🌐 English`, `🌍 Public`, `💬 Anyone`.

### Post button and error

- Aligned to the right, below the options chips
- Disabled when textarea is empty or while submitting
- Inline error message shown below the chips row on failure; cleared on next submit attempt

---

## Statuses List

### Section header

Label: "Recent posts"

### Data fetching

- Fetched on PostView mount via `GET /api/v1/accounts/:id/statuses?limit=5`
- Uses stored `accessToken` and `account.id` from `getStoredAuth()`
- Refreshes automatically after a successful post
- No pagination — last 5 only

### Each status item

- Truncated status text: 2 lines max, ellipsis overflow
- HTML stripped from `content` field before display (Mastodon returns HTML)
- **↗** link opens `url` field in a new tab (`target="_blank"`)

### Error handling

- While loading: subtle loading indicator (e.g. reduced opacity placeholder rows)
- On fetch error: list stays empty, no error shown to the user (silent fail)

---

## API

### POST /api/v1/statuses

Request body (JSON):

```ts
{
  status: string // post text
  language: string // BCP-47 code, e.g. "en"
  visibility: 'public' | 'unlisted' | 'private' | 'direct'
  // quote policy field — name TBD, conditionally included
}
```

Authorization: `Bearer <accessToken>`

Success: `200 OK` with status object. Optimistically prepend to the list using the local compose text as the display text and the `url` field from the response for the ↗ link. Then refresh the list from the API.

Failure: any non-2xx response → show error message inline. If the request included a quote-policy field, retry once without it before showing the error (see Quote policy note above).

### GET /api/v1/accounts/:id/statuses?limit=5

Authorization: `Bearer <accessToken>`

Returns array of status objects. Relevant fields:

- `content` — HTML string, must be stripped to plain text
- `url` — canonical URL for the ↗ link

---

## Navigation

PostView is reached from SettingsView via the existing "✦ Start Posting" button. The gear icon in PostView navigates back to SettingsView. Both routes are already handled by `App.vue`'s `navigate()` function.

---

## Out of Scope

- Content warnings (`spoiler_text`)
- Media attachments
- Polls
- Scheduled posts
- Editing posted statuses
- Infinite scroll / pagination beyond 5 statuses
- Per-language keyboard or input method switching
