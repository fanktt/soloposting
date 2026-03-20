<script lang="ts" setup>
import { ref, computed, onMounted } from 'vue';
import { getStoredAuth } from '@/services/authService';
import {
  postStatus,
  fetchRecentStatuses,
  stripHtml,
  defaultLanguage,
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
const langIndex = ref(0);
const visIndex = ref(0);
const quoteIndex = ref(0);
const submitting = ref(false);
const postError = ref('');

// List state
const statuses = ref<MastodonStatus[]>([]);
const loadingList = ref(false);

const charsLeft = computed(() => 500 - text.value.length);
const canPost = computed(
  () => text.value.trim().length > 0 && !submitting.value && charsLeft.value >= 0,
);
const currentLang = computed(() => SUPPORTED_LANGUAGES[langIndex.value]);
const currentVis = computed(() => VISIBILITY_OPTIONS[visIndex.value]);
const currentQuote = computed(() => QUOTE_OPTIONS[quoteIndex.value]);

onMounted(async () => {
  const stored = await getStoredAuth();
  if (!stored) return;
  accessToken.value = stored.accessToken;
  instanceUrl.value = stored.instanceUrl;
  accountId.value = stored.account.id;

  // Set default language from browser locale
  const defLang = defaultLanguage();
  const idx = SUPPORTED_LANGUAGES.findIndex(l => l.code === defLang);
  langIndex.value = idx >= 0 ? idx : 0;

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
      language: currentLang.value.code,
      visibility: currentVis.value.value,
      quotePolicy: currentQuote.value.value,
      accessToken: accessToken.value,
      instanceUrl: instanceUrl.value,
    });
    // Optimistic prepend: use local compose text (not stripped API HTML)
    statuses.value = [
      { url: status.url, content: text.value },
      ...statuses.value,
    ].slice(0, 5);
    text.value = '';
    // Refresh from API in the background
    loadStatuses();
  } catch (e) {
    postError.value =
      e instanceof Error ? e.message : 'Something went wrong. Please try again.';
  } finally {
    submitting.value = false;
  }
}

function cycleLang() {
  langIndex.value = (langIndex.value + 1) % SUPPORTED_LANGUAGES.length;
}
function cycleVis() {
  visIndex.value = (visIndex.value + 1) % VISIBILITY_OPTIONS.length;
}
function cycleQuote() {
  quoteIndex.value = (quoteIndex.value + 1) % QUOTE_OPTIONS.length;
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
      <div class="compose-footer">
        <div class="chips">
          <button class="chip" @click="cycleLang">🌐 {{ currentLang.label }}</button>
          <button class="chip" @click="cycleVis">{{ currentVis.icon }} {{ currentVis.label }}</button>
          <button class="chip" @click="cycleQuote">{{ currentQuote.icon }} {{ currentQuote.label }}</button>
        </div>
        <span class="char-count" :class="{ warn: charsLeft < 20, over: charsLeft < 0 }">
          {{ charsLeft }}
        </span>
      </div>
      <p v-if="postError" class="post-error">{{ postError }}</p>
      <div class="post-row">
        <button class="btn-primary" :disabled="!canPost" @click="submit">
          {{ submitting ? 'Posting…' : 'Post' }}
        </button>
      </div>
    </div>

    <div class="divider" />

    <!-- Recent statuses -->
    <div class="list-section">
      <div class="list-label">Recent posts</div>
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
.compose-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.chips {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.chip {
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 4px 9px;
  font-size: 11px;
  color: var(--color-text);
  cursor: pointer;
  white-space: nowrap;
}
.chip:hover {
  background: rgba(255, 255, 255, 0.12);
}
.char-count {
  font-size: 11px;
  color: var(--color-text-muted);
  flex-shrink: 0;
}
.char-count.warn { color: #f59e0b; }
.char-count.over { color: var(--color-danger); }
.post-error {
  font-size: 12px;
  color: var(--color-danger);
  margin: 0;
}
.post-row {
  display: flex;
  justify-content: flex-end;
}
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
.divider {
  height: 1px;
  background: var(--color-border);
  margin: 16px 0;
}
.list-section {
  padding: 0 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.list-label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-text-muted);
  font-weight: 600;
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
