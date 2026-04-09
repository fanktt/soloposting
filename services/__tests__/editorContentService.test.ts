import { describe, expect, it } from 'vitest'
import { editorHtmlFromText, editorTextFromElement } from '../editorContentService'

describe('editor content service', () => {
  it('preserves a real trailing newline when reading editor content', () => {
    const div = document.createElement('div')
    div.innerHTML = 'hello<br>'

    expect(editorTextFromElement(div)).toBe('hello\n')
  })

  it('reads block-wrapped lines with a single separator', () => {
    const div = document.createElement('div')
    div.innerHTML = '<div>hello</div><div>world</div>'

    expect(editorTextFromElement(div)).toBe('hello\nworld')
  })

  it('renders text with trailing newline back to editor html', () => {
    expect(editorHtmlFromText('hello\n')).toBe('hello<br>')
  })
})
