<script lang="ts" setup>
import type { AuthStartResponse } from '@/types/auth'
import type { NavigatePayload } from '@/types/navigation'
import { onMounted, ref } from 'vue'
import { mediaUploadsEnabledItem } from '@/services/mediaUploadSettingsService'

const props = defineProps<{ instanceUrl: string, includeMedia?: boolean }>()

const emit = defineEmits<{
  navigate: [payload: NavigatePayload]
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
      includeMedia: props.includeMedia,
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
    if (props.includeMedia)
      await mediaUploadsEnabledItem.setValue(true)
    emit('navigate', 'settings')
    return
  }

  // Empty error string = user closed OAuth popup without authorizing
  if (!response.error) {
    emit('navigate', 'welcome')
    return
  }

  // Instance-unreachable error → route back to show inline
  if (response.error === INSTANCE_ERROR) {
    emit('navigate', { view: 'welcome', error: response.error })
    return
  }

  // All other errors (token exchange, verify_credentials) → show on this screen
  isError.value = true
  errorMsg.value = response.error
}

function cancel() {
  browser.runtime.sendMessage({ type: 'auth:cancel' }).catch(() => {})
  emit('navigate', 'welcome')
}

onMounted(startAuth)
</script>

<template>
  <div class="authorizing" aria-live="polite">
    <!-- Spinner state -->
    <template v-if="!isError">
      <div class="spinner" role="status" aria-label="Loading" />
      <h2 class="section-heading">
        Connecting…
      </h2>
      <p class="sub">
        A window opened for you to authorize Solo Posting on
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
      <h2 class="section-heading">
        Connection failed
      </h2>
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
  padding: var(--space-8) var(--space-6);
  gap: var(--space-3);
  text-align: center;
}
.spinner {
  width: 40px;
  height: 40px;
  border: 3px solid var(--color-border);
  border-top-color: var(--color-accent);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: var(--space-2);
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.error-icon {
  font-size: 36px;
  color: var(--color-danger);
  margin-bottom: var(--space-2);
}
.section-heading {
  font-size: var(--text-xl);
  font-weight: 700;
}
.sub {
  color: var(--color-text-muted);
  line-height: 1.5;
  margin-bottom: var(--space-4);
}
.btn-primary {
  max-width: 240px;
}
.btn-ghost {
  width: 100%;
  max-width: 240px;
  padding: var(--space-3);
  background: transparent;
  border: none;
  color: var(--color-text-subtle);
  font-size: var(--text-base);
  cursor: pointer;
  transition: color 0.2s;
}
.btn-ghost:hover {
  color: var(--color-text-muted);
}
</style>
