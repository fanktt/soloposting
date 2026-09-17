<script lang="ts" setup>
import type { InstanceLimits } from '@/services/postingService'
import type {
  OpenVisibility,
  QuotePolicy,
  Visibility,
} from '@/services/visibilityLockService'
import type { ViewName } from '@/types/navigation'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import AttachmentStrip from '@/components/AttachmentStrip.vue'
import HighlightedTextarea from '@/components/HighlightedTextarea.vue'
import { useMediaAttachments } from '@/composables/useMediaAttachments'
import { useTimer } from '@/composables/useTimer'
import { getStoredAuth, hasMediaUploadScope } from '@/services/authService'
import { getMediaUploadsEnabled } from '@/services/mediaUploadSettingsService'
import { buildShareSnippet, isPendingInsert } from '@/services/pendingInsertService'
import {
  DEFAULT_INSTANCE_LIMITS,
  defaultLanguage,
  fetchInstanceLimits,
  postStatus,
  QUOTE_OPTIONS,
  SUPPORTED_LANGUAGES,
  VISIBILITY_OPTIONS,
} from '@/services/postingService'
import {
  applyVisibilityChange,
  isVisibilityToggleShortcut,
  normalizePostOptions,
} from '@/services/visibilityLockService'

const emit = defineEmits<{ navigate: [view: ViewName] }>()

// --- Refs ---

const editorRef = ref<InstanceType<typeof HighlightedTextarea>>()
const stripRef = ref<InstanceType<typeof AttachmentStrip>>()
const {
  attachments,
  hasAttachments,
  allHaveAlt,
  addFiles,
  removeAttachment,
  setAlt,
  clearAll,
  uploadAll,
} = useMediaAttachments()
const attachNotice = ref('')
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
const postedUrl = ref('')
const confirmingClear = ref(false)
const instanceLimits = ref<InstanceLimits>(DEFAULT_INSTANCE_LIMITS)
const charsLeft = computed(() => instanceLimits.value.charLimit - text.value.length)
const showAltValidation = ref(false)
const suppressVisibilitySideEffects = ref(false)
const mediaUploadsEnabled = ref(false)
const authHasMediaUploadScope = ref(false)

// --- Timers ---

const clearConfirmTimer = useTimer()
const successTimer = useTimer()
const attachNoticeTimer = useTimer()

// --- Constants ---

const CLEAR_CONFIRM_TIMEOUT = 3000

// --- Textarea ---

function focusTextarea() {
  nextTick(() => editorRef.value?.focus())
}

function toggleOptions() {
  showOptions.value = !showOptions.value
  if (showOptions.value)
    stripRef.value?.collapse()
  else
    focusTextarea()
}

function handleStripToggled(expanded: boolean) {
  if (expanded)
    showOptions.value = false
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
  if (!text.value.trim() && !hasAttachments.value) {
    focusTextarea()
    return
  }
  if (confirmingClear.value) {
    text.value = ''
    clearAll()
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

const canPost = computed(() => {
  const hasContent = text.value.trim().length > 0 || hasAttachments.value
  const attachmentsOk = !hasAttachments.value || allHaveAlt.value
  return hasContent && attachmentsOk && !submitting.value && !postSuccess.value && charsLeft.value >= 0
})
const needsAltHint = computed(() =>
  hasAttachments.value && !allHaveAlt.value && !submitting.value && !postSuccess.value)
const postButtonDisabled = computed(() => !needsAltHint.value && !canPost.value)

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
  if (postError.value && val !== oldVal)
    postError.value = ''
})

watch(allHaveAlt, (valid) => {
  if (valid)
    showAltValidation.value = false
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

function insertPageLink(title: string, url: string, quote?: string) {
  // Delegate the append to the component — it is IME-composition-safe and
  // handles cursor placement after the model/DOM sync.
  editorRef.value?.appendBlock(buildShareSnippet(title, url, quote))
}

function handlePasteFiles(files: File[]) {
  if (!mediaUploadsEnabled.value) {
    attachNotice.value = 'Enable media uploads in Settings first.'
    attachNoticeTimer.set(() => {
      attachNotice.value = ''
    }, 4000)
    return
  }
  const notice = addFiles(files, instanceLimits.value)
  if (notice) {
    attachNotice.value = notice
    attachNoticeTimer.set(() => {
      attachNotice.value = ''
    }, 4000)
  }
  if (attachments.value.length > 0) {
    const last = attachments.value[attachments.value.length - 1]
    if (last)
      nextTick(() => stripRef.value?.expand(last.localId))
  }
}

function handleEditorFocus() {
  showOptions.value = false
  stripRef.value?.collapse()
}

function handlePostUnavailable(focusAlt = false) {
  if (!needsAltHint.value)
    return
  showAltValidation.value = true
  stripRef.value?.revealFirstMissingAlt(focusAlt)
}

function handlePostClick() {
  if (canPost.value) {
    void submit()
    return
  }
  handlePostUnavailable(true)
}

function handlePostHover() {
  if (!canPost.value)
    handlePostUnavailable()
}

let pendingInsertQueue = Promise.resolve()
const consumedPendingInsertIds = new Set<string>()

function consumePendingInsert(pendingInsert: unknown): Promise<void> {
  pendingInsertQueue = pendingInsertQueue.then(async () => {
    if (pendingInsert === undefined)
      return
    if (isPendingInsert(pendingInsert) && (!pendingInsert.id || !consumedPendingInsertIds.has(pendingInsert.id))) {
      if (pendingInsert.id)
        consumedPendingInsertIds.add(pendingInsert.id)
      insertPageLink(pendingInsert.title, pendingInsert.url, pendingInsert.quote)
    }
    await browser.storage.local.remove('pendingInsert')
  }).catch(() => {})
  return pendingInsertQueue
}

function handleStorageChange(changes: Record<string, { newValue?: unknown }>) {
  if (changes.pendingInsert?.newValue !== undefined)
    void consumePendingInsert(changes.pendingInsert.newValue)
  if (typeof changes.mediaUploadsEnabled?.newValue === 'boolean')
    mediaUploadsEnabled.value = changes.mediaUploadsEnabled.newValue && authHasMediaUploadScope.value
}

// --- Initialization ---

interface StoredOptions {
  langCode: string
  visibility: string
  quotePolicy: string
  previousVisibility?: string
  previousQuotePolicy?: string
}

interface CachedInstanceLimits {
  instanceUrl: string
  limits: InstanceLimits
}

async function loadAuth() {
  const stored = await getStoredAuth()
  if (!stored) {
    emit('navigate', 'welcome')
    return false
  }
  accessToken.value = stored.accessToken
  instanceUrl.value = stored.instanceUrl
  authHasMediaUploadScope.value = hasMediaUploadScope(stored)

  const { instanceLimits: cachedLimits } = await browser.storage.local.get('instanceLimits') as { instanceLimits?: CachedInstanceLimits }
  if (cachedLimits?.instanceUrl === stored.instanceUrl)
    instanceLimits.value = cachedLimits.limits
  fetchInstanceLimits(stored.instanceUrl).then((limits) => {
    instanceLimits.value = limits
    browser.storage.local.set({
      instanceLimits: {
        instanceUrl: stored.instanceUrl,
        limits,
      },
    })
  }).catch(() => {})

  return true
}

async function loadOptions() {
  const [{ postOptions, pendingInsert }, storedMediaUploadsEnabled] = await Promise.all([
    browser.storage.local.get(['postOptions', 'pendingInsert']) as Promise<{
      postOptions?: StoredOptions
      pendingInsert?: unknown
    }>,
    getMediaUploadsEnabled(),
  ])
  mediaUploadsEnabled.value = storedMediaUploadsEnabled && authHasMediaUploadScope.value
  nextTick(() => editorRef.value?.focus())
  if (postOptions) {
    const normalized = normalizePostOptions(postOptions, defaultLanguage())

    suppressVisibilitySideEffects.value = true
    langCode.value = normalized.langCode as typeof langCode.value
    previousVisibility.value = normalized.previousVisibility
    previousQuotePolicy.value = normalized.previousQuotePolicy
    quotePolicy.value = normalized.quotePolicy
    visibility.value = normalized.visibility
    await nextTick()
    suppressVisibilitySideEffects.value = false
  }
  await consumePendingInsert(pendingInsert)
}

onMounted(async () => {
  if (!await loadAuth())
    return

  browser.storage.onChanged.addListener(handleStorageChange)
  await loadOptions()
  // Drop legacy focus-mode preference and old charLimit cache if present
  browser.storage.local.remove(['focusModeEnabled', 'charLimit'])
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
    let mediaIds: string[] | undefined
    if (hasAttachments.value) {
      const ids = await uploadAll({ instanceUrl: instanceUrl.value, accessToken: accessToken.value })
      if (!ids) {
        postError.value = 'Some images failed to upload. Check them and try again.'
        return
      }
      mediaIds = ids
    }
    const url = await postStatus({
      text: text.value,
      language: langCode.value,
      visibility: visibility.value,
      quotePolicy: quotePolicy.value,
      accessToken: accessToken.value,
      instanceUrl: instanceUrl.value,
      mediaIds,
    })
    postedUrl.value = url ?? ''
    postSuccess.value = true
    successTimer.set(() => {
      text.value = ''
      clearAll()
      postSuccess.value = false
      postedUrl.value = ''
      focusTextarea()
    }, 4000)
  }
  catch (e) {
    postError.value
      = e instanceof Error ? e.message : 'Something went wrong. Please try again.'
    focusTextarea()
  }
  finally {
    submitting.value = false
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
        @focus="handleEditorFocus"
        @keydown="handleEditorShortcut"
        @paste-files="handlePasteFiles"
      />
      <AttachmentStrip
        v-if="attachments.length > 0"
        ref="stripRef"
        :attachments="attachments"
        :disabled="postSuccess || submitting"
        :description-limit="instanceLimits.descriptionLimit"
        :show-alt-validation="showAltValidation"
        @remove-attachment="removeAttachment"
        @update-alt="setAlt"
        @toggled="handleStripToggled"
      />
      <p v-if="attachNotice" class="attach-notice" role="status">
        {{ attachNotice }}
      </p>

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
          <span v-if="postSuccess" class="post-success" role="status">
            Posted ✓
            <a
              v-if="postedUrl"
              class="post-view-link"
              :href="postedUrl"
              target="_blank"
              rel="noopener noreferrer"
            >View post</a>
          </span>
          <div class="post-actions">
            <button class="btn-clear" :disabled="postSuccess || (!text.trim() && !hasAttachments)" @click="handleClear">
              {{ confirmingClear ? 'Sure?' : 'Clear' }}
            </button>
            <button
              class="btn-post"
              :class="{ 'is-disabled': !canPost }"
              :disabled="postButtonDisabled"
              :aria-disabled="!canPost || undefined"
              :aria-busy="submitting"
              @click="handlePostClick"
              @mouseenter="handlePostHover"
            >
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
      <span class="instance-label" :title="`Post to ${instanceUrl}`">
        Post to {{ instanceUrl }}
      </span>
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
  min-width: 0;
  overflow: hidden;
  font-size: var(--text-base);
  color: var(--color-text-subtle);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bottom-actions {
  flex: none;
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
.post-view-link {
  margin-left: var(--space-2);
  color: var(--color-text);
  opacity: 0.75;
  text-decoration: underline;
  transition: opacity 0.15s;
}
.post-view-link:hover {
  opacity: 1;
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
.btn-post:not(:disabled):not(.is-disabled):hover {
  color: var(--color-accent);
}
.btn-post.is-disabled,
.btn-post:disabled {
  opacity: 0.25;
  cursor: not-allowed;
}
.bottom-actions {
  display: flex;
  gap: var(--space-1);
}
.attach-notice {
  font-size: var(--text-base);
  color: var(--color-warning);
  margin: 0;
}
</style>
