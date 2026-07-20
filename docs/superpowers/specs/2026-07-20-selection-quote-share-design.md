# Selection Quote Share — Design Spec

Date: 2026-07-20
Status: Approved (pending spec review)

## Goal

Extend the existing "Share with Solo Posting" context menu so that right-clicking with text selected on a page inserts the selected text as a markdown blockquote, appended after the page title and URL with one blank line in between.

## Requirements

- **Single menu item, two contexts.** The existing "Share with Solo Posting" item appears for both plain page right-clicks (current behavior, unchanged) and selection right-clicks (`contexts: ['page', 'selection']`).
- **Quote format.** With a selection, the inserted snippet is:

  ```
  Page Title
  https://example.com/page

  > selected line one
  > selected line two
  ```

  - The selected text as a whole is trimmed of leading/trailing whitespace; individual lines are kept as-is (not trimmed) to preserve the selection's content.
  - Each non-empty line is prefixed with `> `; lines that are empty (whitespace-only) inside the selection stay as a **truly blank line** (no `>`) so paragraph breaks between selected paragraphs render as a blank line in the textarea.
  - A selection that trims to empty falls back to the current title + URL behavior.
  - No title (edge case) keeps the current behavior: the first block is just the URL.
- **No length cap on the selection.** Over-long quotes are caught by the existing character-limit mechanism (post button disabled when over).

## Architecture

| Unit | Role |
| --- | --- |
| `services/pendingInsertService.ts` (edit) | `PendingInsert` gains `quote?: string` (raw, unformatted selection text). `isPendingInsert()` updated: `title`/`url` must be strings; `quote`, when present, must be a string (old stored data without `quote` still passes). New pure function `buildShareSnippet(title, url, quote?): string` — trims the quote, formats non-empty lines as `> line` and empty/whitespace-only lines as a truly blank line (no `>`), and joins the quote block after `title\nurl` with a blank line. Empty-after-trim quote returns the current `title\nurl` (or bare `url`) format. |
| `entrypoints/background.ts` (edit) | Context menu `contexts` becomes `['page', 'selection']` (`page` alone does not cover selection right-clicks; same semantics on Firefox). `onClicked` stores `quote: info.selectionText ?? ''` alongside `title`/`url` in `pendingInsert`. Side-panel/sidebar opening unchanged. |
| `entrypoints/sidepanel/views/PostView.vue` (edit) | `insertPageLink(title, url, quote?)` delegates snippet assembly to `buildShareSnippet` and keeps delegating the append to `HighlightedTextarea.appendBlock` (IME-safe, cursor placement). Both consumption paths (storage change handler, `loadOptions`) pass `pending.quote` through. |

## Data flow

1. User selects text on a page → right-click → "Share with Solo Posting".
2. Background `onClicked`: `info.selectionText` holds the raw selection; store `{ title, url, quote }` in `browser.storage.local` under `pendingInsert`; open the side panel/sidebar (unchanged).
3. Side panel (already open → storage change handler; newly opened → `loadOptions`): validate with `isPendingInsert`, call `insertPageLink(title, url, quote)`, remove `pendingInsert` from storage (unchanged).
4. `buildShareSnippet` assembles the final block; `appendBlock` inserts it at the cursor (unchanged).

## Error handling

- Whitespace-only or missing selection → `buildShareSnippet` treats it as no quote; title + URL inserted as today.
- Legacy `pendingInsert` data without a `quote` field → guard passes, behavior unchanged.
- Malformed stored data (e.g. `quote` not a string) → guard rejects, nothing inserted, key removed (existing behavior for invalid data).

## Testing

Per repo convention: pure logic in Vitest, browser APIs manual.

- `services/__tests__/pendingInsertService.test.ts` (extend):
  - `isPendingInsert`: passes without `quote`; passes with string `quote`; rejects non-string `quote`.
  - `buildShareSnippet`: title + url; missing title → bare url; single-line quote; multi-line quote; quote containing blank lines (truly blank, no `>`); whitespace-only quote → falls back; quote trimming.
- Manual (Chrome + Firefox): select text → right-click share → quote inserted after title/url with blank line; plain page right-click unchanged; panel already open vs. freshly opened.
