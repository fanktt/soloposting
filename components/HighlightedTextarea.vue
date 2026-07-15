<!-- components/HighlightedTextarea.vue -->
<script lang="ts" setup>
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { buildTextNodeMap } from '@/services/editorContentService'
import { findHighlightSpans, spansToRanges } from '@/services/highlightService'

const props = withDefaults(defineProps<{
  modelValue: string
  disabled?: boolean
  ariaLabel?: string
}>(), {
  disabled: false,
  ariaLabel: 'Compose status',
})

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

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

// --- Composition (IME) state ---
// During active composition the browser owns the DOM — we must not write to
// it or emit model updates. Values are only reconciled on compositionend.
const isComposing = ref(false)
// External modelValue writes that arrive mid-composition are deferred; the
// model wins over in-progress composition text when composition ends.
let hasPendingExternalModel = false
// Blocks queued via appendBlock() while composing (or awaiting a fresh model).
const pendingBlocks: string[] = []

function onCompositionStart() {
  isComposing.value = true
}

function onCompositionEnd() {
  // Safari can fire compositionend without a prior compositionstart (OS-level
  // autocomplete). Guard to avoid a spurious onInput.
  if (!isComposing.value)
    return
  isComposing.value = false
  if (hasPendingExternalModel) {
    hasPendingExternalModel = false
    syncEditorFromModel()
    nextTick(applyHighlights)
  }
  else {
    onInput()
  }
  if (pendingBlocks.length)
    nextTick(flushPendingBlocks)
}

// --- DOM ↔ model helpers ---
// With contenteditable="plaintext-only" + white-space: pre-wrap, newlines are
// stored as \n in text nodes (not <br>). textContent is the canonical read.

function setCaretToEnd() {
  const el = editorRef.value
  if (!el)
    return
  const range = document.createRange()
  range.selectNodeContents(el)
  range.collapse(false)
  const sel = window.getSelection()
  sel?.removeAllRanges()
  sel?.addRange(range)
}

function syncEditorFromModel() {
  const el = editorRef.value
  if (!el)
    return
  if (el.textContent === props.modelValue)
    return
  const hadFocus = document.activeElement === el
  el.textContent = props.modelValue
  // A full textContent rewrite collapses the selection to the start; keep the
  // caret usable when the editor was being edited.
  if (hadFocus)
    setCaretToEnd()
}

function onInput() {
  if (!editorRef.value)
    return
  if (isComposing.value)
    return
  const newVal = editorRef.value.textContent ?? ''
  if (newVal !== props.modelValue)
    emit('update:modelValue', newVal)
}

function focus() {
  nextTick(() => editorRef.value?.focus())
}

function focusAtEnd() {
  nextTick(() => {
    const el = editorRef.value
    if (!el)
      return
    el.focus()
    setCaretToEnd()
  })
}

// Append a block of text after the current content (blank line between).
// Safe against IME composition and same-tick model writes: the append is
// resolved on the next tick, when props.modelValue is guaranteed fresh.
function appendBlock(snippet: string) {
  pendingBlocks.push(snippet)
  if (!isComposing.value)
    nextTick(flushPendingBlocks)
}

function flushPendingBlocks() {
  if (isComposing.value || pendingBlocks.length === 0)
    return
  const blocks = pendingBlocks.splice(0)
  let next = props.modelValue
  for (const snippet of blocks)
    next = next ? `${next}\n\n${snippet}` : snippet
  emit('update:modelValue', next)
  focusAtEnd()
}

function onFocus() {
  isFocused.value = true
  if (!isComposing.value)
    applyHighlights()
}

function onBlur() {
  isFocused.value = false
  if (!isComposing.value)
    applyHighlights()
}

watch(() => props.modelValue, () => {
  if (isComposing.value) {
    hasPendingExternalModel = true
    return
  }
  syncEditorFromModel()
  nextTick(applyHighlights)
})

function applyHighlights() {
  const el = editorRef.value
  if (!el)
    return

  const spans = findHighlightSpans(props.modelValue)
  const map = buildTextNodeMap(el)
  const urlHighlightName = isFocused.value ? URL_EDITING_HIGHLIGHT : URL_DISPLAY_HIGHLIGHT
  const hashtagHighlightName = isFocused.value ? HASHTAG_EDITING_HIGHLIGHT : HASHTAG_DISPLAY_HIGHLIGHT

  try {
    clearHighlightRegistrations()
    CSS.highlights.set(urlHighlightName, new Highlight(...spansToRanges(spans.url, map)))
    CSS.highlights.set(hashtagHighlightName, new Highlight(...spansToRanges(spans.hashtag, map)))
  }
  catch {
    // CSS.highlights not supported — graceful no-op
  }
}

onMounted(() => {
  syncEditorFromModel()
  applyHighlights()
})

onUnmounted(() => {
  clearHighlightRegistrations()
})

defineExpose({ focus, focusAtEnd, appendBlock })
</script>

<template>
  <div
    ref="editorRef"
    v-bind="$attrs"
    class="highlighted-editor"
    role="textbox"
    aria-multiline="true"
    :aria-label="ariaLabel"
    :aria-disabled="disabled || undefined"
    :contenteditable="disabled ? 'false' : 'plaintext-only'"
    @focus="onFocus"
    @blur="onBlur"
    @input="onInput"
    @compositionstart="onCompositionStart"
    @compositionend="onCompositionEnd"
  />
</template>

<style scoped>
.highlighted-editor {
  width: 100%;
  resize: none;
  overflow-y: auto;
  min-height: 1.6em;
  max-height: 60vh;
  background: transparent;
  border: none;
  outline: none;
  caret-color: var(--color-text);
  color: var(--color-text);
  font-size: var(--text-lg);
  font-family: inherit;
  padding: 0;
  padding-right: var(--space-2);
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  scrollbar-width: thin;
  scrollbar-color: var(--color-scrollbar-thumb) transparent;
  scrollbar-gutter: stable;
}
.highlighted-editor[contenteditable='false'] {
  opacity: 0.4;
}

.highlighted-editor::-webkit-scrollbar {
  width: 6px;
}
.highlighted-editor::-webkit-scrollbar-track {
  background: transparent;
}
.highlighted-editor::-webkit-scrollbar-thumb {
  background: var(--color-scrollbar-thumb);
  border-radius: 3px;
}
.highlighted-editor::-webkit-scrollbar-thumb:hover {
  background: var(--color-scrollbar-thumb);
}
</style>

<style>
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
</style>
