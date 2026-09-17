import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanupInvalidStoredAuth, getStoredAuth, hasMediaUploadScope, logout, normalizeInstanceUrl, startAuth } from '../authService'

vi.mock('../cryptoService', () => ({
  decrypt: vi.fn(async (field: { plaintext?: string }) => field.plaintext ?? 'decrypted'),
  encrypt: vi.fn(async (value: string) => ({ iv: 'iv', ciphertext: value })),
}))

const BASE_OAUTH_SCOPES = 'read:accounts write:statuses'
const MEDIA_OAUTH_SCOPES = 'read:accounts write:statuses write:media'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('normalizeInstanceUrl', () => {
  it('strips https scheme', () => {
    expect(normalizeInstanceUrl('https://mastodon.social')).toBe('mastodon.social')
  })
  it('strips http scheme', () => {
    expect(normalizeInstanceUrl('http://mastodon.social')).toBe('mastodon.social')
  })
  it('strips trailing slash', () => {
    expect(normalizeInstanceUrl('mastodon.social/')).toBe('mastodon.social')
  })
  it('handles https with trailing slash', () => {
    expect(normalizeInstanceUrl('https://mastodon.social/')).toBe('mastodon.social')
  })
  it('passes through a clean url unchanged', () => {
    expect(normalizeInstanceUrl('mastodon.social')).toBe('mastodon.social')
  })
  it('strips multiple trailing slashes', () => {
    expect(normalizeInstanceUrl('mastodon.social///')).toBe('mastodon.social')
  })
})

describe('auth scopes', () => {
  it('requests basic posting access by default', async () => {
    const set = vi.fn()
    const launchWebAuthFlow = vi.fn().mockResolvedValue('https://extension.test/callback?code=auth-code')
    vi.stubGlobal('browser', {
      identity: {
        getRedirectURL: () => 'https://extension.test/callback',
        launchWebAuthFlow,
      },
      storage: { local: { get: vi.fn().mockResolvedValue({}), set } },
    })
    const mockFetch = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ client_id: 'client-id', client_secret: 'client-secret' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: 'access-token' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: '1', username: 'alice', display_name: 'Alice', avatar: 'avatar' }),
      })
    vi.stubGlobal('fetch', mockFetch)

    await expect(startAuth('example.social')).resolves.toMatchObject({ success: true })

    const registrationBody = JSON.parse(mockFetch.mock.calls[0]![1]!.body)
    expect(registrationBody.scopes).toBe(BASE_OAUTH_SCOPES)
    const authorizeUrl = new URL(launchWebAuthFlow.mock.calls[0]![0].url)
    expect(authorizeUrl.searchParams.get('scope')).toBe(BASE_OAUTH_SCOPES)
    expect(set).toHaveBeenCalledWith(expect.objectContaining({
      auth: expect.objectContaining({ scopes: BASE_OAUTH_SCOPES }),
    }))
  })

  it('requests media access when media uploads are included', async () => {
    const set = vi.fn()
    const launchWebAuthFlow = vi.fn().mockResolvedValue('https://extension.test/callback?code=auth-code')
    vi.stubGlobal('browser', {
      identity: {
        getRedirectURL: () => 'https://extension.test/callback',
        launchWebAuthFlow,
      },
      storage: { local: { get: vi.fn().mockResolvedValue({}), set } },
    })
    const mockFetch = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ client_id: 'client-id', client_secret: 'client-secret' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: 'access-token' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: '1', username: 'alice', display_name: 'Alice', avatar: 'avatar' }),
      })
    vi.stubGlobal('fetch', mockFetch)

    await expect(startAuth('example.social', { includeMedia: true })).resolves.toMatchObject({ success: true })

    const registrationBody = JSON.parse(mockFetch.mock.calls[0]![1]!.body)
    expect(registrationBody.scopes).toBe(MEDIA_OAUTH_SCOPES)
    const authorizeUrl = new URL(launchWebAuthFlow.mock.calls[0]![0].url)
    expect(authorizeUrl.searchParams.get('scope')).toBe(MEDIA_OAUTH_SCOPES)
    expect(set).toHaveBeenCalledWith(expect.objectContaining({
      auth: expect.objectContaining({ scopes: MEDIA_OAUTH_SCOPES }),
    }))
  })

  it('keeps legacy credentials usable for basic posting without media scope', async () => {
    vi.stubGlobal('browser', {
      storage: {
        local: {
          get: vi.fn().mockResolvedValue({
            auth: {
              instanceUrl: 'example.social',
              clientId: 'client-id',
              encryptedSecret: {},
              encryptedToken: {},
              account: {},
            },
          }),
        },
      },
    })

    const stored = await getStoredAuth()

    expect(stored).toMatchObject({ scopes: BASE_OAUTH_SCOPES })
    expect(stored && hasMediaUploadScope(stored)).toBe(false)
  })
})

describe('logout', () => {
  it('revokes legacy credentials stored without scope metadata', async () => {
    const remove = vi.fn()
    vi.stubGlobal('browser', {
      storage: {
        local: {
          get: vi.fn().mockResolvedValue({
            auth: {
              instanceUrl: 'example.social',
              clientId: 'client-id',
              encryptedSecret: { plaintext: 'client-secret' },
              encryptedToken: { plaintext: 'access-token' },
              account: {},
            },
          }),
          remove,
        },
      },
    })
    const mockFetch = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', mockFetch)

    await logout()

    expect(remove).toHaveBeenCalledWith(['auth', 'cryptoKey'])
    expect(mockFetch).toHaveBeenCalledWith('https://example.social/oauth/revoke', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({
        client_id: 'client-id',
        client_secret: 'client-secret',
        token: 'access-token',
      }),
    }))
  })
})

describe('cleanupInvalidStoredAuth', () => {
  it('leaves legacy credentials without scope metadata alone', async () => {
    const remove = vi.fn()
    vi.stubGlobal('browser', {
      storage: {
        local: {
          get: vi.fn().mockResolvedValue({
            auth: {
              instanceUrl: 'example.social',
              clientId: 'client-id',
              encryptedSecret: { plaintext: 'client-secret' },
              encryptedToken: { plaintext: 'access-token' },
              account: {},
            },
          }),
          remove,
        },
      },
    })
    const mockFetch = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', mockFetch)

    await cleanupInvalidStoredAuth()

    expect(remove).not.toHaveBeenCalled()
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('leaves credentials alone when stored scopes are current', async () => {
    const remove = vi.fn()
    vi.stubGlobal('browser', {
      storage: {
        local: {
          get: vi.fn().mockResolvedValue({
            auth: {
              instanceUrl: 'example.social',
              clientId: 'client-id',
              scopes: MEDIA_OAUTH_SCOPES,
              encryptedSecret: { plaintext: 'client-secret' },
              encryptedToken: { plaintext: 'access-token' },
              account: {},
            },
          }),
          remove,
        },
      },
    })
    const mockFetch = vi.fn()
    vi.stubGlobal('fetch', mockFetch)

    await cleanupInvalidStoredAuth()

    expect(remove).not.toHaveBeenCalled()
    expect(mockFetch).not.toHaveBeenCalled()
  })
})
