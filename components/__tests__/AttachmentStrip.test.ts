import type { Attachment } from '@/composables/useMediaAttachments'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AttachmentStrip from '../AttachmentStrip.vue'

function makeAttachment(overrides: Partial<Attachment> = {}): Attachment {
  return {
    localId: 1,
    file: new File([new Uint8Array(4)], 'a.png', { type: 'image/png' }),
    previewUrl: 'blob:mock-1',
    status: 'pending',
    alt: '',
    ...overrides,
  }
}

function mountStrip(attachments: Attachment[]) {
  return mount(AttachmentStrip, {
    props: { attachments, descriptionLimit: 1500 },
  })
}

describe('attachment strip', () => {
  it('renders one thumbnail per attachment', () => {
    const wrapper = mountStrip([makeAttachment(), makeAttachment({ localId: 2, previewUrl: 'blob:mock-2' })])
    expect(wrapper.findAll('.thumb')).toHaveLength(2)
  })

  it('shows a warning badge when alt is missing and none when filled', () => {
    const wrapper = mountStrip([
      makeAttachment(),
      makeAttachment({ localId: 2, alt: 'described' }),
    ])
    const thumbs = wrapper.findAll('.thumb')
    expect(thumbs[0]!.find('.badge.warn').exists()).toBe(true)
    expect(thumbs[1]!.find('.badge').exists()).toBe(false)
  })

  it('shows uploaded and uploading badges by status', () => {
    const wrapper = mountStrip([
      makeAttachment({ alt: 'x', status: 'uploaded' }),
      makeAttachment({ localId: 2, alt: 'x', status: 'uploading' }),
    ])
    const thumbs = wrapper.findAll('.thumb')
    expect(thumbs[0]!.find('.badge.done').exists()).toBe(true)
    expect(thumbs[1]!.find('.badge.spinner').exists()).toBe(true)
  })

  it('expands the alt editor on thumbnail click and emits updateAlt on input', async () => {
    const wrapper = mountStrip([makeAttachment()])
    expect(wrapper.find('.alt-input').exists()).toBe(false)

    await wrapper.get('.thumb').trigger('click')
    const input = wrapper.get('.alt-input')
    await input.setValue('a red square')

    expect(wrapper.emitted('updateAlt')?.at(-1)).toEqual([1, 'a red square'])
  })

  it('emits removeAttachment from the expanded editor', async () => {
    const wrapper = mountStrip([makeAttachment()])
    await wrapper.get('.thumb').trigger('click')
    await wrapper.get('.btn-remove').trigger('click')

    expect(wrapper.emitted('removeAttachment')).toEqual([[1]])
  })

  it('shows the attachment error in the expanded editor', async () => {
    const wrapper = mountStrip([makeAttachment({ status: 'error', error: 'Too large' })])
    await wrapper.get('.thumb').trigger('click')
    expect(wrapper.get('.attach-error').text()).toBe('Too large')
  })

  it('marks an empty alt text as invalid when validation is shown', async () => {
    const wrapper = mount(AttachmentStrip, {
      props: {
        attachments: [makeAttachment()],
        descriptionLimit: 1500,
        showAltValidation: true,
      },
    })
    await wrapper.get('.thumb').trigger('click')

    const input = wrapper.get('.alt-input')
    expect(input.classes()).toContain('invalid')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(wrapper.get('.alt-required').text()).toBe('Alt text is required.')
  })

  it('collapse() closes the editor', async () => {
    const wrapper = mountStrip([makeAttachment()])
    await wrapper.get('.thumb').trigger('click')
    expect(wrapper.find('.alt-input').exists()).toBe(true)

    wrapper.vm.collapse()
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.alt-input').exists()).toBe(false)
  })

  it('expand() opens the editor and emits toggled', async () => {
    const wrapper = mountStrip([makeAttachment()])
    wrapper.vm.expand(1)
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.alt-input').exists()).toBe(true)
    expect(wrapper.emitted('toggled')?.at(-1)).toEqual([true])
  })
})
