<script lang="ts" setup>
import type { NavigatePayload } from '@/types/navigation'
import { computed, ref } from 'vue'
import { isValidInstanceUrl } from '@/services/authService'

const props = defineProps<{ instanceError?: string }>()

const emit = defineEmits<{
  navigate: [payload: NavigatePayload]
}>()

const instanceUrl = ref('')
const localError = ref('')

// Show prop error on mount (set when redirected back from AuthorizingView)
const displayError = computed(() => props.instanceError || localError.value)

function authorize() {
  localError.value = ''
  const url = instanceUrl.value.trim()
  if (!url) {
    localError.value = 'Please enter an instance URL.'
    return
  }
  if (!isValidInstanceUrl(url)) {
    localError.value = 'Please enter a valid domain (e.g. mastodon.social).'
    return
  }
  emit('navigate', { view: 'authorizing', instanceUrl: url })
}
</script>

<template>
  <div class="connect">
    <button class="back" aria-label="Back" @click="$emit('navigate', 'welcome')">
      <span aria-hidden="true">←</span> Back
    </button>
    <h2>Connect account</h2>
    <p class="sub">
      Enter your Mastodon server address to begin.
    </p>
    <div class="field">
      <label class="label" for="instance-url">Instance URL</label>
      <input
        id="instance-url"
        v-model="instanceUrl"
        type="text"
        placeholder="mastodon.social"
        @keydown.enter="authorize"
      >
      <span v-if="displayError" class="error" role="alert">{{ displayError }}</span>
    </div>
    <button class="btn-primary" aria-label="Authorize" @click="authorize">
      Authorize <span aria-hidden="true">→</span>
    </button>
  </div>
</template>

<style scoped>
.connect {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding: 24px;
  gap: 8px;
}
.back {
  margin-bottom: 16px;
}
h2 {
  font-size: 22px;
  font-weight: 700;
  margin-bottom: 4px;
}
.sub {
  color: var(--color-text-muted);
  line-height: 1.5;
  margin-bottom: 16px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
}
.label {
  font-size: 15px;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: var(--color-text-muted);
}
input {
  padding: 10px 12px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text);
  font-size: 17px;
  font-family: monospace;
}
input:focus-visible {
  border-color: var(--color-accent);
}
.error {
  color: var(--color-danger);
  font-size: 16px;
}
.btn-primary {
  margin-top: auto;
}
</style>
