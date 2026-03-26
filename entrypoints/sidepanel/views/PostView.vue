<script lang="ts" setup>
import type { ViewName } from '@/types/navigation'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { getStoredAuth } from '@/services/authService'
import {
  canSaveDraft,
  getDraftsEnabled,
  getFocusModeEnabled,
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

const showOptions = ref(false)
const draftSaved = ref(false)
const canSave = ref(true)
const draftsEnabled = ref(true)
const focusModeEnabled = ref(false)
const textareaRef = ref<HTMLTextAreaElement>()
const TEXTAREA_MAX_HEIGHT_RATIO = 0.60
const CONTROLS_IDLE_MS = 10000
const TYPING_GRACE_MS = 700

function autoResize() {
  const el = textareaRef.value
  if (!el)
    return
  const maxHeight = Math.floor(window.innerHeight * TEXTAREA_MAX_HEIGHT_RATIO)
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`
  el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden'
}

// Credentials (loaded on mount)
const accessToken = ref('')
const instanceUrl = ref('')

// Compose state
const text = ref('')
const langCode = ref(defaultLanguage())
const visibility = ref<'public' | 'unlisted' | 'private' | 'direct'>('public')
const quotePolicy = ref<'anyone' | 'followers' | 'nobody'>('anyone')
const submitting = ref(false)
const postError = ref('')
const postSuccess = ref(false)
const confirmingClear = ref(false)
const CLEAR_CONFIRM_TIMEOUT = 3000
let clearConfirmTimer: ReturnType<typeof setTimeout> | null = null
let successTimer: ReturnType<typeof setTimeout> | null = null

function focusTextarea() {
  nextTick(() => textareaRef.value?.focus())
}

function clearClearConfirm() {
  confirmingClear.value = false
  if (clearConfirmTimer) {
    clearTimeout(clearConfirmTimer)
    clearConfirmTimer = null
  }
}

function startClearConfirmTimer() {
  if (clearConfirmTimer)
    clearTimeout(clearConfirmTimer)
  clearConfirmTimer = setTimeout(() => {
    confirmingClear.value = false
    clearConfirmTimer = null
  }, CLEAR_CONFIRM_TIMEOUT)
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
  startClearConfirmTimer()
}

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

const charLimit = ref(500)
const charsLeft = computed(() => charLimit.value - text.value.length)
const showControls = ref(true)
const isTextareaFocused = ref(false)
const isTyping = ref(false)
const isIdleReady = ref(false)
let idleTimer: ReturnType<typeof setTimeout> | null = null
let typingTimer: ReturnType<typeof setTimeout> | null = null

function clearControlsTimers() {
  if (idleTimer) {
    clearTimeout(idleTimer)
    idleTimer = null
  }
  if (typingTimer) {
    clearTimeout(typingTimer)
    typingTimer = null
  }
}

function hasComposeContent() {
  return Boolean(textareaRef.value?.value || text.value)
}

function updateControlsVisibility() {
  if (!focusModeEnabled.value) {
    showControls.value = true
    return
  }
  if (!isTextareaFocused.value) {
    showControls.value = true
    return
  }

  const hasContent = hasComposeContent()
  const shouldShowByOverflow = charsLeft.value < 0
  const shouldShowByIdle = isIdleReady.value

  showControls.value = !isTyping.value
    && (shouldShowByOverflow || (hasContent && shouldShowByIdle))
}

function scheduleControls(markTyping = true) {
  clearControlsTimers()

  if (!focusModeEnabled.value) {
    isTyping.value = false
    isIdleReady.value = true
    showControls.value = true
    return
  }

  if (!isTextareaFocused.value) {
    isTyping.value = false
    isIdleReady.value = false
    showControls.value = true
    return
  }

  isTyping.value = markTyping
  isIdleReady.value = false
  showControls.value = false

  if (markTyping) {
    typingTimer = setTimeout(() => {
      isTyping.value = false
      updateControlsVisibility()
    }, TYPING_GRACE_MS)
  }

  idleTimer = setTimeout(() => {
    isIdleReady.value = true
    updateControlsVisibility()
  }, CONTROLS_IDLE_MS)
}

function handleTextareaFocus() {
  isTextareaFocused.value = true
  scheduleControls(false)
}

function handleTextareaBlur() {
  isTextareaFocused.value = false
  clearControlsTimers()
  isTyping.value = false
  isIdleReady.value = false
  showControls.value = true
}

watch(showControls, (visible) => {
  if (!visible)
    showOptions.value = false
})

watch(focusModeEnabled, () => {
  scheduleControls(false)
})

const showBottomBar = computed(() => !focusModeEnabled.value || showControls.value)
const canPost = computed(
  () => text.value.trim().length > 0 && !submitting.value && !postSuccess.value && charsLeft.value >= 0,
)

// Labels for hint display
const currentVisibility = computed(() => VISIBILITY_OPTIONS.find(v => v.value === visibility.value)!)
const currentQuote = computed(() => QUOTE_OPTIONS.find(q => q.value === quotePolicy.value)!)
const optionsHint = computed(() =>
  `${currentVisibility.value.label} · ${currentQuote.value.label} · ${langCode.value}`,
)

function insertPageLink(title: string, url: string) {
  const snippet = title ? `${title}\n${url}` : url
  text.value = text.value ? `${text.value}\n\n${snippet}` : snippet
}

function handleStorageChange(changes: Record<string, { newValue?: unknown }>) {
  if (changes.pendingInsert?.newValue) {
    const { title, url } = changes.pendingInsert.newValue as { title: string, url: string }
    insertPageLink(title, url)
    browser.storage.local.remove('pendingInsert')
  }
  if (changes.loadDraftText?.newValue) {
    text.value = changes.loadDraftText.newValue as string
    browser.storage.local.remove('loadDraftText')
  }
  if (changes.drafts) {
    canSave.value = changes.drafts.newValue
      ? (changes.drafts.newValue as unknown[]).length < 5
      : true
  }
  if (changes.draftsEnabled !== undefined) {
    draftsEnabled.value = changes.draftsEnabled.newValue as boolean ?? true
  }
  if (changes.focusModeEnabled !== undefined) {
    focusModeEnabled.value = changes.focusModeEnabled.newValue as boolean ?? false
  }
}

onMounted(async () => {
  window.addEventListener('resize', autoResize)

  const stored = await getStoredAuth()
  if (!stored) {
    emit('navigate', 'welcome')
    return
  }
  accessToken.value = stored.accessToken
  instanceUrl.value = stored.instanceUrl

  // Char limit: use cached value immediately, refresh in background
  const { charLimit: cachedLimit } = await browser.storage.local.get('charLimit') as { charLimit?: number }
  if (cachedLimit)
    charLimit.value = cachedLimit
  fetchCharLimit(stored.instanceUrl).then((limit) => {
    charLimit.value = limit
    browser.storage.local.set({ charLimit: limit })
  }).catch(() => {})

  interface StoredOptions { langCode: string, visibility: string, quotePolicy: string, showOptions: boolean }
  const { draft, postOptions, pendingInsert } = await browser.storage.local.get(['draft', 'postOptions', 'pendingInsert']) as {
    draft?: string
    postOptions?: StoredOptions
    pendingInsert?: { title: string, url: string }
  }
  if (draft)
    text.value = draft
  nextTick(() => textareaRef.value?.focus())
  if (postOptions) {
    langCode.value = postOptions.langCode as typeof langCode.value
    visibility.value = postOptions.visibility as typeof visibility.value
    quotePolicy.value = postOptions.quotePolicy as typeof quotePolicy.value
    showOptions.value = postOptions.showOptions
  }
  if (pendingInsert) {
    insertPageLink(pendingInsert.title, pendingInsert.url)
    browser.storage.local.remove('pendingInsert')
  }

  // Check loadDraftText (from DraftView)
  const { loadDraftText } = await browser.storage.local.get('loadDraftText') as { loadDraftText?: string }
  if (loadDraftText) {
    text.value = loadDraftText
    browser.storage.local.remove('loadDraftText')
  }

  // Check drafts feature toggle
  draftsEnabled.value = await getDraftsEnabled()
  focusModeEnabled.value = await getFocusModeEnabled()
  canSave.value = await canSaveDraft()
  scheduleControls()

  browser.storage.onChanged.addListener(handleStorageChange)
})

onUnmounted(() => {
  window.removeEventListener('resize', autoResize)
  clearControlsTimers()
  clearClearConfirm()
  if (successTimer) {
    clearTimeout(successTimer)
    successTimer = null
  }
  browser.storage.onChanged.removeListener(handleStorageChange)
})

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
    successTimer = setTimeout(() => {
      successTimer = null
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

async function handleSaveDraft() {
  if (!text.value.trim() || !canSave.value)
    return
  clearClearConfirm()
  await saveDraft(text.value)
  text.value = ''
  canSave.value = await canSaveDraft()
  draftSaved.value = true
  setTimeout(() => {
    draftSaved.value = false
  }, 2000)
  focusTextarea()
}
</script>

<template>
  <div class="post-view">
    <!-- Compose area -->
    <div class="compose">
      <textarea
        ref="textareaRef"
        v-model="text"
        name="status"
        class="textarea"
        :class="{ disabled: postSuccess }"
        :disabled="postSuccess"
        aria-label="Compose status"
        rows="1"
        @focus="handleTextareaFocus"
        @blur="handleTextareaBlur"
        @input="autoResize(); scheduleControls()"
      />

      <div class="controls-zone">
        <Transition name="fade">
          <div v-if="showControls" class="ui-reveal">
            <!-- Info row: hint left, char count right -->
            <div class="info-row">
              <button class="options-toggle" :aria-expanded="showOptions" :disabled="postSuccess" @click="showOptions = !showOptions">
                {{ showOptions ? '▲' : '▼' }} {{ optionsHint }}
              </button>
              <span class="char-count" :class="{ warn: charsLeft < 20, over: charsLeft < 0 }" :aria-label="`${charsLeft} characters remaining`">{{ charsLeft }}</span>
            </div>

            <!-- Options grid -->
            <div v-show="showOptions" class="options-grid">
              <label class="option-label">Visibility</label>
              <select v-model="visibility" class="select" :disabled="postSuccess">
                <option v-for="vis in VISIBILITY_OPTIONS" :key="vis.value" :value="vis.value">
                  {{ vis.label }}
                </option>
              </select>

              <label class="option-label">Who can quote</label>
              <select v-model="quotePolicy" class="select" :disabled="postSuccess || visibility === 'private'">
                <option v-for="q in QUOTE_OPTIONS" :key="q.value" :value="q.value">
                  {{ q.label }}
                </option>
              </select>

              <label class="option-label">Language</label>
              <select v-model="langCode" class="select" :disabled="postSuccess">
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
                  @click="handleSaveDraft"
                >
                  Save
                </button>
                -->
                <button class="btn-post" :disabled="!canPost" @click="submit">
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
        <button class="settings-btn" @click="emit('navigate', 'settings')">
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
  padding-bottom: 48px;
}
.compose {
  flex: 1;
  padding: 20px 6px 10px 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.textarea {
  width: 100%;
  resize: none;
  overflow-y: hidden;
  scrollbar-gutter: stable;
  max-height: 60vh;
  background: transparent;
  border: none;
  outline: none;
  caret-color: var(--color-text);
  color: var(--color-text);
  font-size: 19px;
  font-family: inherit;
  padding: 0;
  line-height: 1.6;
}
.textarea.disabled {
  opacity: 0.4;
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
  font-size: 15px;
  color: var(--color-text-subtle);
}
.settings-btn {
  background: none;
  border: none;
  color: var(--color-text-subtle);
  font-size: 15px;
  cursor: pointer;
  padding: 4px;
  transition: color 0.15s;
}
.settings-btn:hover {
  color: var(--color-text-muted);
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
}
.ui-reveal {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 12px;
  padding-right: 14px;
}
.info-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.options-toggle {
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: 15px;
  cursor: pointer;
  padding: 0;
  text-align: left;
  opacity: 0.6;
}
.options-grid {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px 10px;
  align-items: center;
}
.option-label {
  font-size: 15px;
  color: var(--color-text-muted);
  white-space: nowrap;
}
.select {
  background: var(--color-select-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text);
  font-size: 16px;
  padding: 4px 6px;
  cursor: pointer;
  width: 100%;
}
.select:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.post-error {
  font-size: 16px;
  color: var(--color-danger);
  margin: 0;
}
.post-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.post-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-left: auto;
  margin-right: -6px;
}
.char-count {
  font-size: 15px;
  color: var(--color-text-muted);
}
.char-count.warn {
  color: var(--color-warning);
}
.char-count.over {
  color: var(--color-danger);
}
.post-success {
  font-size: 15px;
  color: var(--color-success);
  white-space: nowrap;
}
.btn-clear {
  padding: 4px;
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  font-size: 17px;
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
  padding: 4px;
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  font-size: 17px;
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
  gap: 4px;
}
</style>
