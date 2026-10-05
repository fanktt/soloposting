import { storage } from 'wxt/utils/storage'

interface PendingInsert {
  id?: string
  title: string
  url: string
  quote?: string
}

// Typed as unknown: the stored value may predate the current shape.
const pendingInsertItem = storage.defineItem<unknown>('local:pendingInsert')

function isPendingInsert(value: unknown): value is PendingInsert {
  if (value == null || typeof value !== 'object')
    return false
  const record = value as Record<string, unknown>
  if (typeof record.title !== 'string' || typeof record.url !== 'string')
    return false
  if (record.id !== undefined && typeof record.id !== 'string')
    return false
  return record.quote === undefined || typeof record.quote === 'string'
}

function buildShareSnippet(title: string, url: string, quote?: string): string {
  const block = title ? `${title}\n${url}` : url
  const trimmed = quote?.trim() ?? ''
  if (!trimmed)
    return block
  const quotedBlock = trimmed
    .split('\n')
    .map(line => (line.trim() ? `> ${line}` : ''))
    .join('\n')
  return `${block}\n\n${quotedBlock}`
}

export async function queuePendingInsert(page: Omit<PendingInsert, 'id'>): Promise<void> {
  await pendingInsertItem.setValue({ id: crypto.randomUUID(), ...page })
}

// Delivers each queued insert once as a share snippet, then clears it.
// Returns a function that stops watching.
export function watchPendingInserts(onSnippet: (snippet: string) => void): () => void {
  let queue = Promise.resolve()
  const consumedIds = new Set<string>()

  function consume(value: unknown) {
    queue = queue.then(async () => {
      if (value == null)
        return
      if (isPendingInsert(value) && (!value.id || !consumedIds.has(value.id))) {
        if (value.id)
          consumedIds.add(value.id)
        onSnippet(buildShareSnippet(value.title, value.url, value.quote))
      }
      await pendingInsertItem.removeValue()
    }).catch(() => {})
  }

  // Watch before the initial read so an insert written in between isn't missed.
  const unwatch = pendingInsertItem.watch(consume)
  void pendingInsertItem.getValue().then(consume)
  return unwatch
}
