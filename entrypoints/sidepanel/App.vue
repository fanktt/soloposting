<script lang="ts" setup>
import { onMounted, ref } from 'vue'
import { getStoredAuth } from '@/services/authService'
import AuthorizingView from './views/AuthorizingView.vue'
import ConnectView from './views/ConnectView.vue'
import DraftView from './views/DraftView.vue'
import PostView from './views/PostView.vue'
import SettingsView from './views/SettingsView.vue'
import WelcomeView from './views/WelcomeView.vue'

type ViewName = 'welcome' | 'connect' | 'authorizing' | 'settings' | 'post' | 'draft'

const currentView = ref<ViewName>('welcome')
const instanceUrl = ref('')
const connectError = ref('')
const ready = ref(false)

onMounted(async () => {
  const stored = await getStoredAuth()
  currentView.value = stored ? 'post' : 'welcome'
  ready.value = true
})

function navigate(payload: string | { view: string, instanceUrl?: string, error?: string }) {
  if (typeof payload === 'string') {
    if (payload !== 'connect')
      connectError.value = ''
    currentView.value = payload as ViewName
  }
  else {
    if (payload.instanceUrl)
      instanceUrl.value = payload.instanceUrl
    connectError.value = payload.error ?? ''
    currentView.value = payload.view as ViewName
  }
}
</script>

<template>
  <template v-if="ready">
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
