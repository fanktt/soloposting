<script lang="ts" setup>
import type { ViewName } from '@/types/navigation'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import HighlightedTextarea from '@/components/HighlightedTextarea.vue'
import { useFocusMode } from '@/composables/useFocusMode'
import { useTimer } from '@/composables/useTimer'
import { getStoredAuth } from '@/services/authService'
import {
  canSaveDraft,
  getDraftsEnabled,
  getFocusModeEnabled,
  MAX_DRAFTS,
  saveDraft,
} from '@/services/draftService'
import {
  defaultLanguage,
  fetchCharLimit,
  postStatus,
  QUOTE_OPTIONS,
  SUPPORTED_LANGUAGES,
  VISIBILITY_OPTIONS,
} from '@/services/postingService'

const emit = defineEmits<{ navigate: [view: ViewName] }>()

// --- Refs ---

const editorRef = ref<InstanceType<typeof HighlightedTextarea>>()
const showOptions = ref(false)
const draftSaved = ref(false)
const canSave = ref(true)
const draftsEnabled = ref(true)
const focusModeEnabled = ref(false)
const accessToken = ref('')
const instanceUrl = ref('')
const text = ref('')
const langCode = ref(defaultLanguage())
const visibility = ref<'public' | 'unlisted' | 'private' | 'direct'>('public')
const quotePolicy = ref<'anyone' | 'followers' | 'nobody'>('anyone')
const submitting = ref(false)
const postError = ref('')
const postSuccess = ref(false)
const confirmingClear = ref(false)
const charLimit = ref(500)
const pendingInsertHandled = ref(false)
const charsLeft = computed(() => charLimit.value - text.value.length)

// --- Timers ---

const clearConfirmTimer = useTimer()
const successTimer = useTimer()
const draftSavedTimer = useTimer()

// --- Focus mode ---

const {
  showControls,
  showBottomBar,
  scheduleControls,
  handleTextareaFocus,
  handleTextareaBlur,
} = useFocusMode({ text, charsLeft, focusModeEnabled, showOptions })

// --- Constants ---

const CLEAR_CONFIRM_TIMEOUT = 3000
const TEXTAREA_MAX_HEIGHT_RATIO = 0.60

// --- Textarea ---

function autoResize() {
  const el = editorRef.value?.editorRef
  if (!el)
    return
  const maxHeight = Math.floor(window.innerHeight * TEXTAREA_MAX_HEIGHT_RATIO)
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`
  el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden'
}

function focusTextarea() {
  nextTick(() => editorRef.value?.focus())
}

function toggleOptions() {
  showOptions.value = !showOptions.value
  if (!showOptions.value)
    focusTextarea()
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

const currentVisibility = computed(() => VISIBILITY_OPTIONS.find(v => v.value === visibility.value)!)
const currentQuote = computed(() => QUOTE_OPTIONS.find(q => q.value === quotePolicy.value)!)
const optionsHint = computed(() =>
  `${currentVisibility.value.label} · ${currentQuote.value.label} · ${langCode.value}`,
)

// --- Watchers ---

// Force nobody when visibility is followers-only
watch(visibility, (val) => {
  if (val === 'private')
    quotePolicy.value = 'nobody'
})

// Draft auto-save; also sync autoResize + scheduleControls for programmatic changes
// (clear button, post success, insertPageLink). @input handles the same during user typing.
watch(text, (val, oldVal) => {
  if (confirmingClear.value && val !== oldVal)
    clearClearConfirm()
  browser.storage.local.set({ draft: val })
  nextTick(() => {
    autoResize()
    scheduleControls()
  })
})

// Persist options on change
watch([langCode, visibility, quotePolicy, showOptions], () => {
  browser.storage.local.set({
    postOptions: {
      langCode: langCode.value,
      visibility: visibility.value,
      quotePolicy: quotePolicy.value,
      showOptions: showOptions.value,
    },
  })
})

// --- Storage change handler ---

function insertPageLink(title: string, url: string) {
  const snippet = title ? `${title}\n${url}` : url
  text.value = text.value ? `${text.value}\n\n${snippet}` : snippet
  // Move cursor to end of contenteditable after insertion
  nextTick(() => {
    const el = editorRef.value?.editorRef
    if (!el)
      return
    el.focus()
    const range = document.createRange()
    range.selectNodeContents(el)
    range.collapse(false)
    const sel = window.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(range)
  })
}

function handleStorageChange(changes: Record<string, { newValue?: unknown }>) {
  if (changes.pendingInsert?.newValue) {
    const pending = changes.pendingInsert.newValue as { title: string, url: string } | null
    if (pending) {
      // Reset flag for fresh context menu clicks (new pendingInsert)
      // This allows the user to clear textarea and share again
      pendingInsertHandled.value = false
      insertPageLink(pending.title, pending.url)
      browser.storage.local.remove('pendingInsert')
    }
  }
  if (changes.loadDraftText?.newValue) {
    text.value = changes.loadDraftText.newValue as string
    browser.storage.local.remove('loadDraftText')
  }
  if (changes.drafts) {
    canSave.value = changes.drafts.newValue
      ? (changes.drafts.newValue as unknown[]).length < MAX_DRAFTS
      : true
  }
  if (changes.draftsEnabled !== undefined) {
    draftsEnabled.value = changes.draftsEnabled.newValue as boolean ?? true
  }
  if (changes.focusModeEnabled !== undefined) {
    focusModeEnabled.value = changes.focusModeEnabled.newValue as boolean ?? false
  }
}

// --- Initialization ---

interface StoredOptions {
  langCode: string
  visibility: string
  quotePolicy: string
  showOptions: boolean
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

async function loadDraftAndOptions() {
  const { draft, postOptions, pendingInsert } = await browser.storage.local.get(['draft', 'postOptions', 'pendingInsert']) as {
    draft?: string
    postOptions?: StoredOptions
    pendingInsert?: { title: string, url: string }
  }
  if (draft)
    text.value = draft
  nextTick(() => editorRef.value?.focus())
  if (postOptions) {
    langCode.value = postOptions.langCode as typeof langCode.value
    visibility.value = postOptions.visibility as typeof visibility.value
    quotePolicy.value = postOptions.quotePolicy as typeof quotePolicy.value
    showOptions.value = postOptions.showOptions
  }
  if (pendingInsert) {
    pendingInsertHandled.value = true
    insertPageLink(pendingInsert.title, pendingInsert.url)
    browser.storage.local.remove('pendingInsert')
  }

  const { loadDraftText } = await browser.storage.local.get('loadDraftText') as { loadDraftText?: string }
  if (loadDraftText) {
    text.value = loadDraftText
    browser.storage.local.remove('loadDraftText')
  }
}

async function loadFeatureFlags() {
  draftsEnabled.value = await getDraftsEnabled()
  focusModeEnabled.value = await getFocusModeEnabled()
  canSave.value = await canSaveDraft()
}

onMounted(async () => {
  window.addEventListener('resize', autoResize)

  if (!await loadAuth())
    return

  await loadDraftAndOptions()
  await loadFeatureFlags()
  scheduleControls()

  browser.storage.onChanged.addListener(handleStorageChange)
})

onUnmounted(() => {
  window.removeEventListener('resize', autoResize)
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
      browser.storage.local.remove('draft')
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

async function _handleSaveDraft() {
  if (!text.value.trim() || !canSave.value)
    return
  clearClearConfirm()
  await saveDraft(text.value)
  text.value = ''
  canSave.value = await canSaveDraft()
  draftSaved.value = true
  draftSavedTimer.set(() => {
    draftSaved.value = false
  }, 2000)
  focusTextarea()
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
        @focus="handleTextareaFocus"
        @blur="handleTextareaBlur"
        @input="autoResize(); scheduleControls()"
      />

      <div class="controls-zone">
        <Transition name="fade">
          <div v-if="showControls" class="ui-reveal">
            <!-- Info row: hint left, char count right -->
            <div class="info-row">
              <button class="options-toggle" :aria-expanded="showOptions" aria-controls="options-grid" :disabled="postSuccess" @click="toggleOptions">
                {{ showOptions ? '▲' : '▼' }} {{ optionsHint }}
              </button>
              <span
                class="char-count"
                :class="{ warn: charsLeft < 20, over: charsLeft < 0 }"
                aria-live="polite"
              >{{ charsLeft }}<span class="sr-only"> characters remaining</span></span>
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
              <span v-else-if="draftSaved" class="post-success" role="status">Draft saved ✓</span>
              <div class="post-actions">
                <button class="btn-clear" :disabled="postSuccess || !text.trim()" @click="handleClear">
                  {{ confirmingClear ? 'Sure?' : 'Clear' }}
                </button>
                <!-- Save button hidden until Drafts feature is fully tested -->
                <!--
                <button
                  v-if="draftsEnabled"
                  class="btn-save"
                  :disabled="postSuccess || !canSave || !text.trim()"
                  @click="_handleSaveDraft"
                >
                  Save
                </button>
                -->
                <button class="btn-post" :disabled="!canPost" :aria-busy="submitting" @click="submit">
                  {{ submitting ? 'Posting…' : 'Post' }}
                </button>
              </div>
            </div>
          </div>
        </Transition>
      </div>

      <p v-if="postError" class="post-error" role="alert">
        {{ postError }}
      </p>
    </div>

    <!-- Bottom bar -->
    <div v-if="showBottomBar" class="bottom-bar">
      <span class="instance-label">Post to {{ instanceUrl }}</span>
      <div class="bottom-actions">
        <!-- Drafts nav hidden until Drafts feature is fully tested -->
        <!--
        <button v-if="draftsEnabled" class="settings-btn" @click="emit('navigate', 'draft')">
          Drafts
        </button>
        -->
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
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.6s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
.controls-zone {
  min-height: 56px;
  margin-right: var(--space-2);
}
.ui-reveal {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin-top: var(--space-3);
}
.info-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}
.options-toggle {
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: var(--text-base);
  cursor: pointer;
  padding: 0;
  text-align: left;
  opacity: 0.6;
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
.btn-post,
.btn-save {
  padding: var(--space-1);
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  font-size: var(--text-md);
  font-weight: 400;
  cursor: pointer;
  transition: color 0.15s;
}
.btn-post:not(:disabled):hover,
.btn-save:not(:disabled):hover {
  color: var(--color-accent);
}
.btn-post:disabled,
.btn-save:disabled {
  opacity: 0.25;
  cursor: not-allowed;
}
.bottom-actions {
  display: flex;
  gap: var(--space-1);
}
</style>
