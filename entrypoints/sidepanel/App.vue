<script lang="ts" setup>
import type { NavigatePayload, ViewName } from '@/types/navigation'
import { onMounted, ref } from 'vue'
import { getStoredAuth } from '@/services/authService'
import AuthorizingView from './views/AuthorizingView.vue'
import ConnectView from './views/ConnectView.vue'
import DraftView from './views/DraftView.vue'
import PostView from './views/PostView.vue'
import SettingsView from './views/SettingsView.vue'
import WelcomeView from './views/WelcomeView.vue'

const currentView = ref<ViewName>('welcome')
const instanceUrl = ref('')
const connectError = ref('')
const ready = ref(false)

onMounted(async () => {
  const stored = await getStoredAuth()
  currentView.value = stored ? 'post' : 'welcome'
  ready.value = true
})

function navigate(payload: NavigatePayload) {
  if (typeof payload === 'string') {
    if (payload !== 'connect')
      connectError.value = ''
    currentView.value = payload
  }
  else {
    if ('instanceUrl' in payload)
      instanceUrl.value = payload.instanceUrl
    connectError.value = 'error' in payload ? payload.error : ''
    currentView.value = payload.view
  }
}
</script>

<template>
  <div v-if="!ready" class="loading">
    <div class="loading-spinner" />
  </div>
  <template v-else>
    <WelcomeView
      v-if="currentView === 'welcome'"
      @navigate="navigate"
    />
    <ConnectView
      v-else-if="currentView === 'connect'"
      :instance-error="connectError"
      @navigate="navigate"
    />
    <AuthorizingView
      v-else-if="currentView === 'authorizing'"
      :instance-url="instanceUrl"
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
    <DraftView
      v-else-if="currentView === 'draft'"
      @navigate="navigate"
    />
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
