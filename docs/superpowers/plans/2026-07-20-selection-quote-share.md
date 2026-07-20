# Selection Quote Share Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Right-clicking with text selected on a page inserts the selection as a markdown blockquote after the page title and URL in the side panel's textarea.

**Architecture:** Extend `pendingInsertService` with an optional `quote` field and a pure `buildShareSnippet` assembler; background context menu covers the `selection` context and stores `info.selectionText`; `PostView` passes the quote through to the assembler. No new files.

**Tech Stack:** WXT + Vue 3 + TypeScript, Vitest, WebExtension `contextMenus` API (browser polyfill).

**Spec:** `docs/superpowers/specs/2026-07-20-selection-quote-share-design.md`

## Global Constraints

- Package manager: **pnpm** only. Never `npm install`.
- ESLint (`@antfu/eslint-config`): regexes at **module scope**; multi-statement arrow bodies **multi-line**. `pnpm lint` must pass.
- Both Chrome and Firefox must work; use `browser.*`, no Chrome-only APIs without guards.
- Path alias `@/` = project root.
- Tests co-located in `__tests__/` next to code; pure logic only in Vitest — browser behavior (context menu, side panel) verified manually on **both** Chrome and Firefox.
- Quote format: the selection **as a whole** is trimmed; individual lines are kept as-is. Non-empty line → `> line`; whitespace-only line → bare `>`. Quote block joins `title\nurl` with exactly one blank line (`\n\n`). Whitespace-only/absent quote → current `title\nurl` (or bare `url` when title is empty) format.
- Single menu item `insert-page-link` covers both contexts: `['page', 'selection']`.

---

### Task 1: `quote` field + `buildShareSnippet` in pendingInsertService

**Files:**
- Modify: `services/pendingInsertService.ts`
- Test: `services/__tests__/pendingInsertService.test.ts`

**Interfaces:**
- Consumes: nothing (first task).
- Produces:
  - `interface PendingInsert { title: string, url: string, quote?: string }`
  - `isPendingInsert(value: unknown): value is PendingInsert` — additionally rejects a present-but-non-string `quote`
  - `buildShareSnippet(title: string, url: string, quote?: string): string` — exported from `services/pendingInsertService.ts`

- [ ] **Step 1: Write the failing tests**

In `services/__tests__/pendingInsertService.test.ts`, change the import line to:

```ts
import { buildShareSnippet, isPendingInsert } from '../pendingInsertService'
```

Add two `it` blocks inside the existing `describe('isPendingInsert', …)`:

```ts
  it('accepts an optional string quote', () => {
    expect(isPendingInsert({ title: 'T', url: 'https://example.com', quote: 'hello' })).toBe(true)
    expect(isPendingInsert({ title: 'T', url: 'https://example.com', quote: '' })).toBe(true)
  })

  it('rejects a non-string quote', () => {
    expect(isPendingInsert({ title: 'T', url: 'https://example.com', quote: 42 })).toBe(false)
    expect(isPendingInsert({ title: 'T', url: 'https://example.com', quote: null })).toBe(false)
  })
```

Append a new describe block at the end of the file:

```ts
describe('buildShareSnippet', () => {
  it('returns title and url without a quote', () => {
    expect(buildShareSnippet('Page Title', 'https://example.com'))
      .toBe('Page Title\nhttps://example.com')
  })

  it('returns bare url when title is empty', () => {
    expect(buildShareSnippet('', 'https://example.com', 'hello'))
      .toBe('https://example.com\n\n> hello')
  })

  it('appends a single-line quote after a blank line', () => {
    expect(buildShareSnippet('Page Title', 'https://example.com', 'hello world'))
      .toBe('Page Title\nhttps://example.com\n\n> hello world')
  })

  it('prefixes every line of a multi-line quote', () => {
    expect(buildShareSnippet('Page Title', 'https://example.com', 'line one\nline two'))
      .toBe('Page Title\nhttps://example.com\n\n> line one\n> line two')
  })

  it('keeps blank lines inside the quote as bare >', () => {
    expect(buildShareSnippet('Page Title', 'https://example.com', 'para one\n\npara two\n   \npara three'))
      .toBe('Page Title\nhttps://example.com\n\n> para one\n>\n> para two\n>\n> para three')
  })

  it('trims leading and trailing whitespace from the quote', () => {
    expect(buildShareSnippet('Page Title', 'https://example.com', '\n  hello world  \n\n'))
      .toBe('Page Title\nhttps://example.com\n\n> hello world')
  })

  it('falls back to title and url for a whitespace-only quote', () => {
    expect(buildShareSnippet('Page Title', 'https://example.com', '   \n  '))
      .toBe('Page Title\nhttps://example.com')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm vitest run services/__tests__/pendingInsertService.test.ts`
Expected: FAIL — `buildShareSnippet` is not a function / not exported (guard "rejects a non-string quote" also fails against the old implementation).

- [ ] **Step 3: Implement**

Replace the entire contents of `services/pendingInsertService.ts` with:

```ts
export interface PendingInsert {
  title: string
  url: string
  quote?: string
}

export function isPendingInsert(value: unknown): value is PendingInsert {
  if (value == null || typeof value !== 'object')
    return false
  const record = value as Record<string, unknown>
  if (typeof record.title !== 'string' || typeof record.url !== 'string')
    return false
  return record.quote === undefined || typeof record.quote === 'string'
}

export function buildShareSnippet(title: string, url: string, quote?: string): string {
  const block = title ? `${title}\n${url}` : url
  const trimmed = quote?.trim() ?? ''
  if (!trimmed)
    return block
  const quotedBlock = trimmed
    .split('\n')
    .map(line => (line.trim() ? `> ${line}` : '>'))
    .join('\n')
  return `${block}\n\n${quotedBlock}`
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run services/__tests__/pendingInsertService.test.ts`
Expected: PASS — all `isPendingInsert` and `buildShareSnippet` tests green.

- [ ] **Step 5: Full suite + typecheck + lint**

Run: `pnpm test && pnpm run compile && pnpm lint`
Expected: all pass, no type errors, no lint errors.

- [ ] **Step 6: Commit**

```bash
git add services/pendingInsertService.ts services/__tests__/pendingInsertService.test.ts
git commit -m "feat: add quote field and buildShareSnippet to pendingInsertService"
```

---

### Task 2: Background context menu covers text selections

**Files:**
- Modify: `entrypoints/background.ts:13` (contexts) and `entrypoints/background.ts:22-24` (onClicked payload)

**Interfaces:**
- Consumes: `PendingInsert.quote` from Task 1.
- Produces: storage write `browser.storage.local.set({ pendingInsert: { title, url, quote } })` where `quote` is `info.selectionText ?? ''` (always a string).

- [ ] **Step 1: Add the `selection` context**

In `entrypoints/background.ts`, change the `contextMenus.create` call to:

```ts
    browser.contextMenus.create({
      id: 'insert-page-link',
      title: 'Share with Solo Posting',
      contexts: ['page', 'selection'],
    })
```

(`page` alone does not cover selection right-clicks; without `'selection'` the item disappears when text is selected.)

- [ ] **Step 2: Store the selected text**

In the `browser.contextMenus.onClicked.addListener` callback, change the payload construction to:

```ts
    const title = tab?.title ?? ''
    const url = info.pageUrl ?? tab?.url ?? ''
    const quote = info.selectionText ?? ''
    browser.storage.local.set({ pendingInsert: { title, url, quote } })
```

Nothing else in the listener changes (side-panel/sidebar opening stays as-is).

- [ ] **Step 3: Typecheck + lint**

Run: `pnpm run compile && pnpm lint`
Expected: pass, no errors.

- [ ] **Step 4: Manual smoke check (Chrome)**

Run: `pnpm run dev`, then in the spawned browser: select text on any web page and right-click.
Expected: "Share with Solo Posting" appears in the context menu (previously it did not when text was selected). Clicking it opens the side panel; insertion is verified end-to-end in Task 3.

- [ ] **Step 5: Commit**

```bash
git add entrypoints/background.ts
git commit -m "feat: show share menu on text selection and store selection as quote"
```

---

### Task 3: PostView inserts the quote block

**Files:**
- Modify: `entrypoints/sidepanel/views/PostView.vue:15` (import), `:185-190` (`insertPageLink`), `:216` and `:270` (call sites)
- Modify: `README.md:36` (feature description)

**Interfaces:**
- Consumes: `buildShareSnippet(title, url, quote?)` and `PendingInsert.quote` from Task 1; `pendingInsert` storage payload from Task 2.
- Produces: nothing new (terminal task). `HighlightedTextarea.appendBlock(snippet: string)` is unchanged and already exposed.

- [ ] **Step 1: Use `buildShareSnippet` in `insertPageLink`**

In `entrypoints/sidepanel/views/PostView.vue`, change the import:

```ts
import { buildShareSnippet, isPendingInsert } from '@/services/pendingInsertService'
```

Replace `insertPageLink` with:

```ts
function insertPageLink(title: string, url: string, quote?: string) {
  // Delegate the append to the component — it is IME-composition-safe and
  // handles cursor placement after the model/DOM sync.
  editorRef.value?.appendBlock(buildShareSnippet(title, url, quote))
}
```

Update both call sites (storage change handler and `loadOptions`) to pass the quote:

```ts
    insertPageLink(pending.title, pending.url, pending.quote)
```

(`pending.quote` is type-safe: `isPendingInsert` guarantees `string | undefined`.)

- [ ] **Step 2: Typecheck + lint + tests**

Run: `pnpm run compile && pnpm lint && pnpm test`
Expected: all pass.

- [ ] **Step 3: Update README feature line**

In `README.md`, replace the context-menu bullet with:

```md
- **Context menu** — right-click any page and select "Share with Solo Posting" to insert the page title and URL into the textarea; with text selected, the selection is appended as a markdown quote. Opens the side panel automatically
```

- [ ] **Step 4: Manual end-to-end verification (Chrome + Firefox)**

Run `pnpm run dev` (Chrome) and `pnpm run dev:firefox` (Firefox). On each browser:

1. Select multi-line text (including a paragraph break) on any page → right-click → "Share with Solo Posting" → side panel opens with:
   ```
   Page Title
   https://page-url

   > first line
   >
   > second paragraph
   ```
2. Repeat with the side panel **already open** — the block appends below existing text (blank-line separation handled by `appendBlock`).
3. Right-click with **no selection** → only title + URL inserted (existing behavior unchanged).
4. Select whitespace-only text (e.g. spaces between elements) → only title + URL inserted.

Expected: all four cases behave as described on both browsers.

- [ ] **Step 5: Commit**

```bash
git add entrypoints/sidepanel/views/PostView.vue README.md
git commit -m "feat: insert selected text as markdown quote in share snippet"
```
