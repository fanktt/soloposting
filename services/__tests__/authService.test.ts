import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'
import { cleanupInvalidStoredAuth, getStoredAuth, hasMediaUploadScope, logout, normalizeInstanceUrl, startAuth } from '../authService'
import { clearKey } from '../cryptoService'

vi.mock('../cryptoService', () => ({
  clearKey: vi.fn(async () => {}),
  decrypt: vi.fn(async (field: { plaintext?: string }) => field.plaintext ?? 'decrypted'),
  encrypt: vi.fn(async (value: string) => ({ iv: 'iv', ciphertext: value })),
}))

const BASE_OAUTH_SCOPES = 'read:accounts write:statuses'
const MEDIA_OAUTH_SCOPES = 'read:accounts write:statuses write:media'

const LEGACY_AUTH = {
  instanceUrl: 'example.social',
  clientId: 'client-id',
  encryptedSecret: { plaintext: 'client-secret' },
  encryptedToken: { plaintext: 'access-token' },
  account: {},
}

function stubAuthFlow() {
  vi.spyOn(fakeBrowser.identity, 'getRedirectURL').mockReturnValue('https://extension.test/callback')
  // spyOn types the callback overload; authService awaits the promise form.
  return vi.spyOn(fakeBrowser.identity, 'launchWebAuthFlow')
    .mockImplementation((async () => 'https://extension.test/callback?code=auth-code') as never)
}

async function storedAuth() {
  const { auth } = await fakeBrowser.storage.local.get('auth')
  return auth
}

beforeEach(() => {
  fakeBrowser.reset()
  vi.mocked(clearKey).mockClear()
})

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
    const launchWebAuthFlow = stubAuthFlow()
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
    expect(await storedAuth()).toMatchObject({ scopes: BASE_OAUTH_SCOPES })
  })

  it('requests media access when media uploads are included', async () => {
    const launchWebAuthFlow = stubAuthFlow()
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
    expect(await storedAuth()).toMatchObject({ scopes: MEDIA_OAUTH_SCOPES })
  })

  it('keeps legacy credentials usable for basic posting without media scope', async () => {
    await fakeBrowser.storage.local.set({ auth: LEGACY_AUTH })

    const stored = await getStoredAuth()

    expect(stored).toMatchObject({ scopes: BASE_OAUTH_SCOPES })
    expect(stored && hasMediaUploadScope(stored)).toBe(false)
  })
})

describe('logout', () => {
  it('revokes legacy credentials stored without scope metadata', async () => {
    await fakeBrowser.storage.local.set({ auth: LEGACY_AUTH })
    const mockFetch = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', mockFetch)

    await logout()

    expect(await storedAuth()).toBeUndefined()
    expect(clearKey).toHaveBeenCalled()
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
    await fakeBrowser.storage.local.set({ auth: LEGACY_AUTH })
    const mockFetch = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', mockFetch)

    await cleanupInvalidStoredAuth()

    expect(await storedAuth()).toEqual(LEGACY_AUTH)
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('leaves credentials alone when stored scopes are current', async () => {
    const currentAuth = { ...LEGACY_AUTH, scopes: MEDIA_OAUTH_SCOPES }
    await fakeBrowser.storage.local.set({ auth: currentAuth })
    const mockFetch = vi.fn()
    vi.stubGlobal('fetch', mockFetch)

    await cleanupInvalidStoredAuth()

    expect(await storedAuth()).toEqual(currentAuth)
    expect(mockFetch).not.toHaveBeenCalled()
  })
})
