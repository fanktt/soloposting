import { describe, expect, it } from 'vitest'
import { buildShareSnippet, isPendingInsert } from '../pendingInsertService'

describe('isPendingInsert', () => {
  it('accepts objects with string title and url', () => {
    expect(isPendingInsert({ title: 'Hello', url: 'https://example.com' })).toBe(true)
    expect(isPendingInsert({ title: '', url: '' })).toBe(true)
  })

  it('rejects missing fields, wrong types, and non-objects', () => {
    expect(isPendingInsert(undefined)).toBe(false)
    expect(isPendingInsert(null)).toBe(false)
    expect(isPendingInsert('nope')).toBe(false)
    expect(isPendingInsert({ title: 'Hello' })).toBe(false)
    expect(isPendingInsert({ url: 'https://example.com' })).toBe(false)
    expect(isPendingInsert({ title: 1, url: 'https://example.com' })).toBe(false)
    expect(isPendingInsert({ title: 'Hello', url: null })).toBe(false)
  })

  it('accepts an optional string quote', () => {
    expect(isPendingInsert({ title: 'T', url: 'https://example.com', quote: 'hello' })).toBe(true)
    expect(isPendingInsert({ title: 'T', url: 'https://example.com', quote: '' })).toBe(true)
  })

  it('accepts an optional string id', () => {
    expect(isPendingInsert({ id: 'insert-1', title: 'T', url: 'https://example.com' })).toBe(true)
  })

  it('rejects a non-string quote', () => {
    expect(isPendingInsert({ title: 'T', url: 'https://example.com', quote: 42 })).toBe(false)
    expect(isPendingInsert({ title: 'T', url: 'https://example.com', quote: null })).toBe(false)
  })

  it('rejects a non-string id', () => {
    expect(isPendingInsert({ id: 1, title: 'T', url: 'https://example.com' })).toBe(false)
  })
})

describe('buildShareSnippet', () => {
  it('returns title and url without a quote', () => {
    expect(buildShareSnippet('Page Title', 'https://example.com'))
      .toBe('Page Title\nhttps://example.com')
  })

  it('returns bare url when title is empty', () => {
    expect(buildShareSnippet('', 'https://example.com', 'hello'))
      .toBe('https://example.com\n\n> hello')
  })

  it('appends a single-line quote after a blank line', () => {
    expect(buildShareSnippet('Page Title', 'https://example.com', 'hello world'))
      .toBe('Page Title\nhttps://example.com\n\n> hello world')
  })

  it('prefixes every line of a multi-line quote', () => {
    expect(buildShareSnippet('Page Title', 'https://example.com', 'line one\nline two'))
      .toBe('Page Title\nhttps://example.com\n\n> line one\n> line two')
  })

  it('keeps blank lines inside the quote as truly blank (no `>`)', () => {
    expect(buildShareSnippet('Page Title', 'https://example.com', 'para one\n\npara two\n   \npara three'))
      .toBe('Page Title\nhttps://example.com\n\n> para one\n\n> para two\n\n> para three')
  })

  it('trims leading and trailing whitespace from the quote', () => {
    expect(buildShareSnippet('Page Title', 'https://example.com', '\n  hello world  \n\n'))
      .toBe('Page Title\nhttps://example.com\n\n> hello world')
  })

  it('falls back to title and url for a whitespace-only quote', () => {
    expect(buildShareSnippet('Page Title', 'https://example.com', '   \n  '))
      .toBe('Page Title\nhttps://example.com')
  })
})
