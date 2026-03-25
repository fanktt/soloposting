<script lang="ts" setup>
import type { AuthStartResponse } from '@/types/auth'
import { onMounted, ref } from 'vue'

const props = defineProps<{ instanceUrl: string }>()

const emit = defineEmits<{
  navigate: [payload: string | { view: string, error: string }]
}>()

const INSTANCE_ERROR = 'Couldn\'t reach this instance. Check the URL and try again.'

const errorMsg = ref('')
const isError = ref(false)

async function startAuth() {
  isError.value = false
  errorMsg.value = ''

  let response: AuthStartResponse
  try {
    response = await browser.runtime.sendMessage({
      type: 'auth:start',
      instanceUrl: props.instanceUrl,
    })
  }
  catch {
    // Message port closed (e.g. background was terminated) — treat as error
    isError.value = true
    errorMsg.value = 'Something went wrong. Please try again.'
    return
  }

  if ('cancelled' in response)
    return // user already navigated away via Cancel

  if (response.success) {
    emit('navigate', 'settings')
    return
  }

  // Empty error string = user closed OAuth popup without authorizing
  if (!response.error) {
    emit('navigate', 'connect')
    return
  }

  // Instance-unreachable error → route back to ConnectView to show inline
  if (response.error === INSTANCE_ERROR) {
    emit('navigate', { view: 'connect', error: response.error })
    return
  }

  // All other errors (token exchange, verify_credentials) → show on this screen
  isError.value = true
  errorMsg.value = response.error
}

function cancel() {
  browser.runtime.sendMessage({ type: 'auth:cancel' }).catch(() => {})
  emit('navigate', 'connect')
}

onMounted(startAuth)
</script>

<template>
  <div class="authorizing">
    <!-- Spinner state -->
    <template v-if="!isError">
      <div class="spinner" role="status" aria-label="Loading" />
      <h2>Connecting…</h2>
      <p class="sub">
        A window opened for you to authorize Soloposting on
        <strong>{{ instanceUrl }}</strong>.
      </p>
      <button class="btn-ghost" @click="cancel">
        Cancel
      </button>
    </template>

    <!-- Error state -->
    <template v-else>
      <div class="error-icon">
        ✕
      </div>
      <h2>Connection failed</h2>
      <p class="sub">
        {{ errorMsg }}
      </p>
      <button class="btn-primary" @click="startAuth">
        Try again
      </button>
      <button class="btn-ghost" @click="cancel">
        Cancel
      </button>
    </template>
  </div>
</template>

<style scoped>
.authorizing {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 32px 24px;
  gap: 12px;
  text-align: center;
}
.spinner {
  width: 40px;
  height: 40px;
  border: 3px solid var(--color-border);
  border-top-color: var(--color-accent);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: 8px;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.error-icon {
  font-size: 36px;
  color: var(--color-danger);
  margin-bottom: 8px;
}
h2 {
  font-size: 22px;
  font-weight: 700;
}
.sub {
  color: var(--color-text-muted);
  line-height: 1.5;
  margin-bottom: 16px;
}
.btn-primary {
  width: 100%;
  max-width: 240px;
  padding: 12px;
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text-muted);
  font-size: 18px;
  font-weight: 400;
  cursor: pointer;
  transition:
    border-color 0.2s,
    color 0.2s;
}
.btn-primary:hover {
  border-color: var(--color-border-hover);
  color: var(--color-text);
}
.btn-ghost {
  width: 100%;
  max-width: 240px;
  padding: 12px;
  background: transparent;
  border: none;
  color: var(--color-text-subtle);
  font-size: 17px;
  cursor: pointer;
  transition: color 0.2s;
}
.btn-ghost:hover {
  color: var(--color-text-muted);
}
</style>
