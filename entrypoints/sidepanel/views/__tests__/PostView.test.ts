import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'
import AttachmentStrip from '@/components/AttachmentStrip.vue'
import HighlightedTextarea from '@/components/HighlightedTextarea.vue'
import { queuePendingInsert } from '@/services/pendingInsertService'
import PostView from '../PostView.vue'

vi.mock('@/services/cryptoService', () => ({
  decrypt: vi.fn(async (field: { plaintext?: string }) => field.plaintext ?? 'decrypted'),
  encrypt: vi.fn(async (value: string) => ({ iv: 'iv', ciphertext: value })),
}))

const highlightSet = vi.fn()
const highlightClear = vi.fn()

function seedStorage(extra: Record<string, unknown> = {}) {
  return fakeBrowser.storage.local.set({
    auth: {
      instanceUrl: 'example.social',
      clientId: 'client-id',
      scopes: 'read:accounts write:statuses write:media',
      encryptedSecret: { plaintext: 'client-secret' },
      encryptedToken: { plaintext: 'access-token' },
      account: { id: '1', username: 'me', displayName: 'Me', avatarUrl: 'https://example.social/avatar.png' },
    },
    mediaUploadsEnabled: true,
    ...extra,
  })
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

function selectValues(wrapper: ReturnType<typeof mount>) {
  return {
    visibility: (wrapper.get('#select-visibility').element as HTMLSelectElement).value,
    quotePolicy: (wrapper.get('#select-quote').element as HTMLSelectElement).value,
  }
}

async function typeText(wrapper: ReturnType<typeof mount>, text: string) {
  const editor = wrapper.get('[role="textbox"]')
  editor.element.textContent = text
  await editor.trigger('input')
  await flushPromises()
}

describe('post view', () => {
  beforeEach(async () => {
    highlightSet.mockReset()
    highlightClear.mockReset()
    vi.stubGlobal('Highlight', class {})
    vi.stubGlobal('CSS', {
      highlights: {
        set: highlightSet,
        clear: highlightClear,
      },
    })
    fakeBrowser.reset()
    await seedStorage()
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

  it('reveals missing alt text from the disabled Post control', async () => {
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:mock'),
      revokeObjectURL: vi.fn(),
    })
    stubFetch({ ok: true, url: 'https://example.social/@me/1' })
    const wrapper = await mountPostView()

    wrapper.findComponent(HighlightedTextarea).vm.$emit('pasteFiles', [
      new File([new Uint8Array(4)], 'a.png', { type: 'image/png' }),
    ])
    await wrapper.vm.$nextTick()

    const strip = wrapper.findComponent(AttachmentStrip)
    await wrapper.get('[role="textbox"]').trigger('focus')
    expect(strip.find('.alt-input').exists()).toBe(false)

    const postButton = wrapper.get('.btn-post')
    expect(postButton.attributes('disabled')).toBeUndefined()
    expect(postButton.attributes('aria-disabled')).toBe('true')
    await postButton.trigger('click')
    await wrapper.vm.$nextTick()

    const input = wrapper.get('.alt-input')
    expect(input.classes()).toContain('invalid')
    expect(input.attributes('aria-invalid')).toBe('true')
  })

  it('stops accepting pasted images when media uploads are turned off in storage', async () => {
    stubFetch({ ok: true, url: 'https://example.social/@me/1' })
    const wrapper = await mountPostView()

    await fakeBrowser.storage.local.set({ mediaUploadsEnabled: false })
    await flushPromises()
    wrapper.findComponent(HighlightedTextarea).vm.$emit('pasteFiles', [
      new File([new Uint8Array(4)], 'a.png', { type: 'image/png' }),
    ])
    await wrapper.vm.$nextTick()

    expect(wrapper.get('.attach-notice').text()).toContain('Enable media uploads in Settings first.')
    expect(wrapper.findComponent(AttachmentStrip).exists()).toBe(false)
  })

  it('appends a page shared before the panel opened to the editor', async () => {
    stubFetch({ ok: true, url: 'https://example.social/@me/1' })
    await queuePendingInsert({ title: 'Page Title', url: 'https://example.com' })
    const wrapper = await mountPostView()

    await vi.waitFor(() => {
      expect(wrapper.get('[role="textbox"]').text()).toBe('Page Title\nhttps://example.com')
    })
  })

  it('locks to followers-only and restores the prior visibility and quote policy', async () => {
    stubFetch({ ok: true, url: 'https://example.social/@me/1' })
    const wrapper = await mountPostView()

    await wrapper.get('#select-visibility').setValue('unlisted')
    await wrapper.get('#select-quote').setValue('followers')
    await wrapper.get('.visibility-lock').trigger('click')
    expect(selectValues(wrapper)).toEqual({ visibility: 'private', quotePolicy: 'nobody' })
    expect(wrapper.get('#select-quote').attributes('disabled')).toBeDefined()

    await wrapper.get('.visibility-lock').trigger('click')
    expect(selectValues(wrapper)).toEqual({ visibility: 'unlisted', quotePolicy: 'followers' })
  })

  it('restores stored locked options without overwriting the saved prior values', async () => {
    await seedStorage({
      postOptions: {
        langCode: 'fr',
        visibility: 'private',
        quotePolicy: 'nobody',
        previousVisibility: 'direct',
        previousQuotePolicy: 'followers',
      },
    })
    stubFetch({ ok: true, url: 'https://example.social/@me/1' })
    const wrapper = await mountPostView()

    expect(selectValues(wrapper)).toEqual({ visibility: 'private', quotePolicy: 'nobody' })
    await wrapper.get('.visibility-lock').trigger('click')
    expect(selectValues(wrapper)).toEqual({ visibility: 'direct', quotePolicy: 'followers' })
    await flushPromises()
    expect(await fakeBrowser.storage.local.get('postOptions')).toEqual({
      postOptions: {
        langCode: 'fr',
        visibility: 'direct',
        quotePolicy: 'followers',
        previousVisibility: 'direct',
        previousQuotePolicy: 'followers',
      },
    })
  })
})
