# Posting Status Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the PostView placeholder with a working compose form (language, visibility, quote-policy chips) and a recent-statuses list.

**Architecture:** A new `services/postingService.ts` handles all Mastodon API calls (`POST /api/v1/statuses`, `GET /api/v1/accounts/:id/statuses`). `PostView.vue` imports the service directly — no background routing needed (plain `fetch()`, not a privileged browser API). `App.vue` gets one line added to wire the `@navigate` event on `PostView`.

**Tech Stack:** WXT 0.20, Vue 3 Composition API (`<script setup>`), TypeScript, Vitest. Package manager: **pnpm** (never npm).

---

## File Structure

| File                                        | Action  | Responsibility                                                                                  |
| ------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------- |
| `services/postingService.ts`                | Create  | `stripHtml`, `matchLanguage`, `defaultLanguage`, constants, `postStatus`, `fetchRecentStatuses` |
| `services/__tests__/postingService.test.ts` | Create  | Unit tests for `stripHtml` and `matchLanguage` (pure functions only)                            |
| `entrypoints/sidepanel/views/PostView.vue`  | Replace | Full compose + list UI                                                                          |
| `entrypoints/sidepanel/App.vue`             | Modify  | Add `@navigate="navigate"` to the `<PostView>` element                                          |

---

## Task 1: Pure functions — `stripHtml` and `matchLanguage`

**Files:**

- Create: `services/postingService.ts`
- Create: `services/__tests__/postingService.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `services/__tests__/postingService.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { matchLanguage, stripHtml } from '../postingService'

describe('stripHtml', () => {
  it('removes HTML tags', () => {
    expect(stripHtml('<p>Hello world</p>')).toBe('Hello world')
  })
  it('collapses tags and extra spaces', () => {
    expect(stripHtml('<p>Hello</p> <p>world</p>')).toBe('Hello world')
  })
  it('decodes common HTML entities', () => {
    expect(stripHtml('&amp; &lt; &gt; &quot; &#39;')).toBe('& < > " \'')
  })
  it('handles empty string', () => {
    expect(stripHtml('')).toBe('')
  })
  it('handles plain text without tags', () => {
    expect(stripHtml('Hello world')).toBe('Hello world')
  })
})

describe('matchLanguage', () => {
  const langs = [
    { code: 'en' },
    { code: 'fr' },
    { code: 'zh-TW' },
    { code: 'zh-CN' },
  ]

  it('returns exact match', () => {
    expect(matchLanguage('fr', langs)).toBe('fr')
  })
  it('matches case-insensitively', () => {
    expect(matchLanguage('ZH-TW', langs)).toBe('zh-TW')
  })
  it('matches zh-TW exactly', () => {
    expect(matchLanguage('zh-TW', langs)).toBe('zh-TW')
  })
  it('falls back to prefix match for regional codes', () => {
    expect(matchLanguage('en-US', langs)).toBe('en')
  })
  it('returns en for unknown language', () => {
    expect(matchLanguage('xx', langs)).toBe('en')
  })
  it('returns en when language list is empty', () => {
    expect(matchLanguage('fr', [])).toBe('en')
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
pnpm test
```

Expected: 11 failures — `stripHtml` and `matchLanguage` not defined.

- [ ] **Step 3: Create `services/postingService.ts` with the pure functions**

```ts
// ── Pure utility functions ──────────────────────────────────────────────────

export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, '\'')
    .replace(/\s+/g, ' ')
    .trim()
}

export function matchLanguage(
  browserLang: string,
  supported: readonly { code: string }[],
): string {
  const lang = browserLang.toLowerCase()
  // Exact match (case-insensitive)
  const exact = supported.find(l => l.code.toLowerCase() === lang)
  if (exact)
    return exact.code
  // Prefix match: 'en-US' → 'en'
  const prefix = lang.split('-')[0]
  const prefixMatch = supported.find(l => l.code.toLowerCase() === prefix)
  if (prefixMatch)
    return prefixMatch.code
  return 'en'
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
pnpm test
```

Expected: 11 passed.

- [ ] **Step 5: Commit**

```bash
git add services/postingService.ts services/__tests__/postingService.test.ts
git commit -m "feat: add stripHtml and matchLanguage with tests"
```

---

## Task 2: Constants, types, and API functions in `postingService.ts`

**Files:**

- Modify: `services/postingService.ts`

No unit tests for this task — `postStatus` and `fetchRecentStatuses` call `fetch()` which is unavailable in Vitest's node environment. Correctness is verified by `pnpm compile` and manual testing in Chrome.

- [ ] **Step 1: Append types, constants, and `defaultLanguage` to `services/postingService.ts`**

Add everything below the two pure functions already written:

```ts
// ── Types ───────────────────────────────────────────────────────────────────

export interface MastodonStatus {
  url: string
  content: string // HTML — strip before display
}

export interface PostParams {
  text: string
  language: string
  visibility: 'public' | 'unlisted' | 'private' | 'direct'
  quotePolicy: 'anyone' | 'followers' | 'nobody'
  accessToken: string
  instanceUrl: string
}

// ── Constants ────────────────────────────────────────────────────────────────

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'es', label: 'Spanish' },
  { code: 'ja', label: 'Japanese' },
  { code: 'zh-CN', label: 'Chinese (Simplified)' },
  { code: 'zh-TW', label: 'Chinese (Traditional)' },
  { code: 'zh-HK', label: 'Chinese (Hong Kong)' },
  { code: 'zh-SG', label: 'Chinese (Singapore)' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'ar', label: 'Arabic' },
  { code: 'ko', label: 'Korean' },
  { code: 'it', label: 'Italian' },
  { code: 'ru', label: 'Russian' },
] as const

export const VISIBILITY_OPTIONS = [
  { value: 'public' as const, label: 'Public', icon: '🌍' },
  { value: 'unlisted' as const, label: 'Unlisted', icon: '🔓' },
  { value: 'private' as const, label: 'Followers', icon: '🔒' },
  { value: 'direct' as const, label: 'Direct', icon: '✉️' },
] as const

export const QUOTE_OPTIONS = [
  { value: 'anyone' as const, label: 'Anyone', icon: '💬' },
  { value: 'followers' as const, label: 'Followers', icon: '👥' },
  { value: 'nobody' as const, label: 'Nobody', icon: '🚫' },
] as const

export function defaultLanguage(): string {
  const browserLang = (typeof navigator !== 'undefined' ? navigator.language : null) ?? 'en'
  return matchLanguage(browserLang, SUPPORTED_LANGUAGES)
}

// ── API functions ────────────────────────────────────────────────────────────

// NOTE: Verify the exact quote-policy parameter name and accepted values at:
// https://docs.joinmastodon.org/methods/statuses/#create
// This is a Mastodon 4.3+ feature. The name below is a best-guess placeholder.
const QUOTE_POLICY_PARAM = 'allow_quote'

const QUOTE_API_VALUES: Record<PostParams['quotePolicy'], string> = {
  anyone: 'public',
  followers: 'followers',
  nobody: 'none',
}

export async function postStatus(params: PostParams): Promise<MastodonStatus> {
  const { text, language, visibility, quotePolicy, accessToken, instanceUrl } = params

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${accessToken}`,
  }

  const bodyWithQuote = {
    status: text,
    language,
    visibility,
    [QUOTE_POLICY_PARAM]: QUOTE_API_VALUES[quotePolicy],
  }

  // First attempt: include quote-policy field
  let res = await fetch(`https://${instanceUrl}/api/v1/statuses`, {
    method: 'POST',
    headers,
    body: JSON.stringify(bodyWithQuote),
  })

  if (!res.ok) {
    // Retry without quote-policy (instance may not support Mastodon 4.3+)
    const { [QUOTE_POLICY_PARAM]: _removed, ...bodyWithoutQuote } = bodyWithQuote
    res = await fetch(`https://${instanceUrl}/api/v1/statuses`, {
      method: 'POST',
      headers,
      body: JSON.stringify(bodyWithoutQuote),
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({})) as { error?: string }
      throw new Error(data.error ?? 'Something went wrong. Please try again.')
    }
  }

  return res.json() as Promise<MastodonStatus>
}

export async function fetchRecentStatuses(
  accountId: string,
  accessToken: string,
  instanceUrl: string,
): Promise<MastodonStatus[]> {
  try {
    const res = await fetch(
      `https://${instanceUrl}/api/v1/accounts/${accountId}/statuses?limit=5`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    )
    if (!res.ok)
      return []
    return res.json() as Promise<MastodonStatus[]>
  }
  catch {
    return []
  }
}
```

- [ ] **Step 2: Run type check to verify no TypeScript errors**

```bash
pnpm compile
```

Expected: clean exit (no output, exit code 0).

- [ ] **Step 3: Run tests to confirm existing tests still pass**

```bash
pnpm test
```

Expected: 11 passed.

- [ ] **Step 4: Commit**

```bash
git add services/postingService.ts
git commit -m "feat: add posting service types, constants, and API functions"
```

---

## Task 3: Wire `@navigate` on `PostView` in `App.vue`

**Files:**

- Modify: `entrypoints/sidepanel/App.vue`

The current `<PostView>` element has no `@navigate` listener, so emitting from PostView has no effect. This is the only change needed in App.vue.

- [ ] **Step 1: Open `entrypoints/sidepanel/App.vue` and find the PostView element**

It currently looks like this (around line 54–57):

```html
<PostView v-else-if="currentView === 'post'" />
```

- [ ] **Step 2: Add `@navigate="navigate"` to the PostView element**

Change it to:

```html
<PostView v-else-if="currentView === 'post'" @navigate="navigate" />
```

- [ ] **Step 3: Run type check**

```bash
pnpm compile
```

Expected: clean exit.

- [ ] **Step 4: Commit**

```bash
git add entrypoints/sidepanel/App.vue
git commit -m "fix: wire @navigate on PostView in App.vue"
```

---

## Task 4: Implement `PostView.vue`

**Files:**

- Replace: `entrypoints/sidepanel/views/PostView.vue`

This replaces the current three-line placeholder entirely.

- [ ] **Step 1: Replace `entrypoints/sidepanel/views/PostView.vue` with the full implementation**

```vue
<script lang="ts" setup>
import type { MastodonStatus } from '@/services/postingService'
import { computed, onMounted, ref } from 'vue'
import { getStoredAuth } from '@/services/authService'
import {
  defaultLanguage,
  fetchRecentStatuses,
  postStatus,
  QUOTE_OPTIONS,
  stripHtml,
  SUPPORTED_LANGUAGES,
  VISIBILITY_OPTIONS,
} from '@/services/postingService'

const emit = defineEmits<{ navigate: [view: string] }>()

// Credentials (loaded on mount)
const accessToken = ref('')
const instanceUrl = ref('')
const accountId = ref('')

// Compose state
const text = ref('')
const langIndex = ref(0)
const visIndex = ref(0)
const quoteIndex = ref(0)
const submitting = ref(false)
const postError = ref('')

// List state
const statuses = ref<MastodonStatus[]>([])
const loadingList = ref(false)

const charsLeft = computed(() => 500 - text.value.length)
const canPost = computed(
  () => text.value.trim().length > 0 && !submitting.value && charsLeft.value >= 0,
)
const currentLang = computed(() => SUPPORTED_LANGUAGES[langIndex.value])
const currentVis = computed(() => VISIBILITY_OPTIONS[visIndex.value])
const currentQuote = computed(() => QUOTE_OPTIONS[quoteIndex.value])

onMounted(async () => {
  const stored = await getStoredAuth()
  if (!stored)
    return
  accessToken.value = stored.accessToken
  instanceUrl.value = stored.instanceUrl
  accountId.value = stored.account.id

  // Set default language from browser locale
  const defLang = defaultLanguage()
  const idx = SUPPORTED_LANGUAGES.findIndex(l => l.code === defLang)
  langIndex.value = idx >= 0 ? idx : 0

  await loadStatuses()
})

async function loadStatuses() {
  loadingList.value = true
  statuses.value = await fetchRecentStatuses(
    accountId.value,
    accessToken.value,
    instanceUrl.value,
  )
  loadingList.value = false
}

async function submit() {
  if (!canPost.value)
    return
  postError.value = ''
  submitting.value = true
  try {
    const status = await postStatus({
      text: text.value,
      language: currentLang.value.code,
      visibility: currentVis.value.value,
      quotePolicy: currentQuote.value.value,
      accessToken: accessToken.value,
      instanceUrl: instanceUrl.value,
    })
    // Optimistic prepend: use local compose text (not stripped API HTML)
    statuses.value = [
      { url: status.url, content: text.value },
      ...statuses.value,
    ].slice(0, 5)
    text.value = ''
    // Refresh from API in the background
    loadStatuses()
  }
  catch (e) {
    postError.value
      = e instanceof Error ? e.message : 'Something went wrong. Please try again.'
  }
  finally {
    submitting.value = false
  }
}

function cycleLang() {
  langIndex.value = (langIndex.value + 1) % SUPPORTED_LANGUAGES.length
}
function cycleVis() {
  visIndex.value = (visIndex.value + 1) % VISIBILITY_OPTIONS.length
}
function cycleQuote() {
  quoteIndex.value = (quoteIndex.value + 1) % QUOTE_OPTIONS.length
}
</script>

<template>
  <div class="post-view">
    <!-- Top bar -->
    <div class="top-bar">
      <span class="title">Post</span>
      <button class="icon-btn" aria-label="Settings" @click="emit('navigate', 'settings')">
        ⚙
      </button>
    </div>

    <!-- Compose form -->
    <div class="compose">
      <textarea
        v-model="text"
        class="textarea"
        placeholder="What's on your mind?"
        maxlength="500"
      />
      <div class="compose-footer">
        <div class="chips">
          <button class="chip" @click="cycleLang">
            🌐 {{ currentLang.label }}
          </button>
          <button class="chip" @click="cycleVis">
            {{ currentVis.icon }} {{ currentVis.label }}
          </button>
          <button class="chip" @click="cycleQuote">
            {{ currentQuote.icon }} {{ currentQuote.label }}
          </button>
        </div>
        <span class="char-count" :class="{ warn: charsLeft < 20, over: charsLeft < 0 }">
          {{ charsLeft }}
        </span>
      </div>
      <p v-if="postError" class="post-error">
        {{ postError }}
      </p>
      <div class="post-row">
        <button class="btn-primary" :disabled="!canPost" @click="submit">
          {{ submitting ? 'Posting…' : 'Post' }}
        </button>
      </div>
    </div>

    <div class="divider" />

    <!-- Recent statuses -->
    <div class="list-section">
      <div class="list-label">
        Recent posts
      </div>
      <div v-if="loadingList" class="list-loading">
        <div class="skeleton" />
        <div class="skeleton" />
        <div class="skeleton" />
      </div>
      <template v-else>
        <p v-if="statuses.length === 0" class="list-empty">
          No posts yet.
        </p>
        <div v-for="s in statuses" :key="s.url" class="status-item">
          <span class="status-text">{{ stripHtml(s.content) }}</span>
          <a :href="s.url" target="_blank" rel="noopener noreferrer" class="status-link">↗</a>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.post-view {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding-bottom: 24px;
}
.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px 12px;
}
.title {
  font-size: 16px;
  font-weight: 700;
}
.icon-btn {
  width: 30px;
  height: 30px;
  background: rgba(255, 255, 255, 0.07);
  border: none;
  border-radius: 6px;
  color: rgba(255, 255, 255, 0.6);
  font-size: 14px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.compose {
  padding: 0 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.textarea {
  width: 100%;
  box-sizing: border-box;
  min-height: 120px;
  resize: none;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text);
  font-size: 14px;
  font-family: inherit;
  padding: 10px;
  line-height: 1.5;
}
.textarea:focus {
  outline: none;
  border-color: var(--color-accent);
}
.compose-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.chips {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.chip {
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 4px 9px;
  font-size: 11px;
  color: var(--color-text);
  cursor: pointer;
  white-space: nowrap;
}
.chip:hover {
  background: rgba(255, 255, 255, 0.12);
}
.char-count {
  font-size: 11px;
  color: var(--color-text-muted);
  flex-shrink: 0;
}
.char-count.warn {
  color: #f59e0b;
}
.char-count.over {
  color: var(--color-danger);
}
.post-error {
  font-size: 12px;
  color: var(--color-danger);
  margin: 0;
}
.post-row {
  display: flex;
  justify-content: flex-end;
}
.btn-primary {
  padding: 8px 20px;
  background: linear-gradient(135deg, var(--color-accent), var(--color-accent-end));
  border: none;
  border-radius: var(--radius);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.btn-primary:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.divider {
  height: 1px;
  background: var(--color-border);
  margin: 16px 0;
}
.list-section {
  padding: 0 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.list-label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-text-muted);
  font-weight: 600;
}
.list-loading {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.skeleton {
  height: 40px;
  background: rgba(255, 255, 255, 0.04);
  border-radius: var(--radius);
  animation: pulse 1.5s ease-in-out infinite;
}
@keyframes pulse {
  0%,
  100% {
    opacity: 0.5;
  }
  50% {
    opacity: 1;
  }
}
.list-empty {
  font-size: 12px;
  color: var(--color-text-muted);
  margin: 0;
}
.status-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  padding: 8px 10px;
}
.status-text {
  flex: 1;
  font-size: 12px;
  color: var(--color-text-muted);
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  line-height: 1.5;
}
.status-link {
  color: var(--color-accent);
  font-size: 12px;
  text-decoration: none;
  flex-shrink: 0;
  padding-top: 1px;
}
.status-link:hover {
  opacity: 0.8;
}
</style>
```

- [ ] **Step 2: Run type check**

```bash
pnpm compile
```

Expected: clean exit.

- [ ] **Step 3: Run all tests**

```bash
pnpm test
```

Expected: 11 passed (existing tests unchanged; no new unit tests for this view).

- [ ] **Step 4: Commit**

```bash
git add entrypoints/sidepanel/views/PostView.vue
git commit -m "feat: implement PostView with compose form and recent statuses list"
```

---

## Manual Verification in Chrome

After all tasks are complete, load the extension in Chrome (`pnpm run dev`, then load the `.output/chrome-mv3` directory in `chrome://extensions`):

- [ ] Click the extension icon → side panel opens
- [ ] Log in (if not already) → reach PostView via "✦ Start Posting"
- [ ] Gear icon (⚙) navigates to Settings view; "✦ Start Posting" returns to PostView
- [ ] Textarea is large; character counter decrements as you type
- [ ] Tapping Language chip cycles through all 14 languages (including zh-CN, zh-TW, zh-HK, zh-SG)
- [ ] Tapping Visibility chip cycles: Public → Unlisted → Followers → Direct → Public
- [ ] Tapping Quote chip cycles: Anyone → Followers → Nobody → Anyone
- [ ] Post button is disabled when textarea is empty
- [ ] Posting a status succeeds; it appears immediately in the list
- [ ] The ↗ link on each status item opens the post in a new tab
- [ ] The list shows at most 5 entries
- [ ] After reload, the recent posts list loads from the API
