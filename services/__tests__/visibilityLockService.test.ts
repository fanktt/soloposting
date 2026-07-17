import type { VisibilityLockState } from '../visibilityLockService'
import { describe, expect, it } from 'vitest'
import {
  applyVisibilityChange,
  isOpenVisibility,
  isQuotePolicy,
  isVisibilityToggleShortcut,
  normalizePostOptions,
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

  it('restores quote when unlocking to public or direct', () => {
    const locked = state({
      visibility: 'private',
      quotePolicy: 'nobody',
      previousVisibility: 'direct',
      previousQuotePolicy: 'anyone',
    })
    expect(applyVisibilityChange(locked, 'public').quotePolicy).toBe('anyone')
    expect(applyVisibilityChange(locked, 'direct')).toMatchObject({
      visibility: 'direct',
      quotePolicy: 'anyone',
      previousVisibility: 'direct',
    })
  })

  it('keeps previous* and forces nobody when already followers-only', () => {
    expect(applyVisibilityChange(state({
      visibility: 'private',
      quotePolicy: 'anyone',
      previousVisibility: 'unlisted',
      previousQuotePolicy: 'followers',
    }), 'private')).toEqual({
      visibility: 'private',
      quotePolicy: 'nobody',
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

  it('does not change quotePolicy when switching among open visibilities', () => {
    expect(applyVisibilityChange(state({
      visibility: 'public',
      quotePolicy: 'followers',
      previousQuotePolicy: 'anyone',
    }), 'unlisted').quotePolicy).toBe('followers')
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

describe('isOpenVisibility / isQuotePolicy', () => {
  it('accepts known open visibilities and quote policies', () => {
    expect(isOpenVisibility('public')).toBe(true)
    expect(isOpenVisibility('unlisted')).toBe(true)
    expect(isOpenVisibility('direct')).toBe(true)
    expect(isQuotePolicy('anyone')).toBe(true)
    expect(isQuotePolicy('followers')).toBe(true)
    expect(isQuotePolicy('nobody')).toBe(true)
  })

  it('rejects private visibility and unknown values', () => {
    expect(isOpenVisibility('private')).toBe(false)
    expect(isOpenVisibility('nope')).toBe(false)
    expect(isQuotePolicy('public')).toBe(false)
    expect(isQuotePolicy('')).toBe(false)
  })
})

describe('normalizePostOptions', () => {
  it('passes through a complete valid payload', () => {
    expect(normalizePostOptions({
      langCode: 'zh-TW',
      visibility: 'private',
      quotePolicy: 'nobody',
      previousVisibility: 'unlisted',
      previousQuotePolicy: 'followers',
    }, 'en')).toEqual({
      langCode: 'zh-TW',
      visibility: 'private',
      quotePolicy: 'nobody',
      previousVisibility: 'unlisted',
      previousQuotePolicy: 'followers',
    })
  })

  it('falls back invalid visibility and quotePolicy', () => {
    expect(normalizePostOptions({
      langCode: 'en',
      visibility: 'nope',
      quotePolicy: 'wat',
    }, 'en')).toEqual({
      langCode: 'en',
      visibility: 'public',
      quotePolicy: 'anyone',
      previousVisibility: 'public',
      previousQuotePolicy: 'anyone',
    })
  })

  it('defaults previousVisibility when locked without a stored prior', () => {
    expect(normalizePostOptions({
      langCode: 'en',
      visibility: 'private',
      quotePolicy: 'nobody',
    }, 'en')).toMatchObject({
      visibility: 'private',
      previousVisibility: 'public',
      previousQuotePolicy: 'anyone',
    })
  })

  it('forces nobody when a locked payload stores an incompatible quote policy', () => {
    expect(normalizePostOptions({
      langCode: 'en',
      visibility: 'private',
      quotePolicy: 'anyone',
      previousVisibility: 'unlisted',
      previousQuotePolicy: 'followers',
    }, 'en')).toEqual({
      langCode: 'en',
      visibility: 'private',
      quotePolicy: 'nobody',
      previousVisibility: 'unlisted',
      previousQuotePolicy: 'followers',
    })
  })

  it('uses current open visibility as previous when not locked', () => {
    expect(normalizePostOptions({
      langCode: 'ja',
      visibility: 'direct',
      quotePolicy: 'followers',
    }, 'en')).toEqual({
      langCode: 'ja',
      visibility: 'direct',
      quotePolicy: 'followers',
      previousVisibility: 'direct',
      previousQuotePolicy: 'followers',
    })
  })

  it('uses defaultLangCode when langCode is missing', () => {
    expect(normalizePostOptions({
      visibility: 'public',
      quotePolicy: 'anyone',
    }, 'fr').langCode).toBe('fr')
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
