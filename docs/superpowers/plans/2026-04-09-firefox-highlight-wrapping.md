# Firefox Highlight Wrapping Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reduce Firefox-only layout jumps caused by URL and hashtag highlighting while preserving the current native `contenteditable="plaintext-only"` editing model.

**Architecture:** Keep the existing plain-text editor and range calculation intact. Introduce an editor focus state inside `HighlightedTextarea.vue`, register separate highlight names for editing vs display modes, and apply conservative color-only styling while focused so Firefox is less likely to reflow surrounding text.

**Tech Stack:** Vue 3, WXT, Vitest, CSS Custom Highlight API, TypeScript

---

## File Map

- Modify: `components/HighlightedTextarea.vue`
  - Add internal focus state.
  - Switch registered highlight names based on focus state.
  - Clear stale highlight names when mode changes.
  - Keep URL underline only for display mode.
- Modify: `components/__tests__/HighlightedTextarea.test.ts`
  - Add regression tests for editing/display highlight registration.
  - Add regression test that internal focus/blur handling does not break parent listeners.

### Task 1: Add Regression Tests For Highlight Modes

**Files:**
- Modify: `components/__tests__/HighlightedTextarea.test.ts`
- Test: `components/__tests__/HighlightedTextarea.test.ts`

- [ ] **Step 1: Write the failing tests for focus-driven highlight names**

Add these test cases near the existing highlight tests:

```ts
  it('uses display highlight names by default and editing names while focused', async () => {
    const wrapper = mount(HighlightedTextarea, {
      props: { modelValue: 'hello https://example.com #vue3' },
    })

    highlightSet.mockClear()

    const editor = wrapper.get('[role="textbox"]')
    await editor.trigger('focus')
    await nextTick()

    expect(highlightSet).toHaveBeenNthCalledWith(1, 'highlight-url-editing', expect.any(HighlightMock))
    expect(highlightSet).toHaveBeenNthCalledWith(2, 'highlight-hashtag-editing', expect.any(HighlightMock))

    highlightSet.mockClear()

    await editor.trigger('blur')
    await nextTick()

    expect(highlightSet).toHaveBeenNthCalledWith(1, 'highlight-url-display', expect.any(HighlightMock))
    expect(highlightSet).toHaveBeenNthCalledWith(2, 'highlight-hashtag-display', expect.any(HighlightMock))
  })
```

```ts
  it('preserves parent focus and blur listeners while toggling highlight mode', async () => {
    const onFocus = vi.fn()
    const onBlur = vi.fn()

    const wrapper = mount(HighlightedTextarea, {
      props: { modelValue: 'https://example.com #vue3' },
      attrs: {
        onFocus,
        onBlur,
      },
    })

    const editor = wrapper.get('[role="textbox"]')
    await editor.trigger('focus')
    await editor.trigger('blur')

    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(onBlur).toHaveBeenCalledTimes(1)
  })
```

- [ ] **Step 2: Run the component test file and confirm failure**

Run:

```bash
pnpm test components/__tests__/HighlightedTextarea.test.ts
```

Expected:
- FAIL because the component still registers `highlight-url` / `highlight-hashtag`
- FAIL because there is no internal focus-state-driven highlight switching yet

- [ ] **Step 3: Tighten the existing highlight expectation to the new display names**

Update the current prop-change test so it asserts the new default, non-focused names:

```ts
  it('reapplies url and hashtag highlights after prop changes', async () => {
    const wrapper = mount(HighlightedTextarea, {
      props: { modelValue: '' },
    })

    highlightSet.mockClear()

    await wrapper.setProps({
      modelValue: 'hello\nhttps://example.com\n#vue3',
    })
    await nextTick()

    expect(highlightSet).toHaveBeenCalledTimes(2)
    expect(highlightSet).toHaveBeenNthCalledWith(1, 'highlight-url-display', expect.any(HighlightMock))
    expect(highlightSet).toHaveBeenNthCalledWith(2, 'highlight-hashtag-display', expect.any(HighlightMock))
  })
```

- [ ] **Step 4: Re-run the same test file to keep it red for the right reason**

Run:

```bash
pnpm test components/__tests__/HighlightedTextarea.test.ts
```

Expected:
- FAIL only because production code has not been updated yet

- [ ] **Step 5: Commit the red tests**

```bash
git add components/__tests__/HighlightedTextarea.test.ts
git commit -m "test: cover highlight modes during editing"
```

### Task 2: Implement Focus-Aware Highlight Registration

**Files:**
- Modify: `components/HighlightedTextarea.vue`
- Test: `components/__tests__/HighlightedTextarea.test.ts`

- [ ] **Step 1: Add internal focus state and highlight name constants**

Near the existing refs at the top of `components/HighlightedTextarea.vue`, add:

```ts
const editorRef = ref<HTMLDivElement>()
const isFocused = ref(false)

const URL_DISPLAY_HIGHLIGHT = 'highlight-url-display'
const URL_EDITING_HIGHLIGHT = 'highlight-url-editing'
const HASHTAG_DISPLAY_HIGHLIGHT = 'highlight-hashtag-display'
const HASHTAG_EDITING_HIGHLIGHT = 'highlight-hashtag-editing'

function clearHighlightRegistrations() {
  try {
    CSS.highlights.delete(URL_DISPLAY_HIGHLIGHT)
    CSS.highlights.delete(URL_EDITING_HIGHLIGHT)
    CSS.highlights.delete(HASHTAG_DISPLAY_HIGHLIGHT)
    CSS.highlights.delete(HASHTAG_EDITING_HIGHLIGHT)
  }
  catch {
    // no-op
  }
}
```

- [ ] **Step 2: Add internal focus and blur handlers**

Add these functions below `focusAtEnd()`:

```ts
function onFocus() {
  isFocused.value = true
  applyHighlights()
}

function onBlur() {
  isFocused.value = false
  applyHighlights()
}
```

Update the template root so the component listens for focus changes itself while still allowing parent listeners passed through `$attrs` to run:

```vue
  <div
    ref="editorRef"
    v-bind="$attrs"
    class="highlighted-editor"
    role="textbox"
    aria-multiline="true"
    aria-label="Compose status"
    :contenteditable="$attrs.disabled ? false : 'plaintext-only'"
    @focus="onFocus"
    @blur="onBlur"
    @input="onInput"
    @compositionstart="onCompositionStart"
    @compositionend="onCompositionEnd"
  />
```

- [ ] **Step 3: Register editing or display highlight names based on focus state**

Replace the body of `applyHighlights()` with:

```ts
function applyHighlights() {
  if (!editorRef.value)
    return

  const text = props.modelValue
  const urlRanges = findRanges(text, URL_REGEX, editorRef.value)
  const hashtagRanges = findRanges(text, HASHTAG_REGEX, editorRef.value)
  const urlHighlightName = isFocused.value ? URL_EDITING_HIGHLIGHT : URL_DISPLAY_HIGHLIGHT
  const hashtagHighlightName = isFocused.value ? HASHTAG_EDITING_HIGHLIGHT : HASHTAG_DISPLAY_HIGHLIGHT

  try {
    clearHighlightRegistrations()
    CSS.highlights.set(urlHighlightName, new Highlight(...urlRanges))
    CSS.highlights.set(hashtagHighlightName, new Highlight(...hashtagRanges))
  }
  catch {
    // CSS.highlights not supported — graceful no-op
  }
}
```

- [ ] **Step 4: Update unmount cleanup to remove all registered names**

Change the teardown block to:

```ts
onUnmounted(() => {
  clearHighlightRegistrations()
  try {
    CSS.highlights.clear()
  }
  catch {
    // no-op
  }
})
```

- [ ] **Step 5: Replace the single highlight CSS rules with editing/display variants**

Replace the current bottom `<style>` block with:

```css
::highlight(highlight-url-display) {
  color: var(--color-accent);
  text-decoration: underline;
  text-underline-offset: 3px;
}

::highlight(highlight-url-editing) {
  color: var(--color-accent);
}

::highlight(highlight-hashtag-display) {
  color: var(--color-accent);
}

::highlight(highlight-hashtag-editing) {
  color: var(--color-accent);
}
```

- [ ] **Step 6: Run the focused component tests and confirm they pass**

Run:

```bash
pnpm test components/__tests__/HighlightedTextarea.test.ts
```

Expected:
- PASS
- Focus/blur tests confirm the mode switch works
- Existing textContent and `plaintext-only` tests still pass

- [ ] **Step 7: Commit the implementation**

```bash
git add components/HighlightedTextarea.vue components/__tests__/HighlightedTextarea.test.ts
git commit -m "fix: reduce firefox highlight reflow while editing"
```

### Task 3: Verify Full Regression Surface

**Files:**
- Modify: none
- Test: `components/__tests__/HighlightedTextarea.test.ts`

- [ ] **Step 1: Run the full automated verification suite**

Run:

```bash
pnpm test
pnpm run compile
pnpm lint
```

Expected:
- Vitest passes
- `vue-tsc --noEmit` passes
- ESLint passes

- [ ] **Step 2: Perform manual browser verification in Chrome and Firefox**

Check these cases in both browsers:

1. Insert `title + url` into an empty editor.
2. Add `#中央社` inside the title.
3. Confirm Firefox no longer shows a large extra line-wrap jump when the hashtag becomes highlighted.
4. Confirm URL still highlights correctly while focused and still looks readable when blurred.
5. Confirm copy/paste, IME input, and multi-line entry still behave normally.

- [ ] **Step 3: If Firefox still reflows heavily, apply the documented fallback instead of broad refactoring**

Fallback change to make before any larger redesign:

```css
::highlight(highlight-url-display) {
  color: var(--color-accent);
}
```

This removes underline from Firefox-facing display mode too. Do not introduce overlays, DOM wrappers, or text mutations in this task.

- [ ] **Step 4: Re-run the full automated verification suite after any fallback adjustment**

Run:

```bash
pnpm test
pnpm run compile
pnpm lint
```

Expected:
- All commands still pass after the conservative fallback

- [ ] **Step 5: Commit the fallback adjustment only if Step 3 changed code**

If the fallback was needed:

```bash
git add components/HighlightedTextarea.vue
git commit -m "fix: keep firefox url highlights conservative"
```

If no fallback was needed, do not create an additional commit. Task 2 already contains the final functional change.
