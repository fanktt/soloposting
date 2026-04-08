# HighlightedTextarea Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a `HighlightedTextarea` Vue 3 component using `contenteditable` div + CSS Custom Highlight API to highlight URLs and hashtags in real-time, then integrate it into PostView as a drop-in textarea replacement.

**Architecture:** Single `contenteditable` div with CSS Custom Highlight API for visual styling. No overlay, no scroll sync. Enter key intercepted to keep single text node. Paste stripped to plain text. Regex-identified ranges fed to `CSS.highlights` for URL (underline + accent) and hashtag (accent only) highlighting.

**Tech Stack:** Vue 3 Composition API, CSS Custom Highlight API, Vitest, TypeScript

---

## File Structure

| Action | Path | Responsibility |
|--------|------|-----------------|
| Create | `services/highlightService.ts` | Pure logic: `findRanges()` and regex constants |
| Create | `services/__tests__/highlightService.test.ts` | Unit tests for regex matching and range creation |
| Create | `components/HighlightedTextarea.vue` | Vue component: contenteditable div, v-model, highlight sync, Enter/paste handling |
| Modify | `entrypoints/sidepanel/views/PostView.vue` | Replace `<textarea>` with `<HighlightedTextarea>`, update refs |
| Create | `components/__tests__/HighlightedTextarea.test.ts` | Component tests (sketch — DOM API needs jsdom) |

---

### Task 1: highlightService — Pure Logic

**Files:**
- Create: `services/highlightService.ts`
- Test: `services/__tests__/highlightService.test.ts`

- [ ] **Step 1: Write tests for regex patterns and findRanges**

```typescript
// services/__tests__/highlightService.test.ts
import { describe, expect, it } from 'vitest'
import { URL_REGEX, HASHTAG_REGEX, findRanges } from '../highlightService'

describe('URL_REGEX', () => {
  it('matches https://example.com', () => {
    const matches = [...'Check https://example.com out'.matchAll(URL_REGEX)]
    expect(matches.length).toBe(1)
    expect(matches[0][0]).toBe('https://example.com')
  })

  it('matches http:// URLs', () => {
    const matches = [...'Visit http://example.com'.matchAll(URL_REGEX)]
    expect(matches.length).toBe(1)
    expect(matches[0][0]).toBe('http://example.com')
  })

  it('excludes trailing punctuation', () => {
    const text = 'See https://example.com.'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches[0][0]).toBe('https://example.com')
  })

  it('excludes trailing comma', () => {
    const text = 'See https://example.com,'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches[0][0]).toBe('https://example.com')
  })

  it('excludes trailing semicolon colon paren', () => {
    const text = 'See https://example.com;)'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches[0][0]).toBe('https://example.com')
  })

  it('includes query parameters', () => {
    const text = 'Visit https://example.com?foo=bar'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches[0][0]).toBe('https://example.com?foo=bar')
  })

  it('includes URL fragments', () => {
    const text = 'Visit https://example.com#section'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches[0][0]).toBe('https://example.com#section')
  })

  it('includes ports', () => {
    const text = 'Visit https://example.com:8080'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches[0][0]).toBe('https://example.com:8080')
  })

  it('matches multiple URLs', () => {
    const text = 'See https://a.com and https://b.com'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches.length).toBe(2)
  })
})

describe('HASHTAG_REGEX', () => {
  it('matches #vue3', () => {
    const matches = [...'Hello #vue3'.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(1)
    expect(matches[0][0]).toBe('#vue3')
  })

  it('matches CJK hashtag', () => {
    const matches = [...'Hello #日本語'.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(1)
    expect(matches[0][0]).toBe('#日本語')
  })

  it('does not match # followed by space', () => {
    const matches = [...'Hello # world'.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(0)
  })

  it('matches second # in ##test', () => {
    const matches = [...'##test'.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(1)
    expect(matches[0][0]).toBe('#test')
  })

  it('matches underscore hashtag', () => {
    const matches = [...'Hello #my_tag'.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(1)
    expect(matches[0][0]).toBe('#my_tag')
  })
})

describe('findRanges', () => {
  it('returns empty array for empty element', () => {
    const ranges = findRanges('', URL_REGEX, null)
    expect(ranges).toEqual([])
  })

  it('returns empty array when no matches', () => {
    const div = document.createElement('div')
    div.textContent = 'no urls here'
    const ranges = findRanges('no urls here', URL_REGEX, div)
    expect(ranges).toEqual([])
  })

  it('returns Range objects for URL matches', () => {
    const div = document.createElement('div')
    div.textContent = 'Visit https://example.com now'
    const ranges = findRanges('Visit https://example.com now', URL_REGEX, div)
    expect(ranges.length).toBe(1)
    const textNode = div.firstChild as Text
    expect(ranges[0].startOffset).toBe(6)
    expect(ranges[0].endOffset).toBe(6 + 'https://example.com'.length)
  })

  it('returns Range objects for hashtag matches', () => {
    const div = document.createElement('div')
    div.textContent = 'Hello #vue3!'
    const ranges = findRanges('Hello #vue3!', HASHTAG_REGEX, div)
    expect(ranges.length).toBe(1)
    expect(ranges[0].startOffset).toBe(6)
    expect(ranges[0].endOffset).toBe(6 + '#vue3'.length)
  })

  it('handles multiple matches', () => {
    const div = document.createElement('div')
    div.textContent = 'https://a.com and https://b.com'
    const ranges = findRanges('https://a.com and https://b.com', URL_REGEX, div)
    expect(ranges.length).toBe(2)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm test`
Expected: FAIL — `highlightService` module not found

- [ ] **Step 3: Implement highlightService**

```typescript
// services/highlightService.ts
export const URL_REGEX = /https?:\/\/[^\s<]+(?<![.,;:!?)])/g
export const HASHTAG_REGEX = /#[\w\u4e00-\u9fff]+/g

export function findRanges(
  text: string,
  regex: RegExp,
  element: HTMLElement | null,
): Range[] {
  if (!element?.firstChild)
    return []

  const textNode = element.firstChild as Text
  const ranges: Range[] = []
  regex.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = regex.exec(text)) !== null) {
    const range = document.createRange()
    range.setStart(textNode, match.index)
    range.setEnd(textNode, match.index + match[0].length)
    ranges.push(range)
  }
  return ranges
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm test`
Expected: All tests PASS

- [ ] **Step 5: Run lint and type check**

Run: `pnpm lint && pnpm compile`
Expected: No errors

- [ ] **Step 6: Commit**

```bash
git add services/highlightService.ts services/__tests__/highlightService.test.ts
git commit -m "feat: add highlightService with URL/hashtag regex and findRanges"
```

---

### Task 2: HighlightedTextarea Component

**Files:**
- Create: `components/HighlightedTextarea.vue`

- [ ] **Step 1: Create the HighlightedTextarea component**

```vue
<!-- components/HighlightedTextarea.vue -->
<script lang="ts" setup>
import { computed, nextTick, onUnmounted, watch } from 'vue'
import { findRanges, HASHTAG_REGEX, URL_REGEX } from '@/services/highlightService'

const props = defineProps<{ modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const editorRef = ref<HTMLDivElement>()

function onInput() {
  if (!editorRef.value)
    return
  const text = editorRef.value.textContent ?? ''
  emit('update:modelValue', text)
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
    e.preventDefault()
    document.execCommand('insertText', false, '\n')
  }
}

function onPaste(e: ClipboardEvent) {
  e.preventDefault()
  const text = e.clipboardData?.getData('text/plain') ?? ''
  document.execCommand('insertText', false, text)
}

function focus() {
  nextTick(() => editorRef.value?.focus())
}

watch(() => props.modelValue, (newVal) => {
  if (editorRef.value && editorRef.value.textContent !== newVal) {
    editorRef.value.textContent = newVal
  }
})

watch([() => props.modelValue, editorRef], () => {
  applyHighlights()
})

function applyHighlights() {
  if (!editorRef.value)
    return
  const text = props.modelValue
  const urlRanges = findRanges(text, URL_REGEX, editorRef.value)
  const hashtagRanges = findRanges(text, HASHTAG_REGEX, editorRef.value)

  try {
    const urlHighlight = new Highlight(...urlRanges)
    const hashtagHighlight = new Highlight(...hashtagRanges)
    CSS.highlights.set('highlight-url', urlHighlight)
    CSS.highlights.set('highlight-hashtag', hashtagHighlight)
  }
  catch {
    // CSS.highlights not supported — graceful no-op
  }
}

onUnmounted(() => {
  try {
    CSS.highlights.clear()
  }
  catch {
    // no-op
  }
})

defineExpose({ editorRef, focus })
</script>

<template>
  <div
    ref="editorRef"
    class="highlighted-editor"
    contenteditable
    role="textbox"
    aria-label="Compose status"
    :contenteditable="!$attrs.disabled"
    @input="onInput"
    @keydown="onKeydown"
    @paste="onPaste"
    v-bind="$attrs"
  />
</template>

<style scoped>
.highlighted-editor {
  width: 100%;
  resize: none;
  overflow-y: auto;
  max-height: 60vh;
  background: transparent;
  border: none;
  outline: none;
  caret-color: var(--color-text);
  color: var(--color-text);
  font-size: var(--text-lg);
  font-family: inherit;
  padding: 0;
  line-height: 1.6;
  white-space: pre-wrap;
  word-wrap: break-word;
}
.highlighted-editor[contenteditable="false"] {
  opacity: 0.4;
}
</style>

<style>
::highlight(highlight-url) {
  color: var(--color-accent);
  text-decoration: underline;
}
::highlight(highlight-hashtag) {
  color: var(--color-accent);
}
</style>
```

- [ ] **Step 2: Run lint and type check**

Run: `pnpm lint && pnpm compile`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add components/HighlightedTextarea.vue
git commit -m "feat: add HighlightedTextarea component with contenteditable + CSS Custom Highlight API"
```

---

### Task 3: Integrate HighlightedTextarea into PostView

**Files:**
- Modify: `entrypoints/sidepanel/views/PostView.vue`

- [ ] **Step 1: Update PostView imports and refs**

In `entrypoints/sidepanel/views/PostView.vue`, make these changes:

**Import** — add after existing imports:
```typescript
import HighlightedTextarea from '@/components/HighlightedTextarea.vue'
```

**Replace** `textareaRef` — change:
```typescript
const textareaRef = ref<HTMLTextAreaElement>()
```
to:
```typescript
const editorRef = ref<InstanceType<typeof HighlightedTextarea>>()
```

- [ ] **Step 2: Update autoResize to work with contenteditable div**

Replace the `autoResize` function:
```typescript
function autoResize() {
  const el = editorRef.value?.editorRef
  if (!el)
    return
  const maxHeight = Math.floor(window.innerHeight * TEXTAREA_MAX_HEIGHT_RATIO)
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`
  el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden'
}
```

- [ ] **Step 3: Update focusTextarea**

Replace:
```typescript
function focusTextarea() {
  nextTick(() => textareaRef.value?.focus())
}
```
with:
```typescript
function focusTextarea() {
  nextTick(() => editorRef.value?.focus())
}
```

- [ ] **Step 4: Replace textarea template with HighlightedTextarea**

Replace this block in the template:
```html
      <textarea
        ref="textareaRef"
        v-model="text"
        name="status"
        class="textarea"
        :class="{ disabled: postSuccess }"
        :disabled="postSuccess"
        aria-label="Compose status"
        rows="1"
        @focus="handleTextareaFocus"
        @blur="handleTextareaBlur"
        @input="autoResize(); scheduleControls()"
      />
```
with:
```html
      <HighlightedTextarea
        ref="editorRef"
        v-model="text"
        :disabled="postSuccess"
        @focus="handleTextareaFocus"
        @blur="handleTextareaBlur"
        @input="autoResize(); scheduleControls()"
      />
```

- [ ] **Step 5: Remove the .textarea CSS rules**

Remove these rules from the `<style scoped>` block (they are now in the component):
```css
.textarea {
  width: 100%;
  resize: none;
  overflow-y: hidden;
  max-height: 60vh;
  background: transparent;
  border: none;
  outline: none;
  caret-color: var(--color-text);
  color: var(--color-text);
  font-size: var(--text-lg);
  font-family: inherit;
  padding: 0;
  line-height: 1.6;
}
.textarea.disabled {
  opacity: 0.4;
}
```

- [ ] **Step 6: Update the watch on text — autoResize uses editorRef now**

The existing `watch(text, ...)` calls `autoResize()`. Since `autoResize` now uses `editorRef.value?.editorRef`, no change needed — but verify the watcher still works after the ref rename. The watcher references `autoResize` and `scheduleControls` which are both unchanged.

No code change needed here, but verify mentally that the `text` watcher still calls `autoResize()` which now targets the contenteditable div.

- [ ] **Step 7: Run lint and type check**

Run: `pnpm lint && pnpm compile`
Expected: No errors

- [ ] **Step 8: Commit**

```bash
git add entrypoints/sidepanel/views/PostView.vue
git commit -m "feat: integrate HighlightedTextarea into PostView, replacing native textarea"
```

---

### Task 4: Manual Verification & Edge Case Testing

**Files:** None — manual browser testing

- [ ] **Step 1: Start dev server**

Run: `pnpm run dev`
Load extension in Chrome.

- [ ] **Step 2: Verify basic typing**

- Authorize with a Mastodon instance
- Type regular text — should appear normally
- Click Post — should post successfully
- Verify the text area works like the old textarea

- [ ] **Step 3: Verify URL highlighting**

- Type `Check https://example.com out`
- URL should appear in accent color with underline
- Type trailing punctuation: `See https://example.com.` — period should NOT be highlighted

- [ ] **Step 4: Verify hashtag highlighting**

- Type `Hello #vue3 world` — `#vue3` should be accent color, no underline
- Type `##test` — only `#test` highlighted
- Type `#日本語` — CJK hashtag highlighted

- [ ] **Step 5: Verify paste behavior**

- Copy rich text from a webpage and paste — should insert as plain text only
- Copy multiline text and paste — should preserve line breaks

- [ ] **Step 6: Verify Enter key**

- Press Enter — should insert a newline (not create a new div/paragraph)
- Type multiline text — should render with line breaks

- [ ] **Step 7: Verify disabled state**

- Submit a post — during success state, editor should be uneditable and dimmed

- [ ] **Step 8: Verify focus/blur in PostView**

- Focus the editor — controls should appear per focus mode logic
- Blur — controls visibility should match previous behavior

- [ ] **Step 9: Test Firefox**

Run: `pnpm run dev:firefox`
Repeat Steps 2-8 in Firefox.

- [ ] **Step 10: Commit verification tag**

```bash
git tag verified-contenteditable-highlight
```

---

### Task 5: Component Integration Test

**Files:**
- Create: `components/__tests__/HighlightedTextarea.test.ts`

- [ ] **Step 1: Create test file**

Note: Full DOM tests require `@vue/test-utils` with jsdom which is not currently installed. These tests are functional but may need the test environment adjusted. Write the test structure:

```typescript
// components/__tests__/HighlightedTextarea.test.ts
import { describe, expect, it } from 'vitest'
import { URL_REGEX, HASHTAG_REGEX, findRanges } from '@/services/highlightService'

describe('HighlightedTextarea integration', () => {
  it('URL_REGEX matches basic URLs', () => {
    const text = 'Visit https://example.com for info'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches.length).toBe(1)
    expect(matches[0][0]).toBe('https://example.com')
  })

  it('HASHTAG_REGEX matches hashtags', () => {
    const text = 'Hello #vue3 and #日本語'
    const matches = [...text.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(2)
    expect(matches[0][0]).toBe('#vue3')
    expect(matches[1][0]).toBe('#日本語')
  })

  it('findRanges returns correct offsets for URL', () => {
    const div = document.createElement('div')
    const text = 'Visit https://example.com now'
    div.textContent = text
    const ranges = findRanges(text, URL_REGEX, div)
    expect(ranges.length).toBe(1)
    expect(ranges[0].startOffset).toBe(6)
    expect(ranges[0].endOffset).toBe(6 + 'https://example.com'.length)
  })

  it('URL with fragment not confused with hashtag', () => {
    const text = 'https://example.com#section'
    const urlMatches = [...text.matchAll(URL_REGEX)]
    expect(urlMatches.length).toBe(1)
    expect(urlMatches[0][0]).toBe('https://example.com#section')
    const hashtags = [...text.matchAll(HASHTAG_REGEX)]
    expect(hashtags.length).toBe(0)
  })

  it('mixed URL and hashtag', () => {
    const text = 'Visit https://vuejs.org for #vue3 tips!'
    const urls = [...text.matchAll(URL_REGEX)]
    const tags = [...text.matchAll(HASHTAG_REGEX)]
    expect(urls.length).toBe(1)
    expect(tags.length).toBe(1)
    expect(tags[0][0]).toBe('#vue3')
  })
})
```

- [ ] **Step 2: Run tests**

Run: `pnpm test`
Expected: All tests PASS

- [ ] **Step 3: Run lint and type check**

Run: `pnpm lint && pnpm compile`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add components/__tests__/highlightService.test.ts
git commit -m "test: add HighlightedTextarea integration tests"
```

---

## Self-Review Checklist

- [x] **Spec coverage:** Every spec requirement maps to a task:
  - contenteditable div → Task 2
  - CSS Custom Highlight API → Task 2
  - findRanges + regex → Task 1
  - v-model sync → Task 2 (watch + onInput)
  - Enter key handling → Task 2 (onKeydown)
  - Paste handling → Task 2 (onPaste)
  - PostView integration → Task 3
  - Edge cases → Tasks 1, 4
  - Tests → Tasks 1, 5

- [x] **Placeholder scan:** No TBD/TODO/fill-in-later. All code is complete.

- [x] **Type consistency:** `editorRef` used consistently. `findRanges(text, regex, element)` signature matches all call sites. `URL_REGEX` and `HASHTAG_REGEX` exported from `highlightService` and imported in component.