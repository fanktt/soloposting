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
      <h1 class="page-heading">
        Solo Posting
      </h1>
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
        class="input-url"
        type="text"
        placeholder="mastodon.social"
        aria-describedby="instance-url-error"
        @keydown.enter="authorize"
      >
      <span v-if="displayError" id="instance-url-error" class="error" role="alert">{{ displayError }}</span>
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
  padding: var(--space-8) var(--space-6);
  gap: var(--space-3);
}
.hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: var(--space-3);
}
.icon {
  width: 64px;
  height: 64px;
  filter: drop-shadow(0 0 12px var(--color-accent-glow));
}
.page-heading {
  font-size: var(--text-2xl);
  font-weight: 700;
}
.desc {
  color: var(--color-text-muted);
  line-height: 1.5;
}
.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-bottom: var(--space-3);
}
.spacer {
  flex: 1;
}
.label {
  font-size: var(--text-base);
  color: var(--color-text-muted);
}
.input-url {
  padding: var(--space-3);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text);
  font-size: var(--text-md);
  font-family: monospace;
}
.input-url:focus-visible {
  border-color: var(--color-accent);
}
.error {
  color: var(--color-danger);
  font-size: var(--text-base);
}
.btn-primary {
  margin-top: auto;
}
</style>
