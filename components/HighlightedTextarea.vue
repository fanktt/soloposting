<script lang="ts" setup>
import { computed, ref } from 'vue'
import { highlightText } from './highlightText'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  modelValue: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

// Refs
const textareaRef = ref<HTMLTextAreaElement>()
const highlightRef = ref<HTMLDivElement>()

// Computed highlighted HTML
const highlightedHtml = computed(() => highlightText(props.modelValue))

// Input handler
function handleInput(event: Event) {
  const target = event.target as HTMLTextAreaElement
  emit('update:modelValue', target.value)
}

// Expose refs for parent component access
defineExpose({
  textareaRef,
  highlightRef,
})
</script>

<template>
  <div class="ht-wrapper">
    <textarea
      ref="textareaRef"
      :value="modelValue"
      class="ht-textarea"
      v-bind="$attrs"
      @input="handleInput"
    />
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
  display: grid;
  max-height: 60vh;
  overflow-x: hidden;
  overflow-y: auto;
  width: 100%;

  /* Custom scrollbar on wrapper */
  scrollbar-width: thin;
  scrollbar-color: var(--color-scrollbar-thumb) transparent;
}

/* Both layers overlap in the same grid cell */
.ht-textarea,
.ht-highlight {
  grid-area: 1 / 1 / 2 / 2;
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-size: var(--text-lg);
  font-family: inherit;
  line-height: 1.6;
  white-space: pre-wrap;
  word-wrap: break-word;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

.ht-textarea {
  position: relative;
  z-index: 2;
  display: block;
  width: 100%;
  resize: none;
  overflow: hidden;
  background: transparent;
  border: none;
  outline: none;
  color: transparent;
  caret-color: var(--color-text);
  appearance: none;
}

.ht-textarea::selection {
  background: rgba(232, 163, 23, 0.35); /* fallback for browsers without color-mix */
  background: color-mix(in srgb, var(--color-accent) 35%, transparent);
}

.ht-textarea:disabled {
  opacity: 0.4;
}

.ht-highlight {
  align-self: start; /* Don't stretch to grid cell height; keeps scrollHeight = content height */
  z-index: 1;
  pointer-events: none;
  user-select: none;
  color: var(--color-text);
  width: 100%;
  overflow: hidden;
}

/* Forced-colors (Windows High Contrast) fallback:
   transparent text becomes CanvasText, causing double rendering.
   Hide the highlight layer and restore textarea text color. */
@media (forced-colors: active) {
  .ht-textarea {
    color: CanvasText;
  }
  .ht-highlight {
    display: none;
  }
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
