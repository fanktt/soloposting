<script lang="ts" setup>
import type { Draft } from '@/services/draftService'
import { onMounted, ref } from 'vue'
import { deleteDraft, getDrafts, loadDraft, MAX_DRAFTS } from '@/services/draftService'

const emit = defineEmits<{
  navigate: [view: string]
}>()

const drafts = ref<Draft[]>([])
const showConfirmLoad = ref<Draft | null>(null)
const showConfirmDelete = ref<Draft | null>(null)

onMounted(async () => {
  drafts.value = await getDrafts()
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

async function handleDelete(draft: Draft) {
  drafts.value = await deleteDraft(draft.id)
  showConfirmDelete.value = null
}

async function handleLoad(draft: Draft) {
  const text = await loadDraft(draft.id)
  if (text) {
    await browser.storage.local.set({ loadDraftText: text })
    emit('navigate', 'post')
  }
  showConfirmLoad.value = null
}

async function confirmLoad(draft: Draft) {
  const result = await browser.storage.local.get('draft') as { draft?: string }
  if (result.draft?.trim()) {
    showConfirmLoad.value = draft
    return
  }
  await handleLoad(draft)
}

function confirmDelete(draft: Draft) {
  showConfirmDelete.value = draft
}
</script>

<template>
  <div class="draft-view">
    <button class="back" @click="emit('navigate', 'post')">
      ← Back
    </button>

    <h2>Drafts ({{ drafts.length }}/{{ MAX_DRAFTS }})</h2>

    <div v-if="drafts.length === 0" class="empty">
      No drafts yet. Save one from the compose screen.
    </div>

    <div v-else class="draft-list">
      <div v-for="draft in drafts" :key="draft.id" class="draft-card">
        <div class="draft-preview">
          {{ preview(draft.text) }}
        </div>
        <div class="draft-meta">
          Saved: {{ formatTime(draft.savedAt) }}
        </div>
        <div class="draft-actions">
          <button class="btn-load" @click="confirmLoad(draft)">
            Load
          </button>
          <button class="btn-delete" @click="confirmDelete(draft)">
            🗑
          </button>
        </div>
      </div>
    </div>

    <!-- Load confirmation modal -->
    <Teleport to="body">
      <div v-if="showConfirmLoad" class="modal-overlay" @click.self="showConfirmLoad = null">
        <div class="modal">
          <h3>Replace current content?</h3>
          <p>This will overwrite your current draft.</p>
          <div class="modal-actions">
            <button class="btn-secondary" @click="showConfirmLoad = null">
              Cancel
            </button>
            <button class="btn-primary" @click="handleLoad(showConfirmLoad!)">
              Replace
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Delete confirmation modal -->
    <Teleport to="body">
      <div v-if="showConfirmDelete" class="modal-overlay" @click.self="showConfirmDelete = null">
        <div class="modal">
          <h3>Delete this draft?</h3>
          <p>This cannot be undone.</p>
          <div class="modal-actions">
            <button class="btn-secondary" @click="showConfirmDelete = null">
              Cancel
            </button>
            <button class="btn-danger" @click="handleDelete(showConfirmDelete!)">
              Delete
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.draft-view {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding: 24px;
  gap: 16px;
}

.back {
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: 12px;
  cursor: pointer;
  text-align: left;
  padding: 0;
}

h2 {
  font-size: 18px;
  font-weight: 700;
}

.empty {
  color: var(--color-text-muted);
  font-size: 13px;
  text-align: center;
  margin-top: 24px;
}

.draft-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.draft-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  padding: 12px;
}

.draft-preview {
  font-size: 13px;
  color: var(--color-text);
  margin-bottom: 8px;
  line-height: 1.4;
}

.draft-meta {
  font-size: 11px;
  color: var(--color-text-muted);
  margin-bottom: 10px;
}

.draft-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.btn-load {
  padding: 4px 10px;
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text-muted);
  font-size: 12px;
  cursor: pointer;
  transition:
    border-color 0.15s,
    color 0.15s;
}

.btn-load:hover {
  border-color: var(--color-border-hover);
  color: var(--color-text);
}

.btn-delete {
  padding: 4px 8px;
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  font-size: 12px;
  cursor: pointer;
  transition: color 0.15s;
}

.btn-delete:hover {
  color: var(--color-danger);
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

.btn-danger {
  padding: 8px 14px;
  background: var(--color-danger);
  border: none;
  border-radius: var(--radius);
  color: #fff;
  font-size: 13px;
  cursor: pointer;
}
</style>
