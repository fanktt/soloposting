<script lang="ts" setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue';
import { getStoredAuth } from '@/services/authService';
import {
  postStatus,
  fetchCharLimit,
  SUPPORTED_LANGUAGES,
  VISIBILITY_OPTIONS,
  QUOTE_OPTIONS,
} from '@/services/postingService';

const emit = defineEmits<{ navigate: [view: string] }>();

const showOptions = ref(false);
const textareaRef = ref<HTMLTextAreaElement>();

function autoResize() {
  const el = textareaRef.value;
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = el.scrollHeight + 'px';
}

// Credentials (loaded on mount)
const accessToken = ref('');
const instanceUrl = ref('');

// Compose state
const text = ref('');
const langCode = ref('en');
const visibility = ref<'public' | 'unlisted' | 'private' | 'direct'>('public');
const quotePolicy = ref<'anyone' | 'followers' | 'nobody'>('anyone');
const submitting = ref(false);
const postError = ref('');
const postSuccess = ref(false);

// Force nobody when visibility is followers-only
watch(visibility, (val) => {
  if (val === 'private') quotePolicy.value = 'nobody';
});

// Draft auto-save + auto-resize
watch(text, (val) => {
  browser.storage.local.set({ draft: val });
  nextTick(autoResize);
});

// Persist options on change
watch([langCode, visibility, quotePolicy, showOptions], () => {
  browser.storage.local.set({
    postOptions: {
      langCode: langCode.value,
      visibility: visibility.value,
      quotePolicy: quotePolicy.value,
      showOptions: showOptions.value,
    },
  });
});

const charLimit = ref(500);
const charsLeft = computed(() => charLimit.value - text.value.length);
const showControls = ref(false);
let idleTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleControls() {
  if (idleTimer) clearTimeout(idleTimer);
  // Show immediately if over limit (uses committed text length)
  if (charsLeft.value < 0) {
    showControls.value = true;
    return;
  }
  showControls.value = false;
  // Use DOM value so it works during IME composition too
  idleTimer = setTimeout(() => {
    if (textareaRef.value?.value || text.value) showControls.value = true;
  }, 800);
}
const canPost = computed(
  () => text.value.trim().length > 0 && !submitting.value && charsLeft.value >= 0,
);

// Labels for hint display
const currentVisibility = computed(() => VISIBILITY_OPTIONS.find(v => v.value === visibility.value)!);
const currentQuote = computed(() => QUOTE_OPTIONS.find(q => q.value === quotePolicy.value)!);
const optionsHint = computed(() =>
  `${currentVisibility.value.label} · ${langCode.value} · ${currentQuote.value.label}`
);

function insertPageLink(title: string, url: string) {
  const snippet = title ? `${title}\n${url}` : url;
  text.value = text.value ? `${text.value}\n\n${snippet}` : snippet;
}

function handleStorageChange(changes: Record<string, { newValue?: unknown }>) {
  if (changes.pendingInsert?.newValue) {
    const { title, url } = changes.pendingInsert.newValue as { title: string; url: string };
    insertPageLink(title, url);
    browser.storage.local.remove('pendingInsert');
  }
}

onMounted(async () => {
  const stored = await getStoredAuth();
  if (!stored) return;
  accessToken.value = stored.accessToken;
  instanceUrl.value = stored.instanceUrl;

  // Char limit: use cached value immediately, refresh in background
  const { charLimit: cachedLimit } = await browser.storage.local.get('charLimit') as { charLimit?: number };
  if (cachedLimit) charLimit.value = cachedLimit;
  fetchCharLimit(stored.instanceUrl).then(limit => {
    charLimit.value = limit;
    browser.storage.local.set({ charLimit: limit });
  });

  type StoredOptions = { langCode: string; visibility: string; quotePolicy: string; showOptions: boolean };
  const { draft, postOptions, pendingInsert } = await browser.storage.local.get(['draft', 'postOptions', 'pendingInsert']) as {
    draft?: string;
    postOptions?: StoredOptions;
    pendingInsert?: { title: string; url: string };
  };
  if (draft) { text.value = draft; nextTick(() => { autoResize(); scheduleControls(); }); }
  nextTick(() => textareaRef.value?.focus());
  if (postOptions) {
    langCode.value = postOptions.langCode as typeof langCode.value;
    visibility.value = postOptions.visibility as typeof visibility.value;
    quotePolicy.value = postOptions.quotePolicy as typeof quotePolicy.value;
    showOptions.value = postOptions.showOptions;
  }
  if (pendingInsert) {
    insertPageLink(pendingInsert.title, pendingInsert.url);
    browser.storage.local.remove('pendingInsert');
    nextTick(() => { autoResize(); scheduleControls(); });
  }

  browser.storage.onChanged.addListener(handleStorageChange);
});

onUnmounted(() => {
  browser.storage.onChanged.removeListener(handleStorageChange);
});

async function submit() {
  if (!canPost.value) return;
  postError.value = '';
  submitting.value = true;
  try {
    await postStatus({
      text: text.value,
      language: langCode.value,
      visibility: visibility.value,
      quotePolicy: quotePolicy.value,
      accessToken: accessToken.value,
      instanceUrl: instanceUrl.value,
    });
    text.value = '';
    browser.storage.local.remove('draft');
    postSuccess.value = true;
    setTimeout(() => { postSuccess.value = false; }, 2000);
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
    <!-- Compose area -->
    <div class="compose">
      <textarea
        ref="textareaRef"
        v-model="text"
        class="textarea"
        placeholder="What's on your mind?"
        rows="1"
        @input="autoResize(); scheduleControls()"
      />

      <Transition name="fade">
        <div v-if="showControls" class="ui-reveal">
          <!-- Info row: char count + hint -->
          <div class="info-row">
            <span class="char-count" :class="{ warn: charsLeft < 20, over: charsLeft < 0 }">{{ charsLeft }}</span>
            <span v-if="!showOptions" class="options-hint">· {{ optionsHint }}</span>
          </div>

          <!-- Options toggle -->
          <button class="options-toggle" @click="showOptions = !showOptions">
            {{ showOptions ? '▲' : '▼' }} Options
          </button>

          <!-- Options grid -->
          <div v-show="showOptions" class="options-grid">
            <label class="option-label">Language</label>
            <select v-model="langCode" class="select">
              <option v-for="lang in SUPPORTED_LANGUAGES" :key="lang.code" :value="lang.code">
                {{ lang.label }}
              </option>
            </select>

            <label class="option-label">Visibility</label>
            <select v-model="visibility" class="select">
              <option v-for="vis in VISIBILITY_OPTIONS" :key="vis.value" :value="vis.value">
                {{ vis.label }}
              </option>
            </select>

            <label class="option-label">Who can quote</label>
            <select v-model="quotePolicy" class="select" :disabled="visibility === 'private'">
              <option v-for="q in QUOTE_OPTIONS" :key="q.value" :value="q.value">
                {{ q.label }}
              </option>
            </select>
          </div>

          <!-- Post row -->
          <div class="post-row">
            <span v-if="postSuccess" class="post-success">Posted ✓</span>
            <button v-if="text" class="btn-clear" @click="text = ''">Clear</button>
            <button class="btn-post" :disabled="!canPost" @click="submit">
              {{ submitting ? 'Posting…' : 'Post' }}
            </button>
          </div>
        </div>
      </Transition>

      <p v-if="postError" class="post-error">{{ postError }}</p>
    </div>

    <!-- Bottom bar -->
    <div class="bottom-bar">
      <span class="instance-label">Post to {{ instanceUrl }}</span>
      <button class="settings-btn" aria-label="Settings" @click="emit('navigate', 'settings')">⚙</button>
    </div>
  </div>
</template>

<style scoped>
.post-view {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding-bottom: 48px;
}
.compose {
  flex: 1;
  padding: 20px 20px 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.textarea {
  width: 100%;
  box-sizing: border-box;
  resize: none;
  overflow: hidden;
  background: transparent;
  border: none;
  outline: none;
  color: var(--color-text);
  font-size: 15px;
  font-family: inherit;
  padding: 0;
  line-height: 1.6;
}
.textarea::placeholder {
  color: rgba(255, 255, 255, 0.2);
}
.bottom-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 10px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.instance-label {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.15);
}
.settings-btn {
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.15);
  font-size: 14px;
  cursor: pointer;
  padding: 4px;
  transition: color 0.15s;
}
.settings-btn:hover {
  color: rgba(255, 255, 255, 0.5);
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.6s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
.ui-reveal {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 12px;
}
.info-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.options-toggle {
  align-self: flex-start;
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: 11px;
  cursor: pointer;
  padding: 0;
  text-align: left;
}
.options-hint {
  font-size: 11px;
  color: var(--color-text-muted);
  opacity: 0.6;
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
.post-success {
  font-size: 11px;
  color: var(--color-success);
}
.btn-clear {
  padding: 6px 10px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius);
  color: var(--color-text-muted);
  font-size: 11px;
  cursor: pointer;
  transition: color 0.15s;
}
.btn-clear:hover {
  color: var(--color-danger);
}
.btn-post {
  padding: 6px 16px;
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text-muted);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s;
}
.btn-post:not(:disabled):hover {
  border-color: var(--color-accent);
  color: var(--color-text);
}
.btn-post:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}
</style>
