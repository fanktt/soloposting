import type { VisibilityLockState } from '../visibilityLockService'
import { describe, expect, it } from 'vitest'
import {
  applyVisibilityChange,
  isVisibilityToggleShortcut,
  toggleFollowersVisibility,

} from '../visibilityLockService'

function state(partial: Partial<VisibilityLockState> = {}): VisibilityLockState {
  return {
    visibility: 'public',
    quotePolicy: 'anyone',
    previousVisibility: 'public',
    previousQuotePolicy: 'anyone',
    ...partial,
  }
}

describe('applyVisibilityChange', () => {
  it('saves prior visibility and quote when entering followers-only', () => {
    expect(applyVisibilityChange(state({
      visibility: 'unlisted',
      quotePolicy: 'followers',
    }), 'private')).toEqual({
      visibility: 'private',
      quotePolicy: 'nobody',
      previousVisibility: 'unlisted',
      previousQuotePolicy: 'followers',
    })
  })

  it('restores saved quote when leaving followers-only', () => {
    expect(applyVisibilityChange(state({
      visibility: 'private',
      quotePolicy: 'nobody',
      previousVisibility: 'unlisted',
      previousQuotePolicy: 'followers',
    }), 'unlisted')).toEqual({
      visibility: 'unlisted',
      quotePolicy: 'followers',
      previousVisibility: 'unlisted',
      previousQuotePolicy: 'followers',
    })
  })

  it('updates previousVisibility when switching among open visibilities', () => {
    expect(applyVisibilityChange(state({ visibility: 'public' }), 'direct')).toEqual({
      visibility: 'direct',
      quotePolicy: 'anyone',
      previousVisibility: 'direct',
      previousQuotePolicy: 'anyone',
    })
  })
})

describe('toggleFollowersVisibility', () => {
  it('locks to followers-only and unlocks to the prior visibility', () => {
    const locked = toggleFollowersVisibility(state({
      visibility: 'direct',
      quotePolicy: 'followers',
    }))
    expect(locked).toEqual({
      visibility: 'private',
      quotePolicy: 'nobody',
      previousVisibility: 'direct',
      previousQuotePolicy: 'followers',
    })
    expect(toggleFollowersVisibility(locked)).toEqual({
      visibility: 'direct',
      quotePolicy: 'followers',
      previousVisibility: 'direct',
      previousQuotePolicy: 'followers',
    })
  })
})

describe('isVisibilityToggleShortcut', () => {
  const baseEvent = {
    altKey: false,
    code: 'KeyL',
    ctrlKey: false,
    isComposing: false,
    metaKey: false,
    repeat: false,
    shiftKey: true,
  }

  it('accepts Ctrl+Shift+L and Command+Shift+L', () => {
    expect(isVisibilityToggleShortcut({ ...baseEvent, ctrlKey: true })).toBe(true)
    expect(isVisibilityToggleShortcut({ ...baseEvent, metaKey: true })).toBe(true)
  })

  it('ignores incomplete or conflicting shortcuts', () => {
    expect(isVisibilityToggleShortcut(baseEvent)).toBe(false)
    expect(isVisibilityToggleShortcut({ ...baseEvent, ctrlKey: true, shiftKey: false })).toBe(false)
    expect(isVisibilityToggleShortcut({ ...baseEvent, ctrlKey: true, altKey: true })).toBe(false)
    expect(isVisibilityToggleShortcut({ ...baseEvent, ctrlKey: true, code: 'KeyK' })).toBe(false)
  })

  it('ignores IME composition and key repeat', () => {
    expect(isVisibilityToggleShortcut({ ...baseEvent, ctrlKey: true, isComposing: true })).toBe(false)
    expect(isVisibilityToggleShortcut({ ...baseEvent, ctrlKey: true, repeat: true })).toBe(false)
  })
})
