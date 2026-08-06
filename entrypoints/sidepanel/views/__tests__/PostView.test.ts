import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PostView from '../PostView.vue'

vi.mock('@/services/cryptoService', () => ({
  decrypt: vi.fn(async (field: { plaintext?: string }) => field.plaintext ?? 'decrypted'),
  encrypt: vi.fn(async (value: string) => ({ iv: 'iv', ciphertext: value })),
}))

const highlightSet = vi.fn()
const highlightClear = vi.fn()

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
      onChanged: {
        addListener: vi.fn(),
        removeListener: vi.fn(),
      },
    },
  }
}

function stubFetch(postResponse: { ok: true, url: string } | { ok: false, error: string }) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.includes('/api/v2/instance'))
      return { ok: true, json: async () => ({ configuration: { statuses: { max_characters: 500 } } }) }
    if (postResponse.ok)
      return { ok: true, json: async () => ({ url: postResponse.url }) }
    return { ok: false, status: 500, json: async () => ({ error: postResponse.error }) }
  }))
}

async function mountPostView() {
  const wrapper = mount(PostView)
  await flushPromises()
  return wrapper
}

async function typeText(wrapper: ReturnType<typeof mount>, text: string) {
  const editor = wrapper.get('[role="textbox"]')
  editor.element.textContent = text
  await editor.trigger('input')
  await flushPromises()
}

describe('post view', () => {
  beforeEach(() => {
    highlightSet.mockReset()
    highlightClear.mockReset()
    vi.stubGlobal('Highlight', class {})
    vi.stubGlobal('CSS', {
      highlights: {
        set: highlightSet,
        clear: highlightClear,
      },
    })
    vi.stubGlobal('browser', makeBrowserStub())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('clears the post error when the user types again', async () => {
    stubFetch({ ok: false, error: 'Server exploded' })
    const wrapper = await mountPostView()

    await typeText(wrapper, 'hello')
    await wrapper.get('.btn-post').trigger('click')
    await flushPromises()
    expect(wrapper.get('.post-error').text()).toContain('Server exploded')

    await typeText(wrapper, 'hello world')
    expect(wrapper.find('.post-error').exists()).toBe(false)
  })

  it('shows a View post link to the created status after posting', async () => {
    stubFetch({ ok: true, url: 'https://example.social/@me/1' })
    const wrapper = await mountPostView()

    await typeText(wrapper, 'hello')
    await wrapper.get('.btn-post').trigger('click')
    await flushPromises()

    const link = wrapper.get('.post-success a')
    expect(link.attributes('href')).toBe('https://example.social/@me/1')
    expect(link.text()).toContain('View post')
  })
})
