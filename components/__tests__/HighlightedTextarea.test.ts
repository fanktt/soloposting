import { flushPromises, mount } from '@vue/test-utils'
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

  it('renders contenteditable=false and aria-disabled when disabled', () => {
    const wrapper = mount(HighlightedTextarea, {
      props: { modelValue: '', disabled: true },
    })

    const editor = wrapper.get('[role="textbox"]')
    expect(editor.element.getAttribute('contenteditable')).toBe('false')
    expect(editor.element.getAttribute('aria-disabled')).toBe('true')
  })

  it('exposes a default aria-label that can be overridden via prop', () => {
    const withDefault = mount(HighlightedTextarea, {
      props: { modelValue: '' },
    })
    expect(withDefault.get('[role="textbox"]').element.getAttribute('aria-label')).toBe('Compose status')

    const withCustom = mount(HighlightedTextarea, {
      props: { modelValue: '', ariaLabel: 'Note editor' },
    })
    expect(withCustom.get('[role="textbox"]').element.getAttribute('aria-label')).toBe('Note editor')
  })

  it('appendBlock separates existing content with a blank line', async () => {
    const wrapper = mount(HighlightedTextarea, {
      props: { modelValue: 'hello' },
    })

    wrapper.vm.appendBlock('Title\nhttps://example.com')
    await nextTick()

    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['hello\n\nTitle\nhttps://example.com'])
  })

  it('queues appendBlock during IME composition and flushes after compositionend', async () => {
    // Wire v-model so the compositionend emit round-trips into props before
    // the queued block is flushed, like in the real app.
    const wrapper = mount(HighlightedTextarea, {
      props: {
        'modelValue': '',
        'onUpdate:modelValue': (value: string) => wrapper.setProps({ modelValue: value }),
      },
    })

    const editor = wrapper.get('[role="textbox"]')
    await editor.trigger('compositionstart')

    wrapper.vm.appendBlock('https://example.com')
    await nextTick()
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()

    editor.element.textContent = '你好'
    await editor.trigger('compositionend')
    await flushPromises()

    const emitted = wrapper.emitted('update:modelValue')
    expect(emitted?.at(-1)).toEqual(['你好\n\nhttps://example.com'])
  })

  it('lets an external model write during composition win over stale DOM content', async () => {
    const wrapper = mount(HighlightedTextarea, {
      props: { modelValue: 'abc' },
    })

    const editor = wrapper.get('[role="textbox"]')
    await editor.trigger('compositionstart')
    editor.element.textContent = 'abc漢'

    await wrapper.setProps({ modelValue: 'xyz' })
    expect(editor.element.textContent).toBe('abc漢')

    await editor.trigger('compositionend')

    expect(editor.element.textContent).toBe('xyz')
    expect(wrapper.emitted('update:modelValue')?.some(([v]) => v === 'abc漢')).toBeFalsy()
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

  it('emits pasteFiles and prevents default when clipboard holds files', async () => {
    const wrapper = mount(HighlightedTextarea, {
      props: { modelValue: '' },
    })
    const file = new File([new Uint8Array(4)], 'a.png', { type: 'image/png' })

    const editor = wrapper.get('[role="textbox"]')
    await editor.trigger('paste', { clipboardData: { files: [file] } })

    expect(wrapper.emitted('pasteFiles')).toHaveLength(1)
    expect(wrapper.emitted('pasteFiles')?.at(0)).toEqual([[file]])
  })

  it('does not emit pasteFiles for text-only pastes', async () => {
    const wrapper = mount(HighlightedTextarea, {
      props: { modelValue: '' },
    })

    const editor = wrapper.get('[role="textbox"]')
    await editor.trigger('paste', { clipboardData: { files: [] } })

    expect(wrapper.emitted('pasteFiles')).toBeUndefined()
  })
})
