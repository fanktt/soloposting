<script lang="ts" setup>
import type { Theme } from '@/services/themeService'
import type { Account } from '@/types/auth'
import type { NavigatePayload } from '@/types/navigation'
import { onMounted, ref } from 'vue'
import { getStoredAuth, hasMediaUploadScope } from '@/services/authService'
import { mediaUploadsEnabledItem } from '@/services/mediaUploadSettingsService'
import { getTheme, setTheme } from '@/services/themeService'

const emit = defineEmits<{ navigate: [payload: NavigatePayload] }>()

const ready = ref(false)
const account = ref<Account | null>(null)
const instanceUrl = ref('')
const theme = ref<Theme>('system')
const mediaUploadsEnabled = ref(false)
const mediaPermissionRequired = ref(false)

onMounted(async () => {
  const [stored, storedTheme, storedMediaUploadsEnabled] = await Promise.all([
    getStoredAuth(),
    getTheme(),
    mediaUploadsEnabledItem.getValue(),
  ])
  account.value = stored?.account ?? null
  instanceUrl.value = stored?.instanceUrl ?? ''
  theme.value = storedTheme
  mediaPermissionRequired.value = !!stored && !hasMediaUploadScope(stored)
  mediaUploadsEnabled.value = storedMediaUploadsEnabled && !!stored && hasMediaUploadScope(stored)
  ready.value = true
})

function toggleTheme(value: Theme) {
  theme.value = value
  setTheme(value)
}

async function logout() {
  await browser.runtime.sendMessage({ type: 'auth:logout' })
  emit('navigate', 'welcome')
}

async function toggleMediaUploads(event: Event) {
  const enabled = (event.target as HTMLInputElement).checked
  if (!enabled) {
    mediaUploadsEnabled.value = false
    await mediaUploadsEnabledItem.setValue(false)
    return
  }

  const stored = await getStoredAuth()
  if (!stored)
    return

  if (!hasMediaUploadScope(stored)) {
    mediaUploadsEnabled.value = false
    await mediaUploadsEnabledItem.setValue(false)
    emit('navigate', { view: 'authorizing', instanceUrl: stored.instanceUrl, includeMedia: true })
    return
  }

  mediaUploadsEnabled.value = true
  await mediaUploadsEnabledItem.setValue(true)
}
</script>

<template>
  <div v-if="ready" class="settings">
    <button class="back-btn" aria-label="Back to compose" @click="$emit('navigate', 'post')">
      <span aria-hidden="true">←</span> Back
    </button>

    <h2 class="section-heading">
      Account
    </h2>

    <div v-if="account" class="account-section">
      <!-- Account card -->
      <div class="card">
        <div class="card-main">
          <img
            v-if="account.avatarUrl"
            :src="account.avatarUrl"
            class="avatar"
            :alt="`${account.displayName}'s avatar`"
          >
          <div v-else class="avatar-placeholder" aria-hidden="true">
            🐘
          </div>
          <div class="info">
            <div class="name">
              {{ account.displayName }}
            </div>
            <div class="handle">
              @{{ account.username }}@{{ instanceUrl }}
            </div>
          </div>
        </div>
        <div class="account-actions">
          <a
            :href="`https://${instanceUrl}/@${account.username}`"
            target="_blank"
            rel="noopener noreferrer"
            class="profile-link"
            aria-label="View profile"
          >
            <span aria-hidden="true">↗</span>
            View profile
          </a>
          <button class="logout-row" aria-label="Log out" @click="logout">
            <span aria-hidden="true">✕</span>
            Log out
          </button>
        </div>
      </div>
    </div>

    <div v-else class="loading">
      Loading…
    </div>

    <div class="settings-bottom">
      <h2 class="section-heading">
        Settings
      </h2>
      <div class="feature-row">
        <span class="feature-label">Appearance</span>
        <div class="theme-toggle" role="group" aria-label="Appearance">
          <button
            class="theme-btn"
            :class="{ active: theme === 'system' }"
            :aria-pressed="theme === 'system'"
            @click="toggleTheme('system')"
          >
            System
          </button>
          <button
            class="theme-btn"
            :class="{ active: theme === 'light' }"
            :aria-pressed="theme === 'light'"
            @click="toggleTheme('light')"
          >
            Light
          </button>
          <button
            class="theme-btn"
            :class="{ active: theme === 'dark' }"
            :aria-pressed="theme === 'dark'"
            @click="toggleTheme('dark')"
          >
            Dark
          </button>
        </div>
      </div>

      <div class="feature-block">
        <div class="feature-copy">
          <label class="feature-label" for="toggle-media-uploads">Media uploads</label>
          <p v-if="mediaPermissionRequired" class="feature-note">
            Reauthorization required
          </p>
        </div>
        <input
          id="toggle-media-uploads"
          class="switch-input"
          type="checkbox"
          :checked="mediaUploadsEnabled"
          @change="toggleMediaUploads"
        >
      </div>

      <button class="btn-primary" @click="$emit('navigate', 'post')">
        <span aria-hidden="true">♪</span> Start Solo
      </button>
    </div>
  </div>
</template>

<style scoped>
.settings {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding: var(--space-6);
  gap: var(--space-4);
}
.back-btn {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  padding: 0;
  background: none;
  border: none;
  color: var(--color-accent);
  font-size: var(--text-base);
  cursor: pointer;
}
.back-btn:hover {
  text-decoration: underline;
}
.section-heading {
  font-size: var(--text-xl);
  font-weight: 700;
}
.account-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}
.card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  overflow: hidden;
}
.card-main {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-4);
}
.avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}
.avatar-placeholder {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--color-accent), var(--color-accent-end));
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--text-xl);
  flex-shrink: 0;
}
.info {
  min-width: 0;
}
.name {
  font-size: var(--text-base);
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.handle {
  font-size: var(--text-base);
  color: var(--color-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.profile-link {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-base);
  color: var(--color-accent);
  text-decoration: none;
}
.account-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-3) var(--space-4);
  border-top: 1px solid var(--color-border);
}
.logout-row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 0;
  background: none;
  border: none;
  color: var(--color-danger);
  font-size: var(--text-base);
  cursor: pointer;
  text-align: right;
}
.loading {
  color: var(--color-text-muted);
  font-size: var(--text-base);
}
.settings-bottom {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.btn-primary {
  margin-top: var(--space-6);
}
.feature-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}
.feature-block {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: var(--space-3);
}
.feature-copy {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}
.feature-label {
  font-size: var(--text-base);
  color: var(--color-text);
}
.feature-row .theme-toggle {
  flex: 0 0 auto;
  width: 180px;
}
.theme-toggle {
  display: flex;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  overflow: hidden;
}
.theme-btn {
  flex: 1;
  padding: var(--space-2) 0;
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: var(--text-base);
  cursor: pointer;
  text-align: center;
  transition:
    background 0.2s,
    color 0.2s;
}
.theme-btn.active {
  background: var(--color-border);
  color: var(--color-text);
  font-weight: 600;
}
.feature-note {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.switch-input {
  align-self: center;
  flex: 0 0 auto;
  width: 32px;
  height: 18px;
  margin: 0;
  accent-color: var(--color-accent);
  cursor: pointer;
}
</style>
