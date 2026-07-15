# Design: Rich Text Highlighting

## Architecture

### Component Structure (Option A - Recommended)

```
components/
  └─ HighlightedTextarea.vue   ← New component

PostView.vue
  └─ <HighlightedTextarea
       v-model="text"
       ref="textareaRef"
       :disabled="postSuccess"
       @focus="handleTextareaFocus"
       @blur="handleTextareaBlur"
       @input="autoResize(); scheduleControls()"
     />
```

### HTML Structure

```vue
<template>
  <div class="highlighted-textarea">
    <!-- Layer 1: Colored text (below) -->
    <div 
      ref="highlightRef"
      class="highlight-layer" 
      v-html="highlightedHtml"
      aria-hidden="true"
    />
    
    <!-- Layer 2: Actual input (above) -->
    <textarea
      ref="textareaRef"
      :value="modelValue"
      class="textarea-layer"
      v-bind="$attrs"
      @input="handleInput"
      @scroll="syncScroll"
    />
  </div>
</template>
```

## Data Model

### Component Interface

```typescript
// HighlightedTextarea.vue
interface Props {
  modelValue: string
  // All other textarea props inherited via v-bind="$attrs"
}

interface Emits {
  'update:modelValue': [value: string]
  // All other textarea events forwarded
}
```

### State

```typescript
const highlightRef = ref<HTMLDivElement>()
const textareaRef = ref<HTMLTextAreaElement>()
```

### Computed Properties

```typescript
const highlightedHtml = computed(() => {
  if (!props.modelValue) return ''
  
  return props.modelValue
    // 1. Escape HTML to prevent injection
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    
    // 2. Highlight URLs (blue + underline)
    .replace(URL_REGEX, '<span class="highlight-url">$&</span>')
    
    // 3. Highlight hashtags (blue, no underline)
    .replace(HASHTAG_REGEX, '<span class="highlight-hashtag">$&</span>')
    
    // 4. Preserve line breaks
    .replace(/\n/g, '<br>')
})
```

## Regular Expressions

### URL Pattern

```typescript
// Module scope (ESLint: prefer-static-regex)
const URL_REGEX = /https?:\/\/[^\s<]+(?<![.,;:!?)])/g
```

**Explanation:**
- `https?://` - Protocol (http or https)
- `[^\s<]+` - Any character except whitespace or `<`
- `(?<![.,;:!?)])` - Negative lookbehind: exclude trailing punctuation

**Test Cases:**
```
"Check https://example.com."      → "https://example.com"  ✓
"(see https://example.com)"       → "https://example.com"  ✓
"https://example.com/path?id=1"   → Full URL               ✓
"Visit https://github.com/repo#readme" → Full URL with #   ✓
```

### Hashtag Pattern

```typescript
const HASHTAG_REGEX = /#[\w\u4e00-\u9fa5]+/g
```

**Explanation:**
- `#` - Literal hashtag symbol
- `[\w\u4e00-\u9fa5]+` - Word characters + CJK Unicode range

**Test Cases:**
```
"#vue3"          → ✓ Matches
"#OpenSource"    → ✓ Matches
"#中文標籤"       → ✓ Matches
"#tag_name"      → ✓ Matches
"# space"        → ✗ No match (space after #)
"##double"       → Only matches second # (first is not followed by \w)
```

## Styling

### Core Layout CSS

```css
.highlighted-textarea {
  position: relative;
  width: 100%;
}

.highlight-layer,
.textarea-layer {
  /* ⚠️ CRITICAL: These must be identical */
  font-family: inherit;
  font-size: 19px;
  line-height: 1.6;
  padding: 0;
  margin: 0;
  border: none;
  width: 100%;
  box-sizing: border-box;
  white-space: pre-wrap;
  word-wrap: break-word;
  overflow-wrap: break-word;
  
  /* Font rendering consistency */
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

.textarea-layer {
  position: relative;
  z-index: 2;
  
  /* Make text transparent but keep cursor visible */
  background: transparent;
  color: transparent;
  caret-color: var(--color-text);
  
  /* Standard textarea styles */
  resize: none;
  outline: none;
}

.highlight-layer {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
  
  /* Visible text with inherited color */
  color: var(--color-text);
  
  /* Don't block textarea interaction */
  pointer-events: none;
  
  /* Prevent user selection */
  user-select: none;
}
```

### Highlight Colors

```css
.highlight-url {
  color: var(--color-accent);
  text-decoration: underline;
}

.highlight-hashtag {
  color: var(--color-accent);
  text-decoration: none;
}

/* Note: --color-accent automatically adapts to light/dark mode:
   Dark mode: #e8a317 (gold)
   Light mode: #c48a12 (darker gold)
*/
```

### Text Selection

```css
.textarea-layer::selection {
  background: rgba(0, 123, 255, 0.3);
  color: transparent;  /* Keep text transparent */
}
```

## Logic Implementation

### Input Handling

```typescript
function handleInput(event: Event) {
  const target = event.target as HTMLTextAreaElement
  emit('update:modelValue', target.value)
}
```

### Scroll Synchronization

```typescript
function syncScroll() {
  const textarea = textareaRef.value
  const highlight = highlightRef.value
  if (textarea && highlight) {
    highlight.scrollTop = textarea.scrollTop
    highlight.scrollLeft = textarea.scrollLeft
  }
}
```

**When to call:**
- On `@scroll` event from textarea
- After programmatic text changes (draft load, insert page link)

### Height Synchronization

The textarea's height is controlled by PostView's existing `autoResize()` function. The highlight layer's height follows automatically because:
1. It's positioned absolutely
2. Its content height grows with the same text
3. No explicit height management needed

**Integration:**
```typescript
// In PostView.vue
function autoResize() {
  const el = textareaRef.value?.$el?.querySelector('textarea')  // Get inner textarea
  if (!el) return
  // ... existing resize logic
}
```

## Component API

### Props

```typescript
defineProps<{
  modelValue: string
}>()

// Inherit all native textarea attributes
defineOptions({
  inheritAttrs: true
})
```

### Emits

```typescript
defineEmits<{
  'update:modelValue': [value: string]
}>()

// Forward all native events via v-on="$attrs"
```

### Exposed Refs (for PostView)

```typescript
defineExpose({
  textareaRef,  // Allow PostView to call .focus(), etc.
})
```

## Integration with PostView

### Minimal Changes Required

**Before:**
```vue
<textarea
  ref="textareaRef"
  v-model="text"
  :disabled="postSuccess"
  @focus="handleTextareaFocus"
  @blur="handleTextareaBlur"
  @input="autoResize(); scheduleControls()"
/>
```

**After:**
```vue
<HighlightedTextarea
  ref="textareaRef"
  v-model="text"
  :disabled="postSuccess"
  @focus="handleTextareaFocus"
  @blur="handleTextareaBlur"
  @input="autoResize(); scheduleControls()"
/>
```

### Updates to autoResize

```typescript
function autoResize() {
  // Handle both raw textarea and HighlightedTextarea component
  const textarea = textareaRef.value?.$el?.querySelector('textarea') 
    ?? textareaRef.value
  
  if (!textarea) return
  
  // ... existing logic unchanged
}
```

### Updates to focusTextarea

```typescript
function focusTextarea() {
  nextTick(() => {
    const textarea = textareaRef.value?.$el?.querySelector('textarea') 
      ?? textareaRef.value
    textarea?.focus()
  })
}
```

## Edge Cases & Solutions

### 1. Font Rendering Differences

**Problem:** Slight pixel differences between textarea and highlight layer text

**Solution:**
- Use `-webkit-font-smoothing: antialiased` for consistency
- Test on multiple browsers/OS
- Accept minor sub-pixel differences (visually unnoticeable)

### 2. Emoji Width

**Problem:** Emoji might have different widths across systems

**Solution:**
- Use system font for both layers (inherit from parent)
- Browser handles emoji rendering consistently within same element

### 3. Very Long URLs

**Problem:** URLs that don't wrap naturally might cause overflow

**Solution:**
- `word-wrap: break-word` and `overflow-wrap: break-word` handle this
- Both layers have same wrapping behavior

### 4. Rapid Typing Performance

**Problem:** Re-computing highlightedHtml on every keystroke

**Solution:**
- Vue's computed property is already efficient (only recalculates when `modelValue` changes)
- Regex operations on <500 chars are negligible (<1ms)
- If needed: debounce highlighting by 16ms (1 frame)

### 5. Scroll During Resize

**Problem:** When autoResize changes height, scroll position might jump

**Solution:**
- Call `syncScroll()` after every resize
- Already handled by existing `watch(text, ...)` in PostView

## Testing Strategy

### Unit Tests

**Regex Tests:**
```typescript
describe('URL_REGEX', () => {
  it('matches basic URLs', () => {
    expect('https://example.com'.match(URL_REGEX)?.[0])
      .toBe('https://example.com')
  })
  
  it('excludes trailing punctuation', () => {
    expect('Check https://example.com.'.match(URL_REGEX)?.[0])
      .toBe('https://example.com')
  })
  
  it('includes query parameters', () => {
    expect('https://example.com/path?id=1'.match(URL_REGEX)?.[0])
      .toBe('https://example.com/path?id=1')
  })
})

describe('HASHTAG_REGEX', () => {
  it('matches ASCII hashtags', () => {
    expect('#vue3'.match(HASHTAG_REGEX)?.[0]).toBe('#vue3')
  })
  
  it('matches CJK hashtags', () => {
    expect('#中文'.match(HASHTAG_REGEX)?.[0]).toBe('#中文')
  })
  
  it('does not match # with space', () => {
    expect('# space'.match(HASHTAG_REGEX)).toBeNull()
  })
})
```

**Highlighting Logic:**
```typescript
describe('highlightedHtml', () => {
  it('escapes HTML', () => {
    const result = highlight('<script>alert(1)</script>')
    expect(result).not.toContain('<script>')
    expect(result).toContain('&lt;script&gt;')
  })
  
  it('highlights URLs', () => {
    const result = highlight('Visit https://example.com')
    expect(result).toContain('class="highlight-url"')
  })
  
  it('highlights hashtags', () => {
    const result = highlight('Check #vue3')
    expect(result).toContain('class="highlight-hashtag"')
  })
})
```

### Component Tests

```typescript
describe('HighlightedTextarea', () => {
  it('renders highlight layer with colored text', () => {
    const wrapper = mount(HighlightedTextarea, {
      props: { modelValue: 'https://example.com #test' }
    })
    expect(wrapper.find('.highlight-layer').html())
      .toContain('highlight-url')
    expect(wrapper.find('.highlight-layer').html())
      .toContain('highlight-hashtag')
  })
  
  it('syncs scroll on textarea scroll', async () => {
    const wrapper = mount(HighlightedTextarea, {
      props: { modelValue: 'long text...' }
    })
    const textarea = wrapper.find('textarea').element
    const highlight = wrapper.find('.highlight-layer').element
    
    textarea.scrollTop = 100
    await textarea.dispatchEvent(new Event('scroll'))
    
    expect(highlight.scrollTop).toBe(100)
  })
  
  it('emits update:modelValue on input', async () => {
    const wrapper = mount(HighlightedTextarea, {
      props: { modelValue: '' }
    })
    const textarea = wrapper.find('textarea')
    await textarea.setValue('new text')
    
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['new text'])
  })
})
```

### Integration Tests

- Type text with URLs and hashtags, verify highlighting appears
- Scroll long text, verify sync
- Use autoResize, verify height updates
- Test with focus mode enabled
- Test with slash commands
- Test draft load and insert page link

### Manual Testing Checklist

- [ ] URLs highlighted in blue with underline
- [ ] Hashtags highlighted in blue without underline
- [ ] Cursor visible and positioned correctly
- [ ] Text selection works normally
- [ ] Undo/Redo works (browser native)
- [ ] Paste works (plain text)
- [ ] autoResize still works
- [ ] Focus mode transitions work
- [ ] Slash commands still trigger
- [ ] Light mode colors correct
- [ ] Dark mode colors correct
- [ ] Chrome: all features work
- [ ] Firefox: all features work

## Performance Considerations

### Regex Performance

- URL_REGEX and HASHTAG_REGEX run on every text change
- For typical post length (500 chars), each regex takes <0.1ms
- Total highlighting overhead: ~0.2-0.5ms per keystroke
- **Acceptable**: No user-perceivable lag

### Memory

- Highlight layer duplicates text content as HTML
- For 500 char post: ~1KB additional DOM
- **Negligible**: Orders of magnitude smaller than other components

### Debouncing (Optional)

If performance becomes an issue:
```typescript
const debouncedHighlight = computed(() => {
  // Use useDebounceFn from @vueuse/core if needed
  return debounce(() => highlightedHtml.value, 16)  // 1 frame
})
```

**Recommendation**: Don't optimize prematurely. Current approach is fast enough.
