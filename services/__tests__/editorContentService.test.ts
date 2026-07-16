import { describe, expect, it } from 'vitest'
import { buildTextNodeMap, isVisibilityToggleShortcut } from '../editorContentService'

describe('buildTextNodeMap', () => {
  it('maps a single text node', () => {
    const div = document.createElement('div')
    div.textContent = 'hello'

    const map = buildTextNodeMap(div)
    expect(map.length).toBe(1)
    expect(map[0].start).toBe(0)
    expect(map[0].node.textContent).toBe('hello')
  })

  it('maps multiple text nodes with correct offsets', () => {
    const div = document.createElement('div')
    div.appendChild(document.createTextNode('hello'))
    div.appendChild(document.createTextNode('\nworld'))

    const map = buildTextNodeMap(div)
    expect(map.length).toBe(2)
    expect(map[0].start).toBe(0)
    expect(map[0].node.textContent).toBe('hello')
    expect(map[1].start).toBe(5)
    expect(map[1].node.textContent).toBe('\nworld')
  })

  it('returns empty map for empty element', () => {
    const div = document.createElement('div')
    const map = buildTextNodeMap(div)
    expect(map).toEqual([])
  })

  it('handles text node split by Enter (browser behavior)', () => {
    // When user presses Enter in plaintext-only, browser may split
    // a single text node into two with \n at the boundary
    const div = document.createElement('div')
    div.appendChild(document.createTextNode('line1\n'))
    div.appendChild(document.createTextNode('line2'))

    const map = buildTextNodeMap(div)
    expect(map.length).toBe(2)
    expect(map[0].start).toBe(0)
    expect(map[1].start).toBe(6)
  })
})

describe('isVisibilityToggleShortcut', () => {
  const baseEvent = {
    altKey: false,
    code: 'KeyL',
    ctrlKey: false,
    isComposing: false,
    metaKey: false,
    repeat: false,
    shiftKey: true,
  }

  it('accepts Ctrl+Shift+L and Command+Shift+L', () => {
    expect(isVisibilityToggleShortcut({ ...baseEvent, ctrlKey: true })).toBe(true)
    expect(isVisibilityToggleShortcut({ ...baseEvent, metaKey: true })).toBe(true)
  })

  it('ignores incomplete or conflicting shortcuts', () => {
    expect(isVisibilityToggleShortcut(baseEvent)).toBe(false)
    expect(isVisibilityToggleShortcut({ ...baseEvent, ctrlKey: true, shiftKey: false })).toBe(false)
    expect(isVisibilityToggleShortcut({ ...baseEvent, ctrlKey: true, altKey: true })).toBe(false)
    expect(isVisibilityToggleShortcut({ ...baseEvent, ctrlKey: true, code: 'KeyK' })).toBe(false)
  })

  it('ignores IME composition and key repeat', () => {
    expect(isVisibilityToggleShortcut({ ...baseEvent, ctrlKey: true, isComposing: true })).toBe(false)
    expect(isVisibilityToggleShortcut({ ...baseEvent, ctrlKey: true, repeat: true })).toBe(false)
  })
})
