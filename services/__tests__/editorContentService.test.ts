import { describe, expect, it } from 'vitest'
import { buildTextNodeMap } from '../editorContentService'

describe('buildTextNodeMap', () => {
  it('maps a single text node', () => {
    const div = document.createElement('div')
    div.textContent = 'hello'

    const map = buildTextNodeMap(div)
    expect(map.length).toBe(1)
    expect(map[0]!.start).toBe(0)
    expect(map[0]!.node.textContent).toBe('hello')
  })

  it('maps multiple text nodes with correct offsets', () => {
    const div = document.createElement('div')
    div.appendChild(document.createTextNode('hello'))
    div.appendChild(document.createTextNode('\nworld'))

    const map = buildTextNodeMap(div)
    expect(map.length).toBe(2)
    expect(map[0]!.start).toBe(0)
    expect(map[0]!.node.textContent).toBe('hello')
    expect(map[1]!.start).toBe(5)
    expect(map[1]!.node.textContent).toBe('\nworld')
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
    expect(map[0]!.start).toBe(0)
    expect(map[1]!.start).toBe(6)
  })
})
