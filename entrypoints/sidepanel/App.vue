<script lang="ts" setup>
import type { NavigatePayload, ViewName } from '@/types/navigation'
import { onMounted, ref, watch } from 'vue'
import { getStoredAuth } from '@/services/authService'
import AuthorizingView from './views/AuthorizingView.vue'
import PostView from './views/PostView.vue'
import SettingsView from './views/SettingsView.vue'
import WelcomeView from './views/WelcomeView.vue'

const currentView = ref<ViewName>('welcome')
const instanceUrl = ref('')
const authIncludeMedia = ref(false)
const connectError = ref('')
const ready = ref(false)
const viewAnnouncement = ref('')

const viewLabels: Record<ViewName, string> = {
  welcome: 'Welcome',
  authorizing: 'Connecting',
  settings: 'Settings',
  post: 'Compose',
}

onMounted(async () => {
  const stored = await getStoredAuth()
  currentView.value = stored ? 'post' : 'welcome'
  ready.value = true
  announceView(currentView.value)
})

function announceView(view: ViewName) {
  viewAnnouncement.value = viewLabels[view] || view
}

watch(currentView, (view) => {
  announceView(view)
})

function navigate(payload: NavigatePayload) {
  if (typeof payload === 'string') {
    if (payload !== 'welcome')
      connectError.value = ''
    currentView.value = payload
  }
  else {
    if ('instanceUrl' in payload)
      instanceUrl.value = payload.instanceUrl
    authIncludeMedia.value = 'includeMedia' in payload ? !!payload.includeMedia : false
    connectError.value = 'error' in payload ? payload.error : ''
    currentView.value = payload.view
  }
}
</script>

<template>
  <div v-if="!ready" class="loading">
    <div class="loading-spinner" role="status" aria-label="Loading" />
  </div>
  <template v-else>
    <div aria-live="polite" aria-atomic="true" class="sr-only">
      {{ viewAnnouncement }}
    </div>
    <main>
      <WelcomeView
        v-if="currentView === 'welcome'"
        :instance-error="connectError"
        @navigate="navigate"
      />
      <AuthorizingView
        v-else-if="currentView === 'authorizing'"
        :instance-url="instanceUrl"
        :include-media="authIncludeMedia"
        @navigate="navigate"
      />
      <SettingsView
        v-else-if="currentView === 'settings'"
        @navigate="navigate"
      />
      <PostView
        v-else-if="currentView === 'post'"
        @navigate="navigate"
      />
    </main>
  </template>
</template>

<style scoped>
.loading {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
}
.loading-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid var(--color-border);
  border-top-color: var(--color-accent);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
