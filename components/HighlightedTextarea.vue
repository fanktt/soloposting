<!-- components/HighlightedTextarea.vue -->
<script lang="ts" setup>
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { editorHtmlFromText, editorTextFromElement } from '@/services/editorContentService'
import { findRanges, HASHTAG_REGEX, URL_REGEX } from '@/services/highlightService'

const props = defineProps<{ modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const editorRef = ref<HTMLDivElement>()
const isComposing = ref(false)

function syncEditorFromModel() {
  if (!editorRef.value)
    return
  if (isComposing.value)
    return
  const current = editorTextFromElement(editorRef.value)
  if (current !== props.modelValue)
    editorRef.value.innerHTML = editorHtmlFromText(props.modelValue)
}

function onInput() {
  if (!editorRef.value)
    return
  if (isComposing.value)
    return
  emit('update:modelValue', editorTextFromElement(editorRef.value))
}

function onKeydown(e: KeyboardEvent) {
  if (e.isComposing)
    return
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

watch(() => props.modelValue, () => {
  syncEditorFromModel()
})

watch([() => props.modelValue, editorRef], () => {
  nextTick(applyHighlights)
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

onMounted(() => {
  syncEditorFromModel()
  applyHighlights()
})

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
    v-bind="$attrs"
    class="highlighted-editor"
    role="textbox"
    aria-multiline="true"
    aria-label="Compose status"
    :contenteditable="!$attrs.disabled"
    @input="onInput"
    @keydown="onKeydown"
    @paste="onPaste"
    @compositionstart="isComposing = true"
    @compositionend="isComposing = false; onInput()"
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
  word-wrap: break-word;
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
::highlight(highlight-url) {
  color: var(--color-accent);
  text-decoration: underline;
  text-underline-offset: 3px;
}
::highlight(highlight-hashtag) {
  color: var(--color-accent);
}
</style>
