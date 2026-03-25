<script lang="ts" setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { getStoredAuth } from '@/services/authService'
import { canSaveDraft, getDraftsEnabled, saveDraft } from '@/services/draftService'
import {
  fetchCharLimit,
  postStatus,
  QUOTE_OPTIONS,
  SUPPORTED_LANGUAGES,
  VISIBILITY_OPTIONS,
} from '@/services/postingService'

const emit = defineEmits<{ navigate: [view: string] }>()

const showOptions = ref(false)
const showPostMenu = ref(false)
const showSaveConfirm = ref(false)
const draftSaved = ref(false)
const canSave = ref(true)
const draftsEnabled = ref(true)
const textareaRef = ref<HTMLTextAreaElement>()

function autoResize() {
  const el = textareaRef.value
  if (!el)
    return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}

// Credentials (loaded on mount)
const accessToken = ref('')
const instanceUrl = ref('')

// Compose state
const text = ref('')
const langCode = ref('en')
const visibility = ref<'public' | 'unlisted' | 'private' | 'direct'>('public')
const quotePolicy = ref<'anyone' | 'followers' | 'nobody'>('anyone')
const submitting = ref(false)
const postError = ref('')
const postSuccess = ref(false)

// Force nobody when visibility is followers-only
watch(visibility, (val) => {
  if (val === 'private')
    quotePolicy.value = 'nobody'
})

// Draft auto-save; also sync autoResize + scheduleControls for programmatic changes
// (clear button, post success, insertPageLink). @input handles the same during user typing.
watch(text, (val) => {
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
const showControls = ref(false)
let idleTimer: ReturnType<typeof setTimeout> | null = null

function scheduleControls() {
  if (idleTimer)
    clearTimeout(idleTimer)
  // Show immediately if over limit (uses committed text length)
  if (charsLeft.value < 0) {
    showControls.value = true
    return
  }
  showControls.value = false
  // Use DOM value so it works during IME composition too
  idleTimer = setTimeout(() => {
    if (textareaRef.value?.value || text.value)
      showControls.value = true
  }, 800)
}
const canPost = computed(
  () => text.value.trim().length > 0 && !submitting.value && charsLeft.value >= 0,
)

// Labels for hint display
const currentVisibility = computed(() => VISIBILITY_OPTIONS.find(v => v.value === visibility.value)!)
const currentQuote = computed(() => QUOTE_OPTIONS.find(q => q.value === quotePolicy.value)!)
const optionsHint = computed(() =>
  `${currentVisibility.value.label} · ${langCode.value} · ${currentQuote.value.label}`,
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
}

onMounted(async () => {
  const stored = await getStoredAuth()
  if (!stored)
    return
  accessToken.value = stored.accessToken
  instanceUrl.value = stored.instanceUrl

  // Char limit: use cached value immediately, refresh in background
  const { charLimit: cachedLimit } = await browser.storage.local.get('charLimit') as { charLimit?: number }
  if (cachedLimit)
    charLimit.value = cachedLimit
  fetchCharLimit(stored.instanceUrl).then((limit) => {
    charLimit.value = limit
    browser.storage.local.set({ charLimit: limit })
  })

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
  canSave.value = await canSaveDraft()

  browser.storage.onChanged.addListener(handleStorageChange)
})

onUnmounted(() => {
  browser.storage.onChanged.removeListener(handleStorageChange)
})

async function submit() {
  if (!canPost.value)
    return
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
    text.value = ''
    browser.storage.local.remove('draft')
    postSuccess.value = true
    setTimeout(() => {
      postSuccess.value = false
    }, 2000)
  }
  catch (e) {
    postError.value
      = e instanceof Error ? e.message : 'Something went wrong. Please try again.'
  }
  finally {
    submitting.value = false
  }
}

async function handleSaveDraft() {
  if (!text.value.trim() || !canSave.value)
    return
  await saveDraft(text.value)
  text.value = ''
  canSave.value = await canSaveDraft()
  showSaveConfirm.value = false
  showPostMenu.value = false
  draftSaved.value = true
  setTimeout(() => {
    draftSaved.value = false
  }, 2000)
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
            <span v-else-if="draftSaved" class="post-success">Draft saved ✓</span>
            <button v-if="text" class="btn-clear" @click="text = ''">
              Clear
            </button>
            <div class="post-btn-wrapper">
              <button class="btn-post" :disabled="!canPost" @click="submit">
                {{ submitting ? 'Posting…' : 'Post' }}
              </button>
              <button
                v-if="draftsEnabled"
                class="btn-post-dropdown"
                :disabled="!text.trim()"
                @click="showPostMenu = !showPostMenu"
              >
                ▼
              </button>
              <div v-if="draftsEnabled && showPostMenu" class="post-menu">
                <button
                  class="post-menu-item"
                  :disabled="!canSave || !text.trim()"
                  @click="showSaveConfirm = true; showPostMenu = false"
                >
                  Save as draft…
                </button>
              </div>
            </div>
          </div>
        </div>
      </Transition>

      <!-- Save confirmation modal -->
      <Teleport to="body">
        <div v-if="showSaveConfirm" class="modal-overlay" @click.self="showSaveConfirm = false">
          <div class="modal">
            <h3>Save as draft?</h3>
            <p>This will save the current content as a new draft.</p>
            <div class="modal-actions">
              <button class="btn-secondary" @click="showSaveConfirm = false">
                Cancel
              </button>
              <button class="btn-primary" @click="handleSaveDraft">
                Save
              </button>
            </div>
          </div>
        </div>
      </Teleport>

      <p v-if="postError" class="post-error">
        {{ postError }}
      </p>
    </div>

    <!-- Bottom bar -->
    <div class="bottom-bar">
      <span class="instance-label">Post to {{ instanceUrl }}</span>
      <div class="bottom-actions">
        <button v-if="draftsEnabled" class="settings-btn" @click="emit('navigate', 'draft')">
          Drafts
        </button>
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
  color: var(--color-placeholder);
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
  color: var(--color-text-subtle);
}
.settings-btn {
  background: none;
  border: none;
  color: var(--color-text-subtle);
  font-size: 11px;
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
  background: var(--color-select-bg);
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
.char-count.warn {
  color: #f59e0b;
}
.char-count.over {
  color: var(--color-danger);
}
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
  font-size: 13px;
  cursor: pointer;
  transition: color 0.15s;
}
.btn-clear:hover {
  color: var(--color-danger);
}
.btn-post {
  padding: 6px 10px;
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  font-size: 13px;
  font-weight: 400;
  cursor: pointer;
  transition: color 0.15s;
}
.btn-post:not(:disabled):hover {
  color: var(--color-text);
}
.btn-post:disabled {
  opacity: 0.25;
  cursor: not-allowed;
}
.post-btn-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}
.btn-post-dropdown {
  padding: 6px 6px;
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  font-size: 10px;
  cursor: pointer;
  transition: color 0.15s;
}
.btn-post-dropdown:disabled {
  opacity: 0.25;
  cursor: not-allowed;
}
.btn-post-dropdown:not(:disabled):hover {
  color: var(--color-text);
}
.post-menu {
  position: absolute;
  right: 0;
  bottom: 100%;
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
  min-width: 140px;
  margin-bottom: 4px;
}
.post-menu-item {
  display: block;
  width: 100%;
  padding: 8px 12px;
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  transition: color 0.15s;
}
.post-menu-item:hover:not(:disabled) {
  color: var(--color-text);
}
.post-menu-item:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.bottom-actions {
  display: flex;
  gap: 4px;
}
/* Modal styles */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}
.modal {
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  padding: 20px;
  max-width: 280px;
  width: 90%;
}
.modal h3 {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 8px;
}
.modal p {
  font-size: 13px;
  color: var(--color-text-muted);
  margin-bottom: 16px;
}
.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
.btn-secondary {
  padding: 8px 14px;
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text-muted);
  font-size: 13px;
  cursor: pointer;
}
.btn-primary {
  padding: 8px 14px;
  background: var(--color-accent);
  border: none;
  border-radius: var(--radius);
  color: #fff;
  font-size: 13px;
  cursor: pointer;
}
</style>
