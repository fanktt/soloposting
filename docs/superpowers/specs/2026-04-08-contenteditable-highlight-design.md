# Design: HighlightedTextarea via contenteditable + CSS Custom Highlight API

## Overview

Replace the spec's overlay textarea approach with a single `contenteditable` div using the CSS Custom Highlight API. This eliminates scroll synchronization, transparent text tricks, and font-matching complexity while providing perfect text alignment.

## Architecture

```
┌─────────────────────────────┐
│  <div contenteditable>      │
│    Plain text content        │
│    (URLs/hashtags styled     │
│     via ::highlight CSS)     │
│                              │
└─────────────────────────────┘
```

Single element. No overlay. No scroll sync. No transparent text. The CSS Custom Highlight API applies visual styles to text ranges without touching DOM, so cursor and selection work natively.

**Browser support:** Chrome 105+, Firefox 140+, Safari 17.2+. Baseline 2025. Works in latest Chrome and Firefox.

## Component Interface

Same surface as original spec:

```vue
<HighlightedTextarea
  v-model="text"
  ref="editorRef"
  :disabled="postSuccess"
  @focus="handleTextareaFocus"
  @blur="handleTextareaBlur"
  @input="autoResize(); scheduleControls()"
/>
```

### Props

```typescript
interface Props {
  modelValue: string
}
```

### Emits

```typescript
interface Emits {
  'update:modelValue': [value: string]
}
```

### Exposed Ref

```typescript
defineExpose({ editorRef, focus: () => editorRef.value?.focus() })
```

Parent calls `editorRef.value?.focus()` — same pattern as current `textareaRef` usage in PostView.

## Data Model

```typescript
const editorRef = ref<HTMLDivElement>()

const URL_REGEX = /https?:\/\/[^\s<]+(?<![.,;:!?)])/g
const HASHTAG_REGEX = /#[\w\u4e00-\u9fff]+/g

const urlRanges = computed(() => findRanges(text, URL_REGEX, editorRef.value))
const hashtagRanges = computed(() => findRanges(text, HASHTAG_REGEX, editorRef.value))
```

`findRanges(text, regex, element)` creates DOM `Range` objects from regex match indices. Assumes a single text node child (enforced by Enter/paste interception that keeps content as plain text).

## Highlighting Algorithm

### findRanges

```typescript
function findRanges(text: string, regex: RegExp, element: HTMLElement | undefined): Range[] {
  const ranges: Range[] = []
  if (!element?.firstChild) return ranges
  const textNode = element.firstChild as Text
  let match: RegExpExecArray | null
  regex.lastIndex = 0
  while ((match = regex.exec(text)) !== null) {
    const range = document.createRange()
    range.setStart(textNode, match.index)
    range.setEnd(textNode, match.index + match[0].length)
    ranges.push(range)
  }
  return ranges
}
```

### Highlight Application

```typescript
watch([urlRanges, hashtagRanges], () => {
  const urlHighlight = new Highlight(...urlRanges.value)
  const hashtagHighlight = new Highlight(...hashtagRanges.value)
  CSS.highlights.set('highlight-url', urlHighlight)
  CSS.highlights.set('highlight-hashtag', hashtagHighlight)
})
```

### CSS

```css
::highlight(highlight-url) {
  color: var(--color-accent);
  text-decoration: underline;
}
::highlight(highlight-hashtag) {
  color: var(--color-accent);
}
```

## v-model Sync

contenteditable has no native v-model. Two-way binding via:

1. **User types** → `@input` handler reads `editorRef.textContent`, emits `update:modelValue`
2. **Parent changes modelValue** (clear button, draft load) → `watch(modelValue)` updates `textContent`
3. **Prevent echo loop:** Only update when `modelValue !== editorRef.textContent`

```typescript
watch(() => props.modelValue, (newVal) => {
  if (editorRef.value && editorRef.value.textContent !== newVal) {
    editorRef.value.textContent = newVal
  }
})
```

## Keyboard & Input Handling

### Enter key

contenteditable inserts `<div>`/`<br>` for Enter, breaking single-text-node assumption. Intercept Enter to insert `\n` character instead:

```typescript
function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
    e.preventDefault()
    document.execCommand('insertText', false, '\n')
  }
}
```

This keeps a single text node with `\n` characters. Combined with `white-space: pre-wrap`, newlines render correctly.

### Paste

Intercept `paste` event to strip rich text:

```typescript
function onPaste(e: ClipboardEvent) {
  e.preventDefault()
  const text = e.clipboardData?.getData('text/plain') ?? ''
  document.execCommand('insertText', false, text)
}
```

Note: `document.execCommand('insertText')` is technically deprecated but remains functional in all browsers. This is the standard approach for contenteditable plain-text insertion.

## Contenteditable CSS

```css
.editor {
  width: 100%;
  outline: none;
  white-space: pre-wrap;
  overflow-y: auto;
  max-height: 60vh;
  word-wrap: break-word;
  caret-color: var(--color-text);
  color: var(--color-text);
  font-size: var(--text-lg);
  font-family: inherit;
  line-height: 1.6;
}
.editor[contenteditable="false"] {
  opacity: 0.4;
}
```

## PostView Integration

1. Replace `<textarea ref="textareaRef" ...>` with `<HighlightedTextarea v-model="text" ...>`
2. Replace `textareaRef.value?.focus()` → `editorRef.value?.focus()`
3. `autoResize()` stays — reads `scrollHeight` from div, sets `style.height`
4. Remove `@input="autoResize(); scheduleControls()"` inline — move to component emit handler
5. Transfer `.textarea` CSS to `.editor` in the component
6. Add `::highlight` CSS rules

## Edge Cases

| Case | Behavior |
|---|---|
| Empty string | `textContent = ''` — works |
| Whitespace only | CSS `white-space: pre-wrap` preserves |
| Multiple URLs | `findRanges` loops all matches |
| URL with `#fragment` | URL regex greedy — `#` absorbed, no hashtag conflict |
| `#vue3` | `\w` includes digits — highlighted |
| `##test` | Second `#test` matches hashtag regex |
| CJK hashtag `#日本語` | `\u4e00-\u9fff` range — highlighted |
| HTML injection | `textContent` not `innerHTML` — safe, no XSS |
| Line breaks | Enter intercepted → `\n` inserted, not `<div>`/`<br>`. `white-space: pre-wrap` renders them |
| Multi-line paste | Paste handler strips formatting, inserts plain text with `\n` characters |

## Testing Requirements

### Unit Tests

- `findRanges()` returns correct DOM Range objects for URLs
- `findRanges()` returns correct DOM Range objects for hashtags
- `findRanges()` handles empty string
- `findRanges()` handles overlapping/adjacent matches
- HTML escaping via textContent — no injection
- Paste handler strips rich text
- URL regex excludes trailing punctuation
- Hashtag regex includes CJK

### Component Tests

- Renders with modelValue prop
- `@input` emits update:modelValue
- `@focus` / `@blur` forwarded
- `focus()` exposed and works
- CSS Custom Highlight API applies ranges
- `disabled` sets contenteditable="false"

### Integration Tests

- Type text → highlighting appears
- v-model two-way binding in PostView
- Clear button resets editor
- Draft load populates editor

### Manual Visual Tests

- Chrome light/dark mode
- Firefox light/dark mode
- URL highlighting: accent color + underline
- Hashtag highlighting: accent color, no underline
- No cursor jank during typing
- Paste plain text (no rich formatting)

## Success Criteria

1. URLs and hashtags highlighted in real-time
2. No visible lag during typing (<16ms per keystroke)
3. No scroll sync needed — single element eliminates alignment issues
4. Drop-in replacement for `<textarea>` in PostView
5. All tests pass
6. ESLint + TypeScript pass
7. Chrome + Firefox latest
8. Light + dark modes work
9. No visual misalignment possible — single element
10. No XSS (contenteditable + textContent, no innerHTML)