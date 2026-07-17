import { describe, expect, it } from 'vitest'
import { isPendingInsert } from '../pendingInsertService'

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
})
