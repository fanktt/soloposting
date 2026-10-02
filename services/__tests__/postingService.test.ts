import type { InstanceLimits } from '../postingService'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'
import { DEFAULT_INSTANCE_LIMITS, loadInstanceLimits, matchLanguage, postStatus } from '../postingService'

describe('matchLanguage', () => {
  const langs = [
    { code: 'en' },
    { code: 'fr' },
    { code: 'zh-TW' },
    { code: 'zh-CN' },
  ]

  it('returns exact match', () => {
    expect(matchLanguage('fr', langs)).toBe('fr')
  })
  it('matches case-insensitively', () => {
    expect(matchLanguage('ZH-TW', langs)).toBe('zh-TW')
  })
  it('matches zh-TW exactly', () => {
    expect(matchLanguage('zh-TW', langs)).toBe('zh-TW')
  })
  it('falls back to prefix match for regional codes', () => {
    expect(matchLanguage('en-US', langs)).toBe('en')
  })
  it('returns en for unknown language', () => {
    expect(matchLanguage('xx', langs)).toBe('en')
  })
  it('returns en when language list is empty', () => {
    expect(matchLanguage('fr', [])).toBe('en')
  })
})

describe('postStatus', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  function mockFetchJson(response: object, ok = true) {
    return vi.fn().mockResolvedValue({
      ok,
      json: async () => response,
    })
  }

  function parseBody(callIndex: number, mockFetch: ReturnType<typeof vi.fn>) {
    return JSON.parse(mockFetch.mock.calls[callIndex]![1]!.body)
  }

  it('sends quote_approval_policy with correct API values', async () => {
    const mockFetch = mockFetchJson({ url: 'https://example.social/@user/1' })
    vi.stubGlobal('fetch', mockFetch)

    await postStatus({
      text: 'hello',
      language: 'en',
      visibility: 'public',
      quotePolicy: 'nobody',
      accessToken: 'token',
      instanceUrl: 'example.social',
    })

    expect(mockFetch).toHaveBeenCalledTimes(1)
    const body = parseBody(0, mockFetch)
    expect(body).toMatchObject({
      status: 'hello',
      language: 'en',
      visibility: 'public',
      quote_approval_policy: 'nobody',
    })
  })

  it('maps quote policies to Mastodon API values', async () => {
    const cases: Array<{ quotePolicy: 'anyone' | 'followers' | 'nobody', expected: string }> = [
      { quotePolicy: 'anyone', expected: 'public' },
      { quotePolicy: 'followers', expected: 'followers' },
      { quotePolicy: 'nobody', expected: 'nobody' },
    ]

    for (const { quotePolicy, expected } of cases) {
      vi.restoreAllMocks()
      const mockFetch = mockFetchJson({ url: 'https://example.social/@user/1' })
      vi.stubGlobal('fetch', mockFetch)

      await postStatus({
        text: 'hello',
        language: 'en',
        visibility: 'public',
        quotePolicy,
        accessToken: 'token',
        instanceUrl: 'example.social',
      })

      expect(parseBody(0, mockFetch).quote_approval_policy).toBe(expected)
    }
  })

  it('retries without quote policy when the request body is rejected', async () => {
    const mockFetch = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 422, json: async () => ({ error: 'Unprocessable entity' }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ url: 'https://example.social/@user/1' }) })
    vi.stubGlobal('fetch', mockFetch)

    await postStatus({
      text: 'hello',
      language: 'en',
      visibility: 'public',
      quotePolicy: 'nobody',
      accessToken: 'token',
      instanceUrl: 'example.social',
    })

    expect(mockFetch).toHaveBeenCalledTimes(2)
    expect(parseBody(0, mockFetch)).toHaveProperty('quote_approval_policy')
    expect(parseBody(1, mockFetch)).not.toHaveProperty('quote_approval_policy')
  })

  it('does not retry on non-validation failures', async () => {
    const mockFetch = vi.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({ error: 'Unauthorized' }) })
    vi.stubGlobal('fetch', mockFetch)

    await expect(postStatus({
      text: 'hello',
      language: 'en',
      visibility: 'public',
      quotePolicy: 'nobody',
      accessToken: 'token',
      instanceUrl: 'example.social',
    })).rejects.toThrow('Unauthorized')

    expect(mockFetch).toHaveBeenCalledTimes(1)
  })

  it('throws on second failure', async () => {
    const mockFetch = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 422, json: async () => ({ error: 'Unprocessable entity' }) })
      .mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({ error: 'Server error' }) })
    vi.stubGlobal('fetch', mockFetch)

    await expect(postStatus({
      text: 'hello',
      language: 'en',
      visibility: 'public',
      quotePolicy: 'nobody',
      accessToken: 'token',
      instanceUrl: 'example.social',
    })).rejects.toThrow('Server error')

    expect(mockFetch).toHaveBeenCalledTimes(2)
  })

  it('includes media_ids when provided', async () => {
    const mockFetch = mockFetchJson({ url: 'https://example.social/@user/1' })
    vi.stubGlobal('fetch', mockFetch)

    await postStatus({
      text: 'hello',
      language: 'en',
      visibility: 'public',
      quotePolicy: 'anyone',
      accessToken: 'token',
      instanceUrl: 'example.social',
      mediaIds: ['101', '102'],
    })

    expect(parseBody(0, mockFetch).media_ids).toEqual(['101', '102'])
  })

  it('omits media_ids when not provided', async () => {
    const mockFetch = mockFetchJson({ url: 'https://example.social/@user/1' })
    vi.stubGlobal('fetch', mockFetch)

    await postStatus({
      text: 'hello',
      language: 'en',
      visibility: 'public',
      quotePolicy: 'anyone',
      accessToken: 'token',
      instanceUrl: 'example.social',
    })

    expect(parseBody(0, mockFetch)).not.toHaveProperty('media_ids')
  })

  it('resolves with the status URL from a successful response', async () => {
    const mockFetch = mockFetchJson({ url: 'https://example.social/@user/1' })
    vi.stubGlobal('fetch', mockFetch)

    const url = await postStatus({
      text: 'hello',
      language: 'en',
      visibility: 'public',
      quotePolicy: 'anyone',
      accessToken: 'token',
      instanceUrl: 'example.social',
    })

    expect(url).toBe('https://example.social/@user/1')
  })

  it('resolves with the status URL from the quote-policy retry', async () => {
    const mockFetch = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 422, json: async () => ({ error: 'Unprocessable entity' }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ url: 'https://example.social/@user/42' }) })
    vi.stubGlobal('fetch', mockFetch)

    const url = await postStatus({
      text: 'hello',
      language: 'en',
      visibility: 'public',
      quotePolicy: 'nobody',
      accessToken: 'token',
      instanceUrl: 'example.social',
    })

    expect(url).toBe('https://example.social/@user/42')
  })

  it('keeps media_ids on the quote-policy retry', async () => {
    const mockFetch = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 422, json: async () => ({ error: 'Unprocessable entity' }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ url: 'https://example.social/@user/1' }) })
    vi.stubGlobal('fetch', mockFetch)

    await postStatus({
      text: 'hello',
      language: 'en',
      visibility: 'public',
      quotePolicy: 'nobody',
      accessToken: 'token',
      instanceUrl: 'example.social',
      mediaIds: ['101'],
    })

    expect(parseBody(1, mockFetch).media_ids).toEqual(['101'])
  })
})

// Loads limits with an empty cache and returns the single fetched report.
async function fetchedLimits(): Promise<InstanceLimits> {
  const reported: InstanceLimits[] = []
  await loadInstanceLimits('mastodon.social', limits => reported.push(limits))
  await vi.waitFor(() => expect(reported).toHaveLength(1))
  return reported[0]!
}

describe('loadInstanceLimits', () => {
  beforeEach(() => {
    fakeBrowser.reset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  const fullV2 = {
    configuration: {
      statuses: { max_characters: 1000 },
      media_attachments: {
        image_size_limit: 8388608,
        supported_mime_types: ['image/jpeg', 'image/png', 'video/mp4', 'audio/ogg'],
        description_limit: 10000,
      },
    },
  }

  it('reads all limits from v2 API, keeping only image/* mime types', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => fullV2 }))
    expect(await fetchedLimits()).toEqual({
      charLimit: 1000,
      imageSizeLimit: 8388608,
      supportedImageTypes: ['image/jpeg', 'image/png'],
      descriptionLimit: 10000,
    })
  })

  it('uses defaults for media fields the v2 API omits', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ configuration: { statuses: { max_characters: 777 } } }),
    }))
    const limits = await fetchedLimits()
    expect(limits.charLimit).toBe(777)
    expect(limits.imageSizeLimit).toBe(16777216)
    expect(limits.descriptionLimit).toBe(1500)
    expect(limits.supportedImageTypes).toContain('image/png')
  })

  it('falls back to v1 max_toot_chars when v2 has no char limit', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({}) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ max_toot_chars: 777 }) }))
    expect((await fetchedLimits()).charLimit).toBe(777)
  })

  it('keeps cached limits when the fetch fails', async () => {
    const cached = { instanceUrl: 'mastodon.social', limits: { ...DEFAULT_INSTANCE_LIMITS, charLimit: 999 } }
    await fakeBrowser.storage.local.set({ instanceLimits: cached })
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network error')))
    const reported: InstanceLimits[] = []

    await loadInstanceLimits('mastodon.social', limits => reported.push(limits))
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(reported).toEqual([cached.limits])
    expect(await fakeBrowser.storage.local.get('instanceLimits')).toEqual({ instanceLimits: cached })
  })

  it('reports and caches nothing when neither endpoint answers', async () => {
    const mockFetch = vi.fn().mockResolvedValue({ ok: false })
    vi.stubGlobal('fetch', mockFetch)
    const reported: InstanceLimits[] = []

    await loadInstanceLimits('mastodon.social', limits => reported.push(limits))
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(mockFetch).toHaveBeenCalledTimes(2)
    expect(reported).toEqual([])
    expect(await fakeBrowser.storage.local.get('instanceLimits')).toEqual({})
  })

  it('ignores empty or non-image mime list and keeps defaults', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        configuration: {
          statuses: { max_characters: 500 },
          media_attachments: { supported_mime_types: ['video/mp4'] },
        },
      }),
    }))
    const limits = await fetchedLimits()
    expect(limits.supportedImageTypes).toEqual(DEFAULT_INSTANCE_LIMITS.supportedImageTypes)
  })

  it('reports matching cached limits first, then caches the fetched ones', async () => {
    const cachedLimits = { ...DEFAULT_INSTANCE_LIMITS, charLimit: 999 }
    await fakeBrowser.storage.local.set({ instanceLimits: { instanceUrl: 'mastodon.social', limits: cachedLimits } })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => fullV2 }))
    const reported: InstanceLimits[] = []

    await loadInstanceLimits('mastodon.social', limits => reported.push(limits))
    expect(reported).toEqual([cachedLimits])

    await vi.waitFor(async () => {
      expect((await fakeBrowser.storage.local.get('instanceLimits')).instanceLimits).toMatchObject({
        instanceUrl: 'mastodon.social',
        limits: { charLimit: 1000 },
      })
    })
    expect(reported.map(limits => limits.charLimit)).toEqual([999, 1000])
  })

  it('ignores cached limits from another instance', async () => {
    await fakeBrowser.storage.local.set({
      instanceLimits: { instanceUrl: 'other.social', limits: { ...DEFAULT_INSTANCE_LIMITS, charLimit: 999 } },
    })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => fullV2 }))

    expect((await fetchedLimits()).charLimit).toBe(1000)
  })
})
