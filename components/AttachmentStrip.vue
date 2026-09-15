<!-- components/AttachmentStrip.vue -->
<script lang="ts" setup>
import type { Attachment } from '@/composables/useMediaAttachments'
import { computed, nextTick, ref } from 'vue'

const props = defineProps<{
  attachments: Attachment[]
  disabled?: boolean
  descriptionLimit: number
  showAltValidation?: boolean
}>()

const emit = defineEmits<{
  removeAttachment: [localId: number]
  updateAlt: [localId: number, alt: string]
  toggled: [expanded: boolean]
}>()

const expandedId = ref<number | null>(null)
const altInputRef = ref<HTMLTextAreaElement>()

const expanded = computed(() =>
  props.attachments.find(a => a.localId === expandedId.value) ?? null)
const altNeedsAttention = computed(() =>
  !!expanded.value && !!props.showAltValidation && !expanded.value.alt.trim())

function toggleExpanded(localId: number) {
  const wasExpanded = expandedId.value === localId
  expandedId.value = wasExpanded ? null : localId
  emit('toggled', !wasExpanded)
}

function collapse() {
  expandedId.value = null
}

function onAltInput(localId: number, event: Event) {
  emit('updateAlt', localId, (event.target as HTMLTextAreaElement).value)
}

function remove(localId: number) {
  expandedId.value = null
  emit('removeAttachment', localId)
}

function thumbLabel(a: Attachment): string {
  return a.alt.trim() ? `Image: ${a.alt}` : 'Image, alt text missing'
}

function expand(localId: number) {
  expandedId.value = localId
  emit('toggled', true)
}

function revealFirstMissingAlt(focus = false) {
  const missing = props.attachments.find(a => !a.alt.trim())
  if (!missing)
    return
  expand(missing.localId)
  if (focus)
    nextTick(() => altInputRef.value?.focus())
}

defineExpose({ collapse, expand, revealFirstMissingAlt })
</script>

<template>
  <div class="attachment-strip">
    <div class="thumbs">
      <button
        v-for="a in attachments"
        :key="a.localId"
        type="button"
        class="thumb"
        :class="{ selected: expandedId === a.localId, failed: a.status === 'error' }"
        :disabled="disabled"
        :aria-expanded="expandedId === a.localId"
        :aria-label="thumbLabel(a)"
        @click="toggleExpanded(a.localId)"
      >
        <img :src="a.previewUrl" alt="">
        <span v-if="a.status === 'uploading'" class="badge spinner" role="status" aria-label="Uploading" />
        <span v-else-if="a.status === 'uploaded'" class="badge done" aria-label="Uploaded">✓</span>
        <span v-else-if="a.status === 'error' || !a.alt.trim()" class="badge warn" aria-label="Needs attention">!</span>
      </button>
    </div>

    <div v-if="expanded" class="alt-editor">
      <p v-if="expanded.error" class="attach-error" role="alert">
        {{ expanded.error }}
      </p>
      <textarea
        ref="altInputRef"
        class="alt-input"
        :class="{ invalid: altNeedsAttention }"
        :value="expanded.alt"
        :maxlength="descriptionLimit"
        :disabled="disabled"
        placeholder="Describe the image (required)"
        rows="2"
        aria-label="Image alt text"
        aria-required="true"
        :aria-invalid="altNeedsAttention || undefined"
        :aria-describedby="altNeedsAttention ? 'alt-required-message' : undefined"
        required
        @input="onAltInput(expanded.localId, $event)"
      />
      <p v-if="altNeedsAttention" id="alt-required-message" class="alt-required" role="alert">
        Alt text is required.
      </p>
      <div class="alt-actions">
        <button type="button" class="btn-remove" :disabled="disabled" @click="remove(expanded.localId)">
          Remove
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.attachment-strip {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}
.thumbs {
  display: flex;
  gap: var(--space-2);
}
.thumb {
  position: relative;
  width: 48px;
  height: 48px;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  background: none;
  cursor: pointer;
  overflow: hidden;
  flex: none;
}
.thumb.selected {
  border-color: var(--color-accent);
}
.thumb.failed {
  border-color: var(--color-danger);
}
.thumb:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.badge {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 10px;
  line-height: 1;
  background: var(--color-select-bg);
  color: var(--color-text);
}
.badge.done {
  color: var(--color-success);
}
.badge.warn {
  color: var(--color-warning);
}
.badge.spinner {
  border: 2px solid var(--color-border);
  border-top-color: var(--color-accent);
  background: transparent;
  animation: attachment-spin 0.8s linear infinite;
}
@keyframes attachment-spin {
  to {
    transform: rotate(360deg);
  }
}
.alt-editor {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}
.alt-input {
  background: var(--color-select-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text);
  font-size: var(--text-md);
  font-family: inherit;
  padding: var(--space-1) var(--space-2);
  resize: vertical;
  width: 100%;
}
.alt-input:disabled {
  opacity: 0.4;
}
.alt-input.invalid {
  border-color: var(--color-danger);
  box-shadow: 0 0 0 1px var(--color-danger);
}
.attach-error {
  font-size: var(--text-base);
  color: var(--color-danger);
  margin: 0;
}
.alt-required {
  font-size: var(--text-base);
  color: var(--color-danger);
  margin: 0;
}
.alt-actions {
  display: flex;
  justify-content: flex-end;
}
.btn-remove {
  padding: var(--space-1);
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  font-size: var(--text-md);
  cursor: pointer;
  transition: color 0.15s;
}
.btn-remove:not(:disabled):hover {
  color: var(--color-danger);
}
.btn-remove:disabled {
  opacity: 0.25;
  cursor: not-allowed;
}
</style>
