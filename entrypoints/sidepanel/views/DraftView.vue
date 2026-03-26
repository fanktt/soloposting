<script lang="ts" setup>
import type { Draft } from '@/services/draftService'
import type { ViewName } from '@/types/navigation'
import { onMounted, onUnmounted, ref } from 'vue'
import { deleteDraft, getDrafts, loadDraft, MAX_DRAFTS } from '@/services/draftService'

const emit = defineEmits<{
  navigate: [view: ViewName]
}>()

const drafts = ref<Draft[]>([])
const confirmingDelete = ref<string | null>(null)
const confirmingLoad = ref<string | null>(null)
let confirmTimer: ReturnType<typeof setTimeout> | null = null

function clearConfirms() {
  confirmingDelete.value = null
  confirmingLoad.value = null
  if (confirmTimer)
    clearTimeout(confirmTimer)
}

function startConfirmTimer() {
  if (confirmTimer)
    clearTimeout(confirmTimer)
  confirmTimer = setTimeout(clearConfirms, 3000)
}

onMounted(async () => {
  drafts.value = await getDrafts()
})

onUnmounted(() => {
  if (confirmTimer)
    clearTimeout(confirmTimer)
})

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function preview(text: string): string {
  const first = text.split('\n')[0] ?? ''
  return first.length > 50 ? `${first.slice(0, 50)}…` : first
}

async function onDelete(id: string) {
  if (confirmingDelete.value === id) {
    drafts.value = await deleteDraft(id)
    clearConfirms()
    return
  }
  clearConfirms()
  confirmingDelete.value = id
  startConfirmTimer()
}

async function onLoad(draft: Draft) {
  if (confirmingLoad.value === draft.id) {
    const text = await loadDraft(draft.id)
    if (text) {
      await browser.storage.local.set({ loadDraftText: text })
      emit('navigate', 'post')
    }
    clearConfirms()
    return
  }
  const result = await browser.storage.local.get('draft') as { draft?: string }
  if (result.draft?.trim()) {
    clearConfirms()
    confirmingLoad.value = draft.id
    startConfirmTimer()
    return
  }
  const text = await loadDraft(draft.id)
  if (text) {
    await browser.storage.local.set({ loadDraftText: text })
    emit('navigate', 'post')
  }
}
</script>

<template>
  <div class="draft-view">
    <span class="draft-title">Drafts ({{ drafts.length }}/{{ MAX_DRAFTS }})</span>

    <div class="draft-list" role="list">
      <p v-if="drafts.length === 0" class="empty-state">
        No drafts saved yet.
      </p>
      <div v-for="draft in drafts" :key="draft.id" role="listitem">
        <div class="draft-card">
          <div class="draft-meta">
            {{ formatTime(draft.savedAt) }}
          </div>
          <div class="draft-preview">
            {{ preview(draft.text) }}
          </div>
        </div>
        <div class="draft-actions">
          <button
            class="btn-delete"
            :class="{ confirming: confirmingDelete === draft.id }"
            aria-live="polite"
            @click="onDelete(draft.id)"
          >
            {{ confirmingDelete === draft.id ? 'Sure?' : 'Delete' }}
          </button>
          <button
            class="btn-load"
            :class="{ confirming: confirmingLoad === draft.id }"
            aria-live="polite"
            @click="onLoad(draft)"
          >
            {{ confirmingLoad === draft.id ? 'Replace?' : 'Edit' }}
          </button>
        </div>
      </div>
    </div>

    <div class="bottom-bar">
      <div class="bottom-actions">
        <button class="settings-btn" @click="emit('navigate', 'post')">
          Solo
        </button>
        <button class="settings-btn" @click="emit('navigate', 'settings')">
          Settings
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.draft-view {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding: 24px;
  padding-bottom: 48px;
  gap: 16px;
}

.draft-title {
  font-size: 20px;
  font-weight: 700;
}

.empty-state {
  color: var(--color-text-muted);
  font-size: 16px;
  text-align: center;
  margin-top: 24px;
}

.draft-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.bottom-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 10px 16px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

.bottom-actions {
  display: flex;
  gap: 4px;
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

.draft-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  padding: 12px;
}

.draft-preview {
  font-size: 17px;
  color: var(--color-text);
  margin-bottom: 8px;
  line-height: 1.4;
}

.draft-meta {
  font-size: 15px;
  color: var(--color-text-muted);
  margin-bottom: 10px;
}

.draft-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 6px;
}

.btn-load {
  padding: 3px 5px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius);
  color: var(--color-text-muted);
  font-size: 17px;
  cursor: pointer;
  transition: color 0.15s;
}

.btn-load:hover {
  color: var(--color-accent);
}

.btn-delete {
  padding: 3px 5px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius);
  color: var(--color-text-muted);
  font-size: 17px;
  cursor: pointer;
  transition: color 0.15s;
}

.btn-delete:hover {
  color: var(--color-danger);
}

.btn-delete.confirming {
  color: var(--color-danger);
}

.btn-load.confirming {
  color: var(--color-text);
}
</style>
