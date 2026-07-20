export interface PendingInsert {
  id?: string
  title: string
  url: string
  quote?: string
}

export function isPendingInsert(value: unknown): value is PendingInsert {
  if (value == null || typeof value !== 'object')
    return false
  const record = value as Record<string, unknown>
  if (typeof record.title !== 'string' || typeof record.url !== 'string')
    return false
  if (record.id !== undefined && typeof record.id !== 'string')
    return false
  return record.quote === undefined || typeof record.quote === 'string'
}

export function buildShareSnippet(title: string, url: string, quote?: string): string {
  const block = title ? `${title}\n${url}` : url
  const trimmed = quote?.trim() ?? ''
  if (!trimmed)
    return block
  const quotedBlock = trimmed
    .split('\n')
    .map(line => (line.trim() ? `> ${line}` : '>'))
    .join('\n')
  return `${block}\n\n${quotedBlock}`
}
