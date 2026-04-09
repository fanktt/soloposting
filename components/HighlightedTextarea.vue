<!-- components/HighlightedTextarea.vue -->
<script lang="ts" setup>
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { findRanges, HASHTAG_REGEX, URL_REGEX } from '@/services/highlightService'

const props = defineProps<{ modelValue: string }>()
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
// it or emit model updates. Values are only synced on compositionend.
const isComposing = ref(false)

function onCompositionStart() {
  isComposing.value = true
}

function onCompositionEnd() {
  // Safari can fire compositionend without a prior compositionstart (OS-level
  // autocomplete). Guard to avoid a spurious onInput.
  if (!isComposing.value)
    return
  isComposing.value = false
  onInput()
}

// --- DOM ↔ model helpers ---
// With contenteditable="plaintext-only" + white-space: pre-wrap, newlines are
// stored as \n in text nodes (not <br>). textContent is the canonical read.

function syncEditorFromModel() {
  if (!editorRef.value)
    return
  if (isComposing.value)
    return
  if (editorRef.value.textContent !== props.modelValue)
    editorRef.value.textContent = props.modelValue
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
    const range = document.createRange()
    range.selectNodeContents(el)
    range.collapse(false)
    const sel = window.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(range)
  })
}

function onFocus() {
  isFocused.value = true
  applyHighlights()
}

function onBlur() {
  isFocused.value = false
  applyHighlights()
}

watch(() => props.modelValue, () => {
  syncEditorFromModel()
})

watch([() => props.modelValue, editorRef], () => {
  if (isComposing.value)
    return
  nextTick(applyHighlights)
})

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

onMounted(() => {
  syncEditorFromModel()
  applyHighlights()
})

onUnmounted(() => {
  clearHighlightRegistrations()
  try {
    CSS.highlights.clear()
  }
  catch {
    // no-op
  }
})

defineExpose({ editorRef, focus, focusAtEnd })
</script>

<template>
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
