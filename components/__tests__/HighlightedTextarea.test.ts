import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import HighlightedTextarea from '../HighlightedTextarea.vue'

const highlightSet = vi.fn()
const highlightClear = vi.fn()

class HighlightMock {
  ranges: Range[]

  constructor(...ranges: Range[]) {
    this.ranges = ranges
  }
}

describe('highlighted textarea', () => {
  beforeEach(() => {
    highlightSet.mockReset()
    highlightClear.mockReset()
    vi.stubGlobal('Highlight', HighlightMock)
    vi.stubGlobal('CSS', {
      highlights: {
        set: highlightSet,
        clear: highlightClear,
      },
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('emits text content from the editor DOM on input', async () => {
    const wrapper = mount(HighlightedTextarea, {
      props: { modelValue: '' },
    })

    const editor = wrapper.get('[role="textbox"]')
    editor.element.textContent = 'hello\nhttps://example.com\n#vue3'
    await editor.trigger('input')

    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['hello\nhttps://example.com\n#vue3'])
  })

  it('renders external multiline model values into editor textContent', async () => {
    const wrapper = mount(HighlightedTextarea, {
      props: { modelValue: 'hello\n#vue3\n' },
    })

    const editor = wrapper.get('[role="textbox"]')
    expect(editor.element.textContent).toBe('hello\n#vue3\n')
  })

  it('sets contenteditable to plaintext-only', () => {
    const wrapper = mount(HighlightedTextarea, {
      props: { modelValue: '' },
    })

    const editor = wrapper.get('[role="textbox"]')
    expect(editor.element.getAttribute('contenteditable')).toBe('plaintext-only')
  })

  it('reapplies url and hashtag highlights after prop changes', async () => {
    const wrapper = mount(HighlightedTextarea, {
      props: { modelValue: '' },
    })

    highlightSet.mockClear()

    await wrapper.setProps({
      modelValue: 'hello\nhttps://example.com\n#vue3',
    })
    await nextTick()

    expect(highlightSet).toHaveBeenCalledTimes(2)
    expect(highlightSet).toHaveBeenNthCalledWith(1, 'highlight-url', expect.any(HighlightMock))
    expect(highlightSet).toHaveBeenNthCalledWith(2, 'highlight-hashtag', expect.any(HighlightMock))
  })
})
