const DRAFTS_ENABLED_KEY = 'draftsEnabled'
const FOCUS_MODE_ENABLED_KEY = 'focusModeEnabled'

export async function getDraftsEnabled(): Promise<boolean> {
  const result = await browser.storage.local.get(DRAFTS_ENABLED_KEY) as { draftsEnabled?: boolean }
  return result.draftsEnabled ?? true
}

export async function setDraftsEnabled(enabled: boolean): Promise<void> {
  await browser.storage.local.set({ [DRAFTS_ENABLED_KEY]: enabled })
}

export async function getFocusModeEnabled(): Promise<boolean> {
  const result = await browser.storage.local.get(FOCUS_MODE_ENABLED_KEY) as { focusModeEnabled?: boolean }
  return result.focusModeEnabled ?? false
}

export async function setFocusModeEnabled(enabled: boolean): Promise<void> {
  await browser.storage.local.set({ [FOCUS_MODE_ENABLED_KEY]: enabled })
}

export const MAX_DRAFTS = 5

export interface Draft {
  id: string
  text: string
  savedAt: number
}

const DRAFTS_KEY = 'drafts'

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export async function getDrafts(): Promise<Draft[]> {
  const result = await browser.storage.local.get(DRAFTS_KEY) as { drafts?: Draft[] }
  return result.drafts ?? []
}

export async function saveDraft(text: string): Promise<Draft[]> {
  if (!text.trim())
    return getDrafts()

  const drafts = await getDrafts()

  if (drafts.length >= MAX_DRAFTS)
    return drafts

  const newDraft: Draft = {
    id: generateId(),
    text,
    savedAt: Date.now(),
  }

  const updated = [newDraft, ...drafts].slice(0, MAX_DRAFTS)
  await browser.storage.local.set({ [DRAFTS_KEY]: updated })
  return updated
}

export async function deleteDraft(id: string): Promise<Draft[]> {
  const drafts = await getDrafts()
  const updated = drafts.filter(d => d.id !== id)
  await browser.storage.local.set({ [DRAFTS_KEY]: updated })
  return updated
}

export async function loadDraft(id: string): Promise<string | null> {
  const drafts = await getDrafts()
  const draft = drafts.find(d => d.id === id)
  return draft?.text ?? null
}

export async function canSaveDraft(): Promise<boolean> {
  const drafts = await getDrafts()
  return drafts.length < MAX_DRAFTS
}
