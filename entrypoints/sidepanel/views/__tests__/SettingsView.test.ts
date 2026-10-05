import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'
import SettingsView from '../SettingsView.vue'

vi.mock('@/services/cryptoService', () => ({
  decrypt: vi.fn(async (field: { plaintext?: string }) => field.plaintext ?? 'decrypted'),
  encrypt: vi.fn(async (value: string) => ({ iv: 'iv', ciphertext: value })),
}))

describe('settings view', () => {
  beforeEach(async () => {
    fakeBrowser.reset()
    await fakeBrowser.storage.local.set({
      auth: {
        instanceUrl: 'example.social',
        clientId: 'client-id',
        scopes: 'read:accounts write:statuses write:media',
        encryptedSecret: { plaintext: 'client-secret' },
        encryptedToken: { plaintext: 'access-token' },
        account: { id: '1', username: 'me', displayName: 'Me', avatarUrl: 'https://example.social/avatar.png' },
      },
    })
  })

  it('navigates back to compose from the back button', async () => {
    const wrapper = mount(SettingsView)
    await flushPromises()

    await wrapper.get('.back-btn').trigger('click')

    expect(wrapper.emitted('navigate')).toEqual([['post']])
  })
})
