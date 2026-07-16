import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchCharLimit, matchLanguage, postStatus, stripHtml } from '../postingService'

describe('stripHtml', () => {
  it('removes HTML tags', () => {
    expect(stripHtml('<p>Hello world</p>')).toBe('Hello world')
  })
  it('collapses tags and extra spaces', () => {
    expect(stripHtml('<p>Hello</p> <p>world</p>')).toBe('Hello world')
  })
  it('decodes common HTML entities', () => {
    expect(stripHtml('&amp; &lt; &gt; &quot; &#39;')).toBe('& < > " \'')
  })
  it('handles empty string', () => {
    expect(stripHtml('')).toBe('')
  })
  it('handles plain text without tags', () => {
    expect(stripHtml('Hello world')).toBe('Hello world')
  })
})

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
    return JSON.parse(mockFetch.mock.calls[callIndex][1].body)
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
})

describe('fetchCharLimit', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns max_characters from v2 API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ configuration: { statuses: { max_characters: 1000 } } }),
    }))
    expect(await fetchCharLimit('mastodon.social')).toBe(1000)
  })

  it('falls back to v1 max_toot_chars when v2 has no value', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({}) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ max_toot_chars: 777 }) }))
    expect(await fetchCharLimit('mastodon.social')).toBe(777)
  })

  it('returns 500 when both APIs return no usable value', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }))
    expect(await fetchCharLimit('mastodon.social')).toBe(500)
  })

  it('returns 500 when v2 and v1 both return non-ok', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }))
    expect(await fetchCharLimit('mastodon.social')).toBe(500)
  })

  it('returns 500 when fetch throws', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network error')))
    expect(await fetchCharLimit('mastodon.social')).toBe(500)
  })

  it('ignores zero value from API and falls back to 500', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ configuration: { statuses: { max_characters: 0 } } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ max_toot_chars: 0 }) }))
    expect(await fetchCharLimit('mastodon.social')).toBe(500)
  })

  it('uses instance url in the request', async () => {
    const mockFetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ configuration: { statuses: { max_characters: 500 } } }) })
    vi.stubGlobal('fetch', mockFetch)
    await fetchCharLimit('example.social')
    expect(mockFetch.mock.calls[0][0]).toContain('example.social')
  })
})
