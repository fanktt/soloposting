<script lang="ts" setup>
import { ref } from 'vue'

const props = defineProps<{ instanceError?: string }>()

const emit = defineEmits<{
  navigate: [payload: string | { view: string, instanceUrl: string }]
}>()

const instanceUrl = ref('')
const localError = ref('')

// Show prop error on mount (set when redirected back from AuthorizingView)
const displayError = () => props.instanceError || localError.value

function authorize() {
  localError.value = ''
  if (!instanceUrl.value.trim()) {
    localError.value = 'Please enter an instance URL.'
    return
  }
  emit('navigate', { view: 'authorizing', instanceUrl: instanceUrl.value.trim() })
}
</script>

<template>
  <div class="connect">
    <button class="back" @click="$emit('navigate', 'welcome')">
      ← Back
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
      <span v-if="displayError()" class="error" role="alert">{{ displayError() }}</span>
    </div>
    <button class="btn-primary" @click="authorize">
      Authorize →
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
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: 16px;
  cursor: pointer;
  text-align: left;
  margin-bottom: 16px;
  padding: 0;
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
  outline: none;
}
input:focus {
  border-color: var(--color-accent);
}
.error {
  color: var(--color-danger);
  font-size: 16px;
}
.btn-primary {
  width: 100%;
  padding: 12px;
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text-muted);
  font-size: 18px;
  font-weight: 400;
  cursor: pointer;
  margin-top: auto;
  transition:
    border-color 0.2s,
    color 0.2s;
}
.btn-primary:hover {
  border-color: var(--color-border-hover);
  color: var(--color-text);
}
</style>
