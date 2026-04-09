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
    expect(highlightSet).toHaveBeenNthCalledWith(1, 'highlight-url-display', expect.any(HighlightMock))
    expect(highlightSet).toHaveBeenNthCalledWith(2, 'highlight-hashtag-display', expect.any(HighlightMock))
  })

  it('uses display highlight names by default and editing names while focused', async () => {
    const wrapper = mount(HighlightedTextarea, {
      props: { modelValue: 'hello https://example.com #vue3' },
    })

    highlightSet.mockClear()

    const editor = wrapper.get('[role="textbox"]')
    await editor.trigger('focus')
    await nextTick()

    expect(highlightSet).toHaveBeenNthCalledWith(1, 'highlight-url-editing', expect.any(HighlightMock))
    expect(highlightSet).toHaveBeenNthCalledWith(2, 'highlight-hashtag-editing', expect.any(HighlightMock))

    highlightSet.mockClear()

    await editor.trigger('blur')
    await nextTick()

    expect(highlightSet).toHaveBeenNthCalledWith(1, 'highlight-url-display', expect.any(HighlightMock))
    expect(highlightSet).toHaveBeenNthCalledWith(2, 'highlight-hashtag-display', expect.any(HighlightMock))
  })

  it('preserves parent focus and blur listeners while toggling highlight mode', async () => {
    const onFocus = vi.fn()
    const onBlur = vi.fn()

    const wrapper = mount(HighlightedTextarea, {
      props: { modelValue: 'https://example.com #vue3' },
      attrs: {
        onFocus,
        onBlur,
      },
    })

    const editor = wrapper.get('[role="textbox"]')
    await editor.trigger('focus')
    await editor.trigger('blur')

    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(onBlur).toHaveBeenCalledTimes(1)
  })
})
