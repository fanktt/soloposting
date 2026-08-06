import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SettingsView from '../SettingsView.vue'

vi.mock('@/services/cryptoService', () => ({
  decrypt: vi.fn(async (field: { plaintext?: string }) => field.plaintext ?? 'decrypted'),
  encrypt: vi.fn(async (value: string) => ({ iv: 'iv', ciphertext: value })),
}))

function makeBrowserStub() {
  const store = new Map<string, unknown>(Object.entries({
    auth: {
      instanceUrl: 'example.social',
      clientId: 'client-id',
      scopes: 'read:accounts write:statuses write:media',
      encryptedSecret: { plaintext: 'client-secret' },
      encryptedToken: { plaintext: 'access-token' },
      account: { id: '1', username: 'me', displayName: 'Me', avatarUrl: 'https://example.social/avatar.png' },
    },
  }))
  return {
    storage: {
      local: {
        get: vi.fn(async (keys?: string | string[]) => {
          if (keys === undefined)
            return Object.fromEntries(store)
          const list = Array.isArray(keys) ? keys : [keys]
          return Object.fromEntries(list.map(key => [key, store.get(key)]))
        }),
        set: vi.fn(async (entries: Record<string, unknown>) => {
          for (const [key, value] of Object.entries(entries))
            store.set(key, value)
        }),
        remove: vi.fn(async () => {}),
      },
    },
  }
}

describe('settings view', () => {
  beforeEach(() => {
    vi.stubGlobal('browser', makeBrowserStub())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('navigates back to compose from the back button', async () => {
    const wrapper = mount(SettingsView)
    await flushPromises()

    await wrapper.get('.back-btn').trigger('click')

    expect(wrapper.emitted('navigate')).toEqual([['post']])
  })
})
