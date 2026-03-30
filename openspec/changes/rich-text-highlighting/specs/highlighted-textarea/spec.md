# Spec: HighlightedTextarea Component

## Overview

A Vue 3 component that wraps a native `<textarea>` with an overlay layer to provide syntax highlighting for URLs and hashtags, while maintaining the native editing experience.

## Requirements

### Functional Requirements

1. **Text Display & Editing**
   - MUST render a fully functional textarea
   - MUST support all native textarea features (typing, selection, undo, redo)
   - MUST display highlighted text beneath the textarea
   - MUST keep textarea text transparent while keeping cursor visible

2. **Syntax Highlighting**
   - MUST highlight URLs in blue with underline
   - MUST highlight hashtags in blue without underline
   - MUST update highlighting in real-time as user types
   - MUST escape HTML to prevent injection attacks

3. **URL Pattern Matching**
   - MUST match `http://` and `https://` URLs
   - MUST exclude trailing punctuation (`.`, `,`, `;`, `:`, `!`, `?`, `)`)
   - MUST handle query parameters (`?key=value`)
   - MUST handle URL fragments (`#section`)
   - MUST handle ports (`:8080`)

4. **Hashtag Pattern Matching**
   - MUST match `#` followed by word characters
   - MUST support ASCII alphanumeric + underscore
   - MUST support CJK (Chinese, Japanese, Korean) characters
   - MUST NOT match `#` followed by space
   - MUST NOT match bare numbers like `#123` (handled by regex naturally)

5. **Scroll Synchronization**
   - MUST sync vertical scroll between textarea and highlight layer
   - MUST sync horizontal scroll between textarea and highlight layer
   - MUST update sync on every scroll event

6. **Two-Way Binding**
   - MUST accept `modelValue` prop
   - MUST emit `update:modelValue` on input
   - MUST work with `v-model` directive

7. **Event Forwarding**
   - MUST forward all native textarea events to parent
   - MUST support `@focus`, `@blur`, `@input`, `@keydown`, etc.

8. **Ref Exposure**
   - MUST expose internal `textareaRef` for parent access
   - Parent MUST be able to call `.focus()` on the textarea

### Non-Functional Requirements

1. **Performance**
   - Highlighting MUST complete within 1ms for 500-character posts
   - MUST NOT cause visible lag during typing
   - Scroll sync MUST feel instant (no jank)

2. **Visual Accuracy**
   - Text in highlight layer MUST align perfectly with textarea text
   - Font, size, line-height, padding MUST be identical between layers
   - Minor sub-pixel differences (<1px) are acceptable

3. **Accessibility**
   - Textarea MUST remain keyboard-navigable
   - Highlight layer MUST have `aria-hidden="true"`
   - Screen readers MUST only read the textarea content

4. **Browser Support**
   - MUST work in Chrome (latest)
   - MUST work in Firefox (latest)
   - MUST work in both light and dark modes

5. **Security**
   - MUST escape all HTML entities before rendering
   - MUST prevent XSS via `v-html` injection

## Data Model

### Props

```typescript
interface Props {
  modelValue: string  // Current text value
}
```

All other textarea attributes (disabled, rows, maxlength, etc.) are inherited via `v-bind="$attrs"`.

### Emits

```typescript
interface Emits {
  'update:modelValue': [value: string]
}
```

All other textarea events are forwarded via `v-on` binding.

### Internal State

```typescript
const textareaRef = ref<HTMLTextAreaElement>()
const highlightRef = ref<HTMLDivElement>()

const highlightedHtml = computed(() => {
  // Computed from props.modelValue
})
```

## Component Interface

### Template Usage

```vue
<HighlightedTextarea
  v-model="text"
  ref="textareaRef"
  :disabled="disabled"
  @focus="handleFocus"
  @blur="handleBlur"
  @input="handleInput"
/>
```

### Accessing Inner Textarea

```typescript
// From parent component
const textareaRef = ref<InstanceType<typeof HighlightedTextarea>>()

function focusTextarea() {
  textareaRef.value?.textareaRef?.focus()
}
```

## Highlighting Algorithm

### Step 1: Escape HTML

```typescript
text
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
```

### Step 2: Apply URL Highlighting

```typescript
.replace(URL_REGEX, '<span class="highlight-url">$&</span>')
```

Where `URL_REGEX = /https?:\/\/[^\s<]+(?<![.,;:!?)])/g`

### Step 3: Apply Hashtag Highlighting

```typescript
.replace(HASHTAG_REGEX, '<span class="highlight-hashtag">$&</span>')
```

Where `HASHTAG_REGEX = /#[\w\u4e00-\u9fa5]+/g`

### Step 4: Preserve Line Breaks

```typescript
.replace(/\n/g, '<br>')
```

**Note:** Do NOT replace spaces with `&nbsp;` — CSS `white-space: pre-wrap` handles this.

## Style Specification

### Layer Stacking

```
z-index: 2  → textarea (transparent text, visible cursor)
z-index: 1  → highlight layer (colored text, no interaction)
```

### Critical CSS Properties

Both layers MUST have identical:
- `font-family`
- `font-size`
- `line-height`
- `padding`
- `margin`
- `border`
- `width`
- `box-sizing`
- `white-space`
- `word-wrap`
- `overflow-wrap`

### Textarea-Specific

```css
.textarea-layer {
  background: transparent;
  color: transparent;
  caret-color: var(--color-text);
  z-index: 2;
  position: relative;
}
```

### Highlight Layer-Specific

```css
.highlight-layer {
  color: var(--color-text);
  z-index: 1;
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
  user-select: none;
}
```

### Highlight Colors

Uses the project's existing `--color-accent` CSS variable:

**Dark Mode:**
- URL: `var(--color-accent)` (#e8a317 gold) + underline
- Hashtag: `var(--color-accent)` (#e8a317 gold) + no underline

**Light Mode:**
- URL: `var(--color-accent)` (#c48a12 darker gold) + underline
- Hashtag: `var(--color-accent)` (#c48a12 darker gold) + no underline

## Behavior Scenarios

### Scenario 1: Basic Typing

```
Given: Component mounted with modelValue = ""
When:  User types "Check https://example.com out"
Then:  Textarea shows transparent text with visible cursor
  And: Highlight layer shows "Check [https://example.com] out"
       (where [...] is blue + underlined)
  And: Parent receives update:modelValue events
```

### Scenario 2: Hashtag Highlighting

```
Given: Component has text "Hello world"
When:  User types " #vue3"
Then:  Highlight layer shows "Hello world [#vue3]"
       (where [...] is blue, no underline)
```

### Scenario 3: Scroll Sync

```
Given: Textarea has long text causing scroll
When:  User scrolls textarea down by 100px
Then:  Highlight layer scrollTop = 100px
  And: Visual alignment maintained
```

### Scenario 4: Mixed Content

```
Given: User types "Visit https://vuejs.org for #vue3 tips!"
Then:  "https://vuejs.org" highlighted blue + underline
  And: "#vue3" highlighted blue (no underline)
  And: Rest of text in default color
```

### Scenario 5: URL with Trailing Period

```
Given: User types "See https://example.com."
Then:  Only "https://example.com" is highlighted
  And: Period "." remains unhighlighted
```

### Scenario 6: HTML Injection Attempt

```
Given: User types "<script>alert(1)</script>"
Then:  Highlight layer contains "&lt;script&gt;alert(1)&lt;/script&gt;"
  And: No script execution occurs
```

### Scenario 7: Line Breaks

```
Given: User types:
       "Line 1
        Line 2"
Then:  Highlight layer shows:
       "Line 1<br>Line 2"
  And: Visual line breaks match textarea
```

### Scenario 8: Focus Management

```
Given: Parent component calls textareaRef.value.focus()
Then:  Inner textarea receives focus
  And: Cursor becomes visible
```

## Edge Cases

### 1. Empty String

```
Input:  ""
Output: "" (empty highlight layer)
```

### 2. Only Whitespace

```
Input:  "   \n  "
Output: "   <br>  " (whitespace preserved)
```

### 3. Multiple URLs

```
Input:  "https://a.com and https://b.com"
Output: Both URLs highlighted independently
```

### 4. URL with Fragment Like Hashtag

```
Input:  "https://example.com#section"
Output: Entire URL highlighted (# is part of URL, not hashtag)
```

### 5. Hashtag with Numbers

```
Input:  "#vue3"
Output: Highlighted (\w includes digits)
```

### 6. Double Hashtag

```
Input:  "##test"
Output: Only second # matches → "#test" highlighted
```

### 7. CJK Hashtag

```
Input:  "#日本語"
Output: Highlighted (Unicode range \u4e00-\u9fa5)
```

### 8. Very Long URL

```
Input:  "https://example.com/very/long/path/..." (500+ chars)
Output: Highlighted and wrapped consistently
```

## Testing Requirements

### Unit Tests

**Regex Coverage:**
- Test URL matches basic URLs
- Test URL excludes trailing punctuation
- Test URL includes query params and fragments
- Test hashtag matches alphanumeric
- Test hashtag matches CJK
- Test hashtag excludes space after #

**Highlighting Logic:**
- Test HTML escaping
- Test URL replacement
- Test hashtag replacement
- Test line break replacement
- Test empty string
- Test mixed content

### Component Tests

**Rendering:**
- Component renders with modelValue prop
- Highlight layer contains highlighted HTML
- Textarea contains raw text

**Events:**
- Input event updates modelValue
- Focus event forwarded to parent
- Blur event forwarded to parent

**Scroll Sync:**
- Textarea scroll updates highlight layer scrollTop
- Textarea scroll updates highlight layer scrollLeft

**Ref Exposure:**
- textareaRef is exposed
- Parent can call .focus() on ref

### Integration Tests

- Type text and verify highlighting appears
- Scroll and verify sync
- Use v-model and verify two-way binding
- Test with PostView integration

### Visual Regression Tests (Manual)

- Compare textarea and highlight alignment
- Test in Chrome light mode
- Test in Chrome dark mode
- Test in Firefox light mode
- Test in Firefox dark mode
- Test with different font sizes (if customizable)

## Success Criteria

1. All URLs and hashtags are highlighted in real-time
2. No visible lag during typing (<16ms per keystroke)
3. Scroll sync is perfect (no visible offset)
4. Component works as drop-in replacement for `<textarea>`
5. All tests pass
6. ESLint and TypeScript checks pass
7. Works in Chrome and Firefox
8. Works in light and dark modes
9. No visual misalignment issues
10. No XSS vulnerabilities
