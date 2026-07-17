<script lang="ts" setup>
import type {
  OpenVisibility,
  QuotePolicy,
  Visibility,
} from '@/services/visibilityLockService'
import type { ViewName } from '@/types/navigation'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import HighlightedTextarea from '@/components/HighlightedTextarea.vue'
import { useTimer } from '@/composables/useTimer'
import { getStoredAuth } from '@/services/authService'
import {
  defaultLanguage,
  fetchCharLimit,
  postStatus,
  QUOTE_OPTIONS,
  SUPPORTED_LANGUAGES,
  VISIBILITY_OPTIONS,
} from '@/services/postingService'
import {
  applyVisibilityChange,
  isOpenVisibility,
  isQuotePolicy,
  isVisibilityToggleShortcut,
} from '@/services/visibilityLockService'

const emit = defineEmits<{ navigate: [view: ViewName] }>()

// --- Refs ---

const editorRef = ref<InstanceType<typeof HighlightedTextarea>>()
const showOptions = ref(false)
const accessToken = ref('')
const instanceUrl = ref('')
const text = ref('')
const langCode = ref(defaultLanguage())
const visibility = ref<Visibility>('public')
const previousVisibility = ref<OpenVisibility>('public')
const quotePolicy = ref<QuotePolicy>('anyone')
const previousQuotePolicy = ref<QuotePolicy>('anyone')
const submitting = ref(false)
const postError = ref('')
const postSuccess = ref(false)
const confirmingClear = ref(false)
const charLimit = ref(500)
const charsLeft = computed(() => charLimit.value - text.value.length)
const suppressVisibilitySideEffects = ref(false)

// --- Timers ---

const clearConfirmTimer = useTimer()
const successTimer = useTimer()

// --- Constants ---

const CLEAR_CONFIRM_TIMEOUT = 3000

// --- Textarea ---

function focusTextarea() {
  nextTick(() => editorRef.value?.focus())
}

function toggleOptions() {
  showOptions.value = !showOptions.value
  if (!showOptions.value)
    focusTextarea()
}

function toggleFollowersVisibility() {
  visibility.value = visibility.value === 'private'
    ? previousVisibility.value
    : 'private'
}

function handleEditorShortcut(event: KeyboardEvent) {
  if (postSuccess.value || !isVisibilityToggleShortcut(event))
    return
  event.preventDefault()
  toggleFollowersVisibility()
}

// --- Clear confirmation ---

function clearClearConfirm() {
  confirmingClear.value = false
  clearConfirmTimer.clear()
}

function handleClear() {
  if (!text.value.trim()) {
    focusTextarea()
    return
  }
  if (confirmingClear.value) {
    text.value = ''
    clearClearConfirm()
    focusTextarea()
    return
  }
  confirmingClear.value = true
  clearConfirmTimer.set(() => {
    confirmingClear.value = false
  }, CLEAR_CONFIRM_TIMEOUT)
}

// --- Computed ---

const canPost = computed(
  () => text.value.trim().length > 0 && !submitting.value && !postSuccess.value && charsLeft.value >= 0,
)

const previousVisibilityLabel = computed(() =>
  VISIBILITY_OPTIONS.find(v => v.value === previousVisibility.value)!.label,
)
const visibilityToggleLabel = computed(() => visibility.value === 'private'
  ? `Restore visibility to ${previousVisibilityLabel.value}`
  : 'Set visibility to Followers')
const visibilityToggleTitle = computed(() => `${visibilityToggleLabel.value} (Ctrl/⌘+Shift+L)`)
const optionsToggleLabel = computed(() => showOptions.value ? 'Hide post options' : 'Show post options')

// --- Watchers ---

watch(visibility, (val, oldVal) => {
  if (suppressVisibilitySideEffects.value || oldVal === undefined || oldVal === val)
    return
  const next = applyVisibilityChange({
    visibility: oldVal,
    quotePolicy: quotePolicy.value,
    previousVisibility: previousVisibility.value,
    previousQuotePolicy: previousQuotePolicy.value,
  }, val)
  quotePolicy.value = next.quotePolicy
  previousVisibility.value = next.previousVisibility
  previousQuotePolicy.value = next.previousQuotePolicy
})

watch(text, (val, oldVal) => {
  if (confirmingClear.value && val !== oldVal)
    clearClearConfirm()
})

// Persist options on change
watch([langCode, visibility, quotePolicy, previousVisibility, previousQuotePolicy], () => {
  browser.storage.local.set({
    postOptions: {
      langCode: langCode.value,
      visibility: visibility.value,
      quotePolicy: quotePolicy.value,
      previousVisibility: previousVisibility.value,
      previousQuotePolicy: previousQuotePolicy.value,
    },
  })
})

// --- Storage change handler ---

function insertPageLink(title: string, url: string) {
  const snippet = title ? `${title}\n${url}` : url
  // Delegate the append to the component — it is IME-composition-safe and
  // handles cursor placement after the model/DOM sync.
  editorRef.value?.appendBlock(snippet)
}

function handleStorageChange(changes: Record<string, { newValue?: unknown }>) {
  const pending = changes.pendingInsert?.newValue as { title: string, url: string } | undefined
  if (pending) {
    insertPageLink(pending.title, pending.url)
    browser.storage.local.remove('pendingInsert')
  }
}

// --- Initialization ---

interface StoredOptions {
  langCode: string
  visibility: string
  quotePolicy: string
  previousVisibility?: string
  previousQuotePolicy?: string
}

async function loadAuth() {
  const stored = await getStoredAuth()
  if (!stored) {
    emit('navigate', 'welcome')
    return false
  }
  accessToken.value = stored.accessToken
  instanceUrl.value = stored.instanceUrl

  const { charLimit: cachedLimit } = await browser.storage.local.get('charLimit') as { charLimit?: number }
  if (cachedLimit)
    charLimit.value = cachedLimit
  fetchCharLimit(stored.instanceUrl).then((limit) => {
    charLimit.value = limit
    browser.storage.local.set({ charLimit: limit })
  }).catch(() => {})

  return true
}

async function loadOptions() {
  const { postOptions, pendingInsert } = await browser.storage.local.get(['postOptions', 'pendingInsert']) as {
    postOptions?: StoredOptions
    pendingInsert?: { title: string, url: string }
  }
  nextTick(() => editorRef.value?.focus())
  if (postOptions) {
    const storedVisibility = (
      ['public', 'unlisted', 'private', 'direct'] as Visibility[]
    ).includes(postOptions.visibility as Visibility)
      ? postOptions.visibility as Visibility
      : 'public'
    const storedQuote = isQuotePolicy(postOptions.quotePolicy)
      ? postOptions.quotePolicy
      : 'anyone'
    const storedPreviousVisibility = postOptions.previousVisibility
      && isOpenVisibility(postOptions.previousVisibility)
      ? postOptions.previousVisibility
      : (isOpenVisibility(storedVisibility) ? storedVisibility : 'public')
    const storedPreviousQuote = postOptions.previousQuotePolicy
      && isQuotePolicy(postOptions.previousQuotePolicy)
      ? postOptions.previousQuotePolicy
      : (storedVisibility === 'private' ? 'anyone' : storedQuote)

    suppressVisibilitySideEffects.value = true
    langCode.value = postOptions.langCode as typeof langCode.value
    previousVisibility.value = storedPreviousVisibility
    previousQuotePolicy.value = storedPreviousQuote
    quotePolicy.value = storedQuote
    visibility.value = storedVisibility
    await nextTick()
    suppressVisibilitySideEffects.value = false
  }
  if (pendingInsert) {
    insertPageLink(pendingInsert.title, pendingInsert.url)
    browser.storage.local.remove('pendingInsert')
  }
}

onMounted(async () => {
  if (!await loadAuth())
    return

  await loadOptions()
  // Drop legacy focus-mode preference if present
  browser.storage.local.remove('focusModeEnabled')

  browser.storage.onChanged.addListener(handleStorageChange)
})

onUnmounted(() => {
  browser.storage.onChanged.removeListener(handleStorageChange)
})

// --- Actions ---

async function submit() {
  if (!canPost.value)
    return
  clearClearConfirm()
  postError.value = ''
  submitting.value = true
  try {
    await postStatus({
      text: text.value,
      language: langCode.value,
      visibility: visibility.value,
      quotePolicy: quotePolicy.value,
      accessToken: accessToken.value,
      instanceUrl: instanceUrl.value,
    })
    submitting.value = false
    postSuccess.value = true
    successTimer.set(() => {
      text.value = ''
      postSuccess.value = false
      focusTextarea()
    }, 2000)
  }
  catch (e) {
    postError.value
      = e instanceof Error ? e.message : 'Something went wrong. Please try again.'
    submitting.value = false
    focusTextarea()
  }
}
</script>

<template>
  <div class="post-view">
    <!-- Compose area -->
    <div class="compose">
      <HighlightedTextarea
        ref="editorRef"
        v-model="text"
        :disabled="postSuccess"
        @focus="showOptions = false"
        @keydown="handleEditorShortcut"
      />

      <div class="controls-zone">
        <!-- Info row: actions left, char count right -->
        <div class="info-row">
          <div class="info-actions">
            <button
              type="button"
              class="visibility-lock"
              :class="{ active: visibility === 'private' }"
              :aria-label="visibilityToggleLabel"
              aria-keyshortcuts="Control+Shift+L Meta+Shift+L"
              :aria-pressed="visibility === 'private'"
              :title="visibilityToggleTitle"
              :disabled="postSuccess"
              @click="toggleFollowersVisibility"
            >
              <svg v-if="visibility === 'private'" aria-hidden="true" viewBox="0 0 24 24">
                <rect x="4" y="10" width="16" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
              </svg>
              <svg v-else aria-hidden="true" viewBox="0 0 24 24">
                <rect x="4" y="10" width="16" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 7.6-1.7" />
              </svg>
            </button>
            <button
              class="options-toggle"
              :aria-label="optionsToggleLabel"
              :aria-expanded="showOptions"
              aria-controls="options-grid"
              :title="optionsToggleLabel"
              :disabled="postSuccess"
              @click="toggleOptions"
            >
              <svg aria-hidden="true" viewBox="0 0 32 24">
                <path v-if="showOptions" d="m9 8 7 7 7-7" />
                <path v-else d="m12 5 7 7-7 7" />
              </svg>
            </button>
          </div>
          <span
            class="char-count"
            :class="{ warn: charsLeft < 20, over: charsLeft < 0 }"
            :aria-label="`${charsLeft} characters remaining`"
          >{{ charsLeft }}</span>
        </div>

        <!-- Options grid -->
        <div
          v-show="showOptions"
          id="options-grid"
          class="options-grid"
          :aria-hidden="!showOptions"
        >
          <label class="option-label" for="select-visibility">Visibility</label>
          <select id="select-visibility" v-model="visibility" class="select" :disabled="postSuccess">
            <option v-for="vis in VISIBILITY_OPTIONS" :key="vis.value" :value="vis.value">
              {{ vis.label }}
            </option>
          </select>

          <label class="option-label" for="select-quote">Who can quote</label>
          <select id="select-quote" v-model="quotePolicy" class="select" :disabled="postSuccess || visibility === 'private'">
            <option v-for="q in QUOTE_OPTIONS" :key="q.value" :value="q.value">
              {{ q.label }}
            </option>
          </select>

          <label class="option-label" for="select-language">Language</label>
          <select id="select-language" v-model="langCode" class="select" :disabled="postSuccess">
            <option v-for="lang in SUPPORTED_LANGUAGES" :key="lang.code" :value="lang.code">
              {{ lang.label }}
            </option>
          </select>
        </div>

        <!-- Post row -->
        <div class="post-row">
          <span v-if="postSuccess" class="post-success" role="status">Posted ✓</span>
          <div class="post-actions">
            <button class="btn-clear" :disabled="postSuccess || !text.trim()" @click="handleClear">
              {{ confirmingClear ? 'Sure?' : 'Clear' }}
            </button>
            <button class="btn-post" :disabled="!canPost" :aria-busy="submitting" @click="submit">
              {{ submitting ? 'Posting…' : 'Post' }}
            </button>
          </div>
        </div>
      </div>

      <p v-if="postError" class="post-error" role="alert">
        {{ postError }}
      </p>
    </div>

    <!-- Bottom bar -->
    <div class="bottom-bar">
      <span class="instance-label">Post to {{ instanceUrl }}</span>
      <div class="bottom-actions">
        <button class="settings-btn" aria-label="Go to settings" @click="emit('navigate', 'settings')">
          Settings
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.post-view {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding-bottom: var(--space-12);
}
.compose {
  flex: 1;
  padding: var(--space-5) var(--space-3) var(--space-3) var(--space-6);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}
.visibility-lock {
  display: grid;
  place-items: center;
  flex: none;
  width: 20px;
  height: 20px;
  padding: 0;
  background: none;
  border: none;
  color: var(--color-text-muted);
  cursor: pointer;
  opacity: 0.6;
  transition:
    color 0.15s,
    opacity 0.15s;
}
.visibility-lock svg,
.options-toggle svg {
  height: 17px;
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.8;
}
.visibility-lock svg {
  width: 17px;
}
.options-toggle svg {
  width: 24px;
}
.visibility-lock.active {
  color: var(--color-accent);
  opacity: 1;
}
.visibility-lock:not(:disabled):hover {
  opacity: 1;
}
.visibility-lock:disabled {
  opacity: 0.25;
  cursor: not-allowed;
}

.bottom-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  padding: var(--space-3) var(--space-4);
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.instance-label {
  font-size: var(--text-base);
  color: var(--color-text-subtle);
}
.controls-zone {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin-top: var(--space-3);
  margin-right: var(--space-2);
}
.info-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}
.info-actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}
.options-toggle {
  display: grid;
  place-items: center;
  background: none;
  border: none;
  color: var(--color-text-muted);
  cursor: pointer;
  padding: 0;
  opacity: 0.6;
  transition: opacity 0.15s;
}
.options-toggle:not(:disabled):hover {
  opacity: 1;
}
.options-toggle:disabled {
  opacity: 0.25;
  cursor: not-allowed;
}
.options-grid {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: var(--space-2) var(--space-3);
  align-items: center;
}
.option-label {
  font-size: var(--text-base);
  color: var(--color-text-muted);
  white-space: nowrap;
}
.select {
  background: var(--color-select-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text);
  font-size: var(--text-md);
  padding: var(--space-1) var(--space-2);
  cursor: pointer;
  width: 100%;
}
.select:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.post-error {
  font-size: var(--text-base);
  color: var(--color-danger);
  margin: 0;
}
.post-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}
.post-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-2);
  margin-left: auto;
  margin-right: 0;
}
.char-count {
  font-size: var(--text-base);
  color: var(--color-text-muted);
}
.char-count.warn {
  color: var(--color-warning);
}
.char-count.over {
  color: var(--color-danger);
}
.post-success {
  font-size: var(--text-base);
  color: var(--color-success);
  white-space: nowrap;
}
.btn-clear {
  padding: var(--space-1);
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  font-size: var(--text-md);
  cursor: pointer;
  transition: color 0.15s;
}
.btn-clear:not(:disabled):hover {
  color: var(--color-danger);
}
.btn-clear:disabled {
  opacity: 0.25;
  cursor: not-allowed;
}
.btn-post {
  padding: var(--space-1);
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  font-size: var(--text-md);
  font-weight: 400;
  cursor: pointer;
  transition: color 0.15s;
}
.btn-post:not(:disabled):hover {
  color: var(--color-accent);
}
.btn-post:disabled {
  opacity: 0.25;
  cursor: not-allowed;
}
.bottom-actions {
  display: flex;
  gap: var(--space-1);
}
</style>
