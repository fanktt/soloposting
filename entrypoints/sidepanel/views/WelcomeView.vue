<script lang="ts" setup>
import type { NavigatePayload } from '@/types/navigation'
import { computed, ref } from 'vue'
import saxophoneUrl from '@/assets/saxophone.svg?url'
import { isValidInstanceUrl } from '@/services/authService'

const props = defineProps<{ instanceError?: string }>()

const emit = defineEmits<{
  navigate: [payload: NavigatePayload]
}>()

const instanceUrl = ref('')
const localError = ref('')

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
  <div class="welcome">
    <div class="spacer" />
    <div class="hero">
      <img :src="saxophoneUrl" class="icon" alt="saxophone">
      <h1>Solo Posting</h1>
      <p class="desc">
        I post alone. You post alone. Alone together.
      </p>
    </div>
    <div class="spacer" />
    <div class="field">
      <label class="label" for="instance-url">Mastodon instance url</label>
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
.welcome {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding: 32px 24px;
  gap: 12px;
}
.hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 12px;
}
.icon {
  width: 64px;
  height: 64px;
  filter: drop-shadow(0 0 12px rgba(232, 163, 23, 0.4));
}
h1 {
  font-size: 24px;
  font-weight: 700;
}
.desc {
  color: var(--color-text-muted);
  line-height: 1.5;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
}
.spacer {
  flex: 1;
}
.label {
  font-size: 15px;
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
