<script lang="ts" setup>
import { computed, ref } from 'vue'

const props = defineProps<{
  modelValue: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

// Regular expressions (module scope per ESLint rules)
// URL: Must NOT be immediately preceded by alphanumeric (allows punctuation like "url:")
const URL_REGEX = /(?<![a-z\d])(https?:\/\/[^\s<]+)(?<![.,;:!?)])/gi
// Hashtag: Must NOT be preceded by word characters or # (to avoid "tag#test" or "##test")
const HASHTAG_REGEX = /(?<![#\w])(#[\w\u4E00-\u9FA5]+)/g
const RE_AMP = /&/g
const RE_LT = /</g
const RE_GT = />/g
const RE_NEWLINE = /\n/g

// Refs
const highlightRef = ref<HTMLDivElement>()
const textareaRef = ref<HTMLTextAreaElement>()

// Computed highlighted HTML
const highlightedHtml = computed(() => {
  if (!props.modelValue)
    return ''

  return props.modelValue
    // Escape HTML entities
    .replace(RE_AMP, '&amp;')
    .replace(RE_LT, '&lt;')
    .replace(RE_GT, '&gt;')
    // Highlight URLs
    .replace(URL_REGEX, '<span class="highlight-url">$&</span>')
    // Highlight hashtags
    .replace(HASHTAG_REGEX, '<span class="highlight-hashtag">$&</span>')
    // Preserve line breaks
    .replace(RE_NEWLINE, '<br>')
})

// Input handler
function handleInput(event: Event) {
  const target = event.target as HTMLTextAreaElement
  emit('update:modelValue', target.value)
}

// Scroll synchronization
function syncScroll() {
  const textarea = textareaRef.value
  const highlight = highlightRef.value
  if (textarea && highlight) {
    highlight.scrollTop = textarea.scrollTop
    highlight.scrollLeft = textarea.scrollLeft
  }
}

// Expose textarea ref for parent component access
defineExpose({
  textareaRef,
})
</script>

<template>
  <div class="ht-wrapper">
    <!-- Textarea layer -->
    <textarea
      ref="textareaRef"
      :value="modelValue"
      class="ht-textarea"
      v-bind="$attrs"
      @input="handleInput"
      @scroll="syncScroll"
    />

    <!-- Highlight layer (absolutely positioned behind textarea) -->
    <div
      ref="highlightRef"
      aria-hidden="true"
      class="ht-highlight"
      v-html="highlightedHtml"
    />
  </div>
</template>

<style scoped>
.ht-wrapper {
  position: relative;
  width: 100%;
}

/* Textarea with transparent text - this defines the size */
.ht-textarea {
  /* Layout from PostView .textarea */
  position: relative;
  z-index: 2;
  display: block;
  width: 100%;
  resize: none;
  overflow-y: auto;
  scrollbar-gutter: stable;
  max-height: 60vh;

  /* Reset styles */
  background: transparent;
  border: none;
  outline: none;
  margin: 0;
  padding: 0;
  box-sizing: border-box;

  /* Text rendering */
  font-size: 19px;
  font-family: inherit;
  line-height: 1.6;
  white-space: pre-wrap;
  word-wrap: break-word;

  /* Transparent text, visible caret */
  color: transparent;
  caret-color: var(--color-text);

  /* Match highlight layer rendering */
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;

  /* Custom scrollbar */
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.3) transparent;
}

/* Light mode scrollbar */
:root.light .ht-textarea {
  scrollbar-color: rgba(0, 0, 0, 0.2) transparent;
}

.ht-textarea::selection {
  background: rgba(218, 165, 32, 0.35);
}

.ht-textarea:disabled {
  opacity: 0.4;
}

/* Highlight layer - absolutely positioned to match textarea exactly */
.ht-highlight {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 1;

  /* Non-interactive */
  pointer-events: none;
  user-select: none;
  overflow: auto;
  scrollbar-gutter: stable;
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;

  /* Text rendering - MUST match textarea exactly */
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-size: 19px;
  font-family: inherit;
  line-height: 1.6;
  white-space: pre-wrap;
  word-wrap: break-word;

  /* Visible text */
  color: var(--color-text);

  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

/* Syntax highlighting colors */
.ht-highlight :deep(.highlight-url) {
  color: var(--color-accent);
  text-decoration: underline;
  text-underline-offset: 0.2em;
}

.ht-highlight :deep(.highlight-hashtag) {
  color: var(--color-accent);
}
</style>
