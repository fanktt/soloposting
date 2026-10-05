import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'
import { queuePendingInsert, watchPendingInserts } from '../pendingInsertService'

async function waitUntilCleared() {
  await vi.waitFor(async () => {
    expect(await fakeBrowser.storage.local.get('pendingInsert')).toEqual({})
  })
}

// Watches until the stored insert is consumed and returns the delivered snippets.
async function deliver(stored: unknown): Promise<string[]> {
  await fakeBrowser.storage.local.set({ pendingInsert: stored })
  const snippets: string[] = []
  const stop = watchPendingInserts(snippet => snippets.push(snippet))
  await waitUntilCleared()
  stop()
  return snippets
}

async function snippetFor(title: string, url: string, quote?: string): Promise<string | undefined> {
  const [snippet] = await deliver({ title, url, quote })
  return snippet
}

beforeEach(() => {
  fakeBrowser.reset()
})

describe('queuePendingInsert / watchPendingInserts', () => {
  it('delivers an insert queued before watching, then clears it', async () => {
    await queuePendingInsert({ title: 'Page Title', url: 'https://example.com' })
    const snippets: string[] = []
    const stop = watchPendingInserts(snippet => snippets.push(snippet))

    await waitUntilCleared()
    expect(snippets).toEqual(['Page Title\nhttps://example.com'])
    stop()
  })

  it('delivers an insert queued while watching', async () => {
    const snippets: string[] = []
    const stop = watchPendingInserts(snippet => snippets.push(snippet))

    await queuePendingInsert({ title: 'Page Title', url: 'https://example.com', quote: 'hello' })
    await vi.waitFor(() => expect(snippets).toEqual(['Page Title\nhttps://example.com\n\n> hello']))
    await waitUntilCleared()
    stop()
  })

  it('delivers an insert with a given id only once', async () => {
    const insert = { id: 'insert-1', title: 'T', url: 'https://example.com' }
    const snippets: string[] = []
    const stop = watchPendingInserts(snippet => snippets.push(snippet))

    await fakeBrowser.storage.local.set({ pendingInsert: insert })
    await waitUntilCleared()
    await fakeBrowser.storage.local.set({ pendingInsert: insert })
    await waitUntilCleared()

    expect(snippets).toEqual(['T\nhttps://example.com'])
    stop()
  })

  it('stops delivering after unwatching', async () => {
    const snippets: string[] = []
    const stop = watchPendingInserts(snippet => snippets.push(snippet))
    stop()

    await queuePendingInsert({ title: 'T', url: 'https://example.com' })
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(snippets).toEqual([])
    expect(await fakeBrowser.storage.local.get('pendingInsert')).not.toEqual({})
  })
})

describe('stored insert validation', () => {
  it('accepts string title and url, with optional string quote and id', async () => {
    expect(await deliver({ title: 'Hello', url: 'https://example.com' })).toHaveLength(1)
    expect(await deliver({ title: '', url: '' })).toHaveLength(1)
    expect(await deliver({ title: 'T', url: 'https://example.com', quote: '' })).toHaveLength(1)
    expect(await deliver({ id: 'insert-2', title: 'T', url: 'https://example.com' })).toHaveLength(1)
  })

  it('ignores and clears missing fields, wrong types, and non-objects', async () => {
    const invalid = [
      'nope',
      { title: 'Hello' },
      { url: 'https://example.com' },
      { title: 1, url: 'https://example.com' },
      { title: 'Hello', url: null },
      { title: 'T', url: 'https://example.com', quote: 42 },
      { title: 'T', url: 'https://example.com', quote: null },
      { id: 1, title: 'T', url: 'https://example.com' },
    ]

    for (const stored of invalid)
      expect(await deliver(stored)).toEqual([])
  })
})

describe('share snippet', () => {
  it('returns title and url without a quote', async () => {
    expect(await snippetFor('Page Title', 'https://example.com'))
      .toBe('Page Title\nhttps://example.com')
  })

  it('returns bare url when title is empty', async () => {
    expect(await snippetFor('', 'https://example.com', 'hello'))
      .toBe('https://example.com\n\n> hello')
  })

  it('appends a single-line quote after a blank line', async () => {
    expect(await snippetFor('Page Title', 'https://example.com', 'hello world'))
      .toBe('Page Title\nhttps://example.com\n\n> hello world')
  })

  it('prefixes every line of a multi-line quote', async () => {
    expect(await snippetFor('Page Title', 'https://example.com', 'line one\nline two'))
      .toBe('Page Title\nhttps://example.com\n\n> line one\n> line two')
  })

  it('keeps blank lines inside the quote as truly blank (no `>`)', async () => {
    expect(await snippetFor('Page Title', 'https://example.com', 'para one\n\npara two\n   \npara three'))
      .toBe('Page Title\nhttps://example.com\n\n> para one\n\n> para two\n\n> para three')
  })

  it('trims leading and trailing whitespace from the quote', async () => {
    expect(await snippetFor('Page Title', 'https://example.com', '\n  hello world  \n\n'))
      .toBe('Page Title\nhttps://example.com\n\n> hello world')
  })

  it('falls back to title and url for a whitespace-only quote', async () => {
    expect(await snippetFor('Page Title', 'https://example.com', '   \n  '))
      .toBe('Page Title\nhttps://example.com')
  })
})
