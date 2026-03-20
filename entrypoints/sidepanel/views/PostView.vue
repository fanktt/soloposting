<script lang="ts" setup>
import { ref, computed, watch, onMounted } from 'vue';
import { getStoredAuth } from '@/services/authService';
import {
  postStatus,
  fetchRecentStatuses,
  stripHtml,
  SUPPORTED_LANGUAGES,
  VISIBILITY_OPTIONS,
  QUOTE_OPTIONS,
} from '@/services/postingService';
import type { MastodonStatus } from '@/services/postingService';

const emit = defineEmits<{ navigate: [view: string] }>();

// Credentials (loaded on mount)
const accessToken = ref('');
const instanceUrl = ref('');
const accountId = ref('');

// Compose state
const text = ref('');
const langCode = ref('en');
const visibility = ref<'public' | 'unlisted' | 'private' | 'direct'>('public');
const quotePolicy = ref<'anyone' | 'followers' | 'nobody'>('anyone');
const submitting = ref(false);
const postError = ref('');

// Force nobody when visibility is followers-only
watch(visibility, (val) => {
  if (val === 'private') quotePolicy.value = 'nobody';
});

// List state
const statuses = ref<MastodonStatus[]>([]);
const loadingList = ref(false);
const postsExpanded = ref(false);

const charsLeft = computed(() => 500 - text.value.length);
const canPost = computed(
  () => text.value.trim().length > 0 && !submitting.value && charsLeft.value >= 0,
);

onMounted(async () => {
  const stored = await getStoredAuth();
  if (!stored) return;
  accessToken.value = stored.accessToken;
  instanceUrl.value = stored.instanceUrl;
  accountId.value = stored.account.id;
  await loadStatuses();
});

async function loadStatuses() {
  loadingList.value = true;
  statuses.value = await fetchRecentStatuses(
    accountId.value,
    accessToken.value,
    instanceUrl.value,
  );
  loadingList.value = false;
}

async function submit() {
  if (!canPost.value) return;
  postError.value = '';
  submitting.value = true;
  try {
    const status = await postStatus({
      text: text.value,
      language: langCode.value,
      visibility: visibility.value,
      quotePolicy: quotePolicy.value,
      accessToken: accessToken.value,
      instanceUrl: instanceUrl.value,
    });
    statuses.value = [
      { url: status.url, content: text.value, in_reply_to_id: null },
      ...statuses.value,
    ].slice(0, 5);
    text.value = '';
    loadStatuses();
  } catch (e) {
    postError.value =
      e instanceof Error ? e.message : 'Something went wrong. Please try again.';
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="post-view">
    <!-- Top bar -->
    <div class="top-bar">
      <span class="title">Post</span>
      <button class="icon-btn" aria-label="Settings" @click="emit('navigate', 'settings')">⚙</button>
    </div>

    <!-- Compose form -->
    <div class="compose">
      <textarea
        v-model="text"
        class="textarea"
        placeholder="What's on your mind?"
        maxlength="500"
      />

      <!-- Options grid -->
      <div class="options-grid">
        <label class="option-label">Language</label>
        <select v-model="langCode" class="select">
          <option v-for="lang in SUPPORTED_LANGUAGES" :key="lang.code" :value="lang.code">
            {{ lang.label }}
          </option>
        </select>

        <label class="option-label">Visibility</label>
        <select v-model="visibility" class="select">
          <option v-for="vis in VISIBILITY_OPTIONS" :key="vis.value" :value="vis.value">
            {{ vis.icon }} {{ vis.label }}
          </option>
        </select>

        <label class="option-label">Who can quote</label>
        <select v-model="quotePolicy" class="select" :disabled="visibility === 'private'">
          <option v-for="q in QUOTE_OPTIONS" :key="q.value" :value="q.value">
            {{ q.icon }} {{ q.label }}
          </option>
        </select>
      </div>

      <p v-if="postError" class="post-error">{{ postError }}</p>

      <div class="post-row">
        <span class="char-count" :class="{ warn: charsLeft < 20, over: charsLeft < 0 }">
          {{ charsLeft }}
        </span>
        <button class="btn-primary" :disabled="!canPost" @click="submit">
          {{ submitting ? 'Posting…' : 'Post' }}
        </button>
      </div>
    </div>

    <!-- Recent posts (collapsible, bottom) -->
    <div class="recent-section">
      <button class="recent-toggle" @click="postsExpanded = !postsExpanded">
        <span>Recent posts</span>
        <span class="toggle-icon">{{ postsExpanded ? '▲' : '▼' }}</span>
      </button>

      <template v-if="postsExpanded">
        <div v-if="loadingList" class="list-loading">
          <div class="skeleton" />
          <div class="skeleton" />
          <div class="skeleton" />
        </div>
        <template v-else>
          <p v-if="statuses.length === 0" class="list-empty">No posts yet.</p>
          <div v-for="s in statuses" :key="s.url" class="status-item">
            <span class="status-text">{{ stripHtml(s.content) }}</span>
            <a :href="s.url" target="_blank" rel="noopener noreferrer" class="status-link">↗</a>
          </div>
        </template>
      </template>
    </div>
  </div>
</template>

<style scoped>
.post-view {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding-bottom: 24px;
}
.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px 12px;
}
.title {
  font-size: 16px;
  font-weight: 700;
}
.icon-btn {
  width: 30px;
  height: 30px;
  background: rgba(255, 255, 255, 0.07);
  border: none;
  border-radius: 6px;
  color: rgba(255, 255, 255, 0.6);
  font-size: 14px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.compose {
  padding: 0 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.textarea {
  width: 100%;
  box-sizing: border-box;
  min-height: 120px;
  resize: none;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text);
  font-size: 14px;
  font-family: inherit;
  padding: 10px;
  line-height: 1.5;
}
.textarea:focus {
  outline: none;
  border-color: var(--color-accent);
}
.options-grid {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px 10px;
  align-items: center;
}
.option-label {
  font-size: 11px;
  color: var(--color-text-muted);
  white-space: nowrap;
}
.select {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  color: var(--color-text);
  font-size: 12px;
  padding: 4px 6px;
  cursor: pointer;
  width: 100%;
}
.select:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.post-error {
  font-size: 12px;
  color: var(--color-danger);
  margin: 0;
}
.post-row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}
.char-count {
  font-size: 11px;
  color: var(--color-text-muted);
}
.char-count.warn { color: #f59e0b; }
.char-count.over { color: var(--color-danger); }
.btn-primary {
  padding: 8px 20px;
  background: linear-gradient(135deg, var(--color-accent), var(--color-accent-end));
  border: none;
  border-radius: var(--radius);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.btn-primary:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* Recent posts — collapsible at bottom */
.recent-section {
  margin-top: auto;
  padding-top: 16px;
  border-top: 1px solid var(--color-border);
  margin-left: 20px;
  margin-right: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.recent-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-weight: 600;
  cursor: pointer;
  padding: 0;
}
.recent-toggle:hover {
  color: var(--color-text);
}
.toggle-icon {
  font-size: 9px;
}
.list-loading {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.skeleton {
  height: 40px;
  background: rgba(255, 255, 255, 0.04);
  border-radius: var(--radius);
  animation: pulse 1.5s ease-in-out infinite;
}
@keyframes pulse {
  0%, 100% { opacity: 0.5; }
  50% { opacity: 1; }
}
.list-empty {
  font-size: 12px;
  color: var(--color-text-muted);
  margin: 0;
}
.status-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  padding: 8px 10px;
}
.status-text {
  flex: 1;
  font-size: 12px;
  color: var(--color-text-muted);
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  line-height: 1.5;
}
.status-link {
  color: var(--color-accent);
  font-size: 12px;
  text-decoration: none;
  flex-shrink: 0;
  padding-top: 1px;
}
.status-link:hover { opacity: 0.8; }
</style>
