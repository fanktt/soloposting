import { storage } from 'wxt/utils/storage'
import { throwApiError } from './apiErrorService'

// ── Pure utility functions ──────────────────────────────────────────────────

export function matchLanguage(
  browserLang: string,
  supported: readonly { code: string }[],
): string {
  const lang = browserLang.toLowerCase()
  // Exact match (case-insensitive)
  const exact = supported.find(l => l.code.toLowerCase() === lang)
  if (exact)
    return exact.code
  // Prefix match: 'en-US' → 'en'
  const prefix = lang.split('-')[0]
  const prefixMatch = supported.find(l => l.code.toLowerCase() === prefix)
  if (prefixMatch)
    return prefixMatch.code
  return 'en'
}

// ── Types ───────────────────────────────────────────────────────────────────

export interface PostParams {
  text: string
  language: string
  visibility: 'public' | 'unlisted' | 'private' | 'direct'
  quotePolicy: 'anyone' | 'followers' | 'nobody'
  accessToken: string
  instanceUrl: string
  mediaIds?: string[]
}

// ── Constants ────────────────────────────────────────────────────────────────

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'es', label: 'Spanish' },
  { code: 'ja', label: 'Japanese' },
  { code: 'zh-CN', label: 'Chinese (Simplified)' },
  { code: 'zh-TW', label: 'Chinese (Traditional)' },
  { code: 'zh-HK', label: 'Chinese (Hong Kong)' },
  { code: 'zh-SG', label: 'Chinese (Singapore)' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'ar', label: 'Arabic' },
  { code: 'ko', label: 'Korean' },
  { code: 'it', label: 'Italian' },
  { code: 'ru', label: 'Russian' },
] as const

export const VISIBILITY_OPTIONS = [
  { value: 'public' as const, label: 'Public' },
  { value: 'unlisted' as const, label: 'Unlisted' },
  { value: 'private' as const, label: 'Followers' },
  { value: 'direct' as const, label: 'Direct' },
] as const

export const QUOTE_OPTIONS = [
  { value: 'anyone' as const, label: 'Anyone' },
  { value: 'followers' as const, label: 'Followers' },
  { value: 'nobody' as const, label: 'Nobody' },
] as const

export function defaultLanguage(): string {
  const browserLang = (typeof navigator !== 'undefined' ? navigator.language : null) ?? 'en'
  return matchLanguage(browserLang, SUPPORTED_LANGUAGES)
}

// ── API functions ────────────────────────────────────────────────────────────

// NOTE: Parameter name and values verified at:
// https://docs.joinmastodon.org/methods/statuses/#create
// Added in Mastodon 4.5.0 (API version 7).
const QUOTE_POLICY_PARAM = 'quote_approval_policy'
const POST_ERROR_MESSAGE = 'Something went wrong. Please try again.'

const QUOTE_API_VALUES: Record<PostParams['quotePolicy'], string> = {
  anyone: 'public',
  followers: 'followers',
  nobody: 'nobody',
}

export interface InstanceLimits {
  charLimit: number
  imageSizeLimit: number
  supportedImageTypes: string[]
  descriptionLimit: number
}

export const DEFAULT_INSTANCE_LIMITS: InstanceLimits = {
  charLimit: 500,
  imageSizeLimit: 16777216, // 16 MiB, Mastodon's default IMAGE_LIMIT
  supportedImageTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/heic', 'image/heif', 'image/avif'],
  descriptionLimit: 1500,
}

// Returns null when neither instance endpoint answered, so callers keep
// what they had instead of falling back to defaults.
async function fetchInstanceLimits(instanceUrl: string): Promise<InstanceLimits | null> {
  const limits: InstanceLimits = {
    ...DEFAULT_INSTANCE_LIMITS,
    supportedImageTypes: [...DEFAULT_INSTANCE_LIMITS.supportedImageTypes],
  }
  let charLimitFound = false
  let loaded = false
  try {
    const res = await fetch(`https://${instanceUrl}/api/v2/instance`)
    if (res.ok) {
      const data = await res.json()
      loaded = true
      const chars = data?.configuration?.statuses?.max_characters
      if (typeof chars === 'number' && chars > 0) {
        limits.charLimit = chars
        charLimitFound = true
      }
      const media = data?.configuration?.media_attachments
      if (typeof media?.image_size_limit === 'number' && media.image_size_limit > 0)
        limits.imageSizeLimit = media.image_size_limit
      const imageTypes = Array.isArray(media?.supported_mime_types)
        ? media.supported_mime_types.filter((t: unknown): t is string => typeof t === 'string' && t.startsWith('image/'))
        : []
      if (imageTypes.length > 0)
        limits.supportedImageTypes = imageTypes
      if (typeof media?.description_limit === 'number' && media.description_limit > 0)
        limits.descriptionLimit = media.description_limit
    }
    if (!charLimitFound) {
      // Old instances without the v2 config expose max_toot_chars on v1
      const res1 = await fetch(`https://${instanceUrl}/api/v1/instance`)
      if (res1.ok) {
        const data = await res1.json()
        loaded = true
        const limit = data?.max_toot_chars
        if (typeof limit === 'number' && limit > 0)
          limits.charLimit = limit
      }
    }
  }
  catch { /* keep whatever loaded before the failure */ }
  return loaded ? limits : null
}

interface CachedInstanceLimits {
  instanceUrl: string
  limits: InstanceLimits
}

const instanceLimitsItem = storage.defineItem<CachedInstanceLimits>('local:instanceLimits')

// Reports this instance's cached limits right away, then the freshly fetched
// ones if the instance answered. Resolves after the cached report; the fetch
// finishes in the background.
export async function loadInstanceLimits(
  instanceUrl: string,
  onLimits: (limits: InstanceLimits) => void,
): Promise<void> {
  const cached = await instanceLimitsItem.getValue()
  if (cached?.instanceUrl === instanceUrl)
    onLimits(cached.limits)
  fetchInstanceLimits(instanceUrl).then((limits) => {
    if (!limits)
      return
    onLimits(limits)
    instanceLimitsItem.setValue({ instanceUrl, limits })
  }).catch(() => {})
}

export async function postStatus(params: PostParams): Promise<string | undefined> {
  const { text, language, visibility, quotePolicy, accessToken, instanceUrl, mediaIds } = params

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${accessToken}`,
  }

  const bodyWithQuote = {
    status: text,
    language,
    visibility,
    ...(mediaIds && mediaIds.length > 0 ? { media_ids: mediaIds } : {}),
    [QUOTE_POLICY_PARAM]: QUOTE_API_VALUES[quotePolicy],
  }

  // First attempt: include quote-policy field
  const res = await fetch(`https://${instanceUrl}/api/v1/statuses`, {
    method: 'POST',
    headers,
    body: JSON.stringify(bodyWithQuote),
  })
  if (res.ok)
    return readStatusUrl(res)

  // Retry without quote-policy only when the server rejected the request body
  // (an instance without Mastodon 4.5+ quote support). Any other failure
  // (auth, rate limit, server error) must not retry: the status may already
  // have been created, and retrying would drop the user's quote restriction.
  if (res.status !== 400 && res.status !== 422)
    return throwApiError(res, POST_ERROR_MESSAGE)

  const { [QUOTE_POLICY_PARAM]: _removed, ...bodyWithoutQuote } = bodyWithQuote
  const retryRes = await fetch(`https://${instanceUrl}/api/v1/statuses`, {
    method: 'POST',
    headers,
    body: JSON.stringify(bodyWithoutQuote),
  })
  if (!retryRes.ok)
    return throwApiError(retryRes, POST_ERROR_MESSAGE)
  return readStatusUrl(retryRes)
}

async function readStatusUrl(response: Response): Promise<string | undefined> {
  const data = await response.json().catch(() => null) as unknown
  const url = data != null
    && typeof data === 'object'
    && 'url' in data
    && typeof data.url === 'string'
    ? data.url
    : undefined
  return url
}
