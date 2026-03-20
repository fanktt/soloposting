<script lang="ts" setup>
import { ref, onMounted } from 'vue';
import type { Account } from '@/types/auth';
import { getStoredAuth } from '@/services/authService';

const emit = defineEmits<{ navigate: [view: string] }>();

const account = ref<Account | null>(null);

const instanceUrl = ref('');

onMounted(async () => {
  const stored = await getStoredAuth();
  account.value = stored?.account ?? null;
  instanceUrl.value = stored?.instanceUrl ?? '';
});

async function logout() {
  await browser.runtime.sendMessage({ type: 'auth:logout' });
  emit('navigate', 'welcome');
}
</script>

<template>
  <div class="settings">
    <h2>Account</h2>

    <div v-if="account" class="account-section">
      <!-- Connected badge -->
      <div class="badge">
        <span class="dot" />
        Connected
      </div>

      <!-- Account card -->
      <div class="card">
        <div class="card-main">
          <img
            v-if="account.avatarUrl"
            :src="account.avatarUrl"
            class="avatar"
            alt="avatar"
          />
          <div v-else class="avatar-placeholder">🐘</div>
          <div class="info">
            <div class="name">{{ account.displayName }}</div>
            <div class="handle">@{{ account.username }}@{{ instanceUrl }}</div>
            <a
              :href="`https://${instanceUrl}/@${account.username}`"
              target="_blank"
              rel="noopener noreferrer"
              class="profile-link"
            >View profile ↗</a>
          </div>
        </div>
        <div class="divider" />
        <button class="logout-row" @click="logout">
          <span>✕</span>
          Log out
        </button>
      </div>
    </div>

    <div v-else class="loading">Loading…</div>

    <button class="btn-primary" @click="$emit('navigate', 'post')">
      ✦ Start Posting
    </button>
  </div>
</template>

<style scoped>
.settings {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding: 24px;
  gap: 16px;
}
h2 {
  font-size: 18px;
  font-weight: 700;
}
.account-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.badge {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--color-success);
}
.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-success);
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
  gap: 12px;
  padding: 14px;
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
  font-size: 20px;
  flex-shrink: 0;
}
.info {
  min-width: 0;
}
.name {
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.handle {
  font-size: 11px;
  color: var(--color-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.profile-link {
  font-size: 11px;
  color: var(--color-accent);
  text-decoration: none;
}
.divider {
  height: 1px;
  background: var(--color-border);
}
.logout-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 10px 14px;
  background: none;
  border: none;
  color: var(--color-danger);
  font-size: 13px;
  cursor: pointer;
  text-align: left;
}
.loading {
  color: var(--color-text-muted);
  font-size: 13px;
}
.btn-primary {
  margin-top: auto;
  width: 100%;
  padding: 12px;
  background: linear-gradient(135deg, var(--color-accent), var(--color-accent-end));
  border: none;
  border-radius: var(--radius);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
</style>
