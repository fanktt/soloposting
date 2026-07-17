export type Visibility = 'public' | 'unlisted' | 'private' | 'direct'
export type QuotePolicy = 'anyone' | 'followers' | 'nobody'
export type OpenVisibility = Exclude<Visibility, 'private'>

export interface VisibilityLockState {
  visibility: Visibility
  quotePolicy: QuotePolicy
  previousVisibility: OpenVisibility
  previousQuotePolicy: QuotePolicy
}

const OPEN_VISIBILITIES = new Set<OpenVisibility>(['public', 'unlisted', 'direct'])
const QUOTE_POLICIES = new Set<QuotePolicy>(['anyone', 'followers', 'nobody'])

export function isOpenVisibility(value: string): value is OpenVisibility {
  return OPEN_VISIBILITIES.has(value as OpenVisibility)
}

export function isQuotePolicy(value: string): value is QuotePolicy {
  return QUOTE_POLICIES.has(value as QuotePolicy)
}

function isVisibility(value: string): value is Visibility {
  return value === 'private' || isOpenVisibility(value)
}

export interface StoredPostOptions {
  langCode?: string
  visibility?: string
  quotePolicy?: string
  previousVisibility?: string
  previousQuotePolicy?: string
}

export interface NormalizedPostOptions {
  langCode: string
  visibility: Visibility
  quotePolicy: QuotePolicy
  previousVisibility: OpenVisibility
  previousQuotePolicy: QuotePolicy
}

/** Coerce persisted post options into a safe, complete lock state. */
export function normalizePostOptions(
  raw: StoredPostOptions,
  defaultLangCode: string,
): NormalizedPostOptions {
  const visibility = raw.visibility && isVisibility(raw.visibility)
    ? raw.visibility
    : 'public'
  const storedQuotePolicy = raw.quotePolicy && isQuotePolicy(raw.quotePolicy)
    ? raw.quotePolicy
    : 'anyone'
  const quotePolicy = visibility === 'private' ? 'nobody' : storedQuotePolicy
  const previousVisibility = raw.previousVisibility && isOpenVisibility(raw.previousVisibility)
    ? raw.previousVisibility
    : (isOpenVisibility(visibility) ? visibility : 'public')
  const previousQuotePolicy = raw.previousQuotePolicy && isQuotePolicy(raw.previousQuotePolicy)
    ? raw.previousQuotePolicy
    : (visibility === 'private' ? 'anyone' : storedQuotePolicy)

  return {
    langCode: raw.langCode || defaultLangCode,
    visibility,
    quotePolicy,
    previousVisibility,
    previousQuotePolicy,
  }
}

/** Apply a visibility change, saving/restoring quote when entering/leaving followers-only. */
export function applyVisibilityChange(
  state: VisibilityLockState,
  next: Visibility,
): VisibilityLockState {
  if (next === 'private') {
    if (state.visibility === 'private') {
      return { ...state, quotePolicy: 'nobody' }
    }
    return {
      visibility: 'private',
      quotePolicy: 'nobody',
      previousVisibility: state.visibility,
      previousQuotePolicy: state.quotePolicy,
    }
  }

  if (state.visibility === 'private') {
    return {
      visibility: next,
      quotePolicy: state.previousQuotePolicy,
      previousVisibility: next,
      previousQuotePolicy: state.previousQuotePolicy,
    }
  }

  return {
    ...state,
    visibility: next,
    previousVisibility: next,
  }
}

export function toggleFollowersVisibility(state: VisibilityLockState): VisibilityLockState {
  return applyVisibilityChange(
    state,
    state.visibility === 'private' ? state.previousVisibility : 'private',
  )
}

interface ShortcutKeyboardEvent {
  altKey: boolean
  code: string
  ctrlKey: boolean
  isComposing: boolean
  metaKey: boolean
  repeat: boolean
  shiftKey: boolean
}

export function isVisibilityToggleShortcut(event: ShortcutKeyboardEvent): boolean {
  return (event.ctrlKey || event.metaKey)
    && event.shiftKey
    && !event.altKey
    && event.code === 'KeyL'
    && !event.isComposing
    && !event.repeat
}
