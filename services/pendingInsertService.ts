export interface PendingInsert {
  title: string
  url: string
}

export function isPendingInsert(value: unknown): value is PendingInsert {
  if (value == null || typeof value !== 'object')
    return false
  const record = value as Record<string, unknown>
  return typeof record.title === 'string' && typeof record.url === 'string'
}
