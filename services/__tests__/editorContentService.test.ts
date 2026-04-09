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

  it('treats lone br as empty text', () => {
    const div = document.createElement('div')
    div.innerHTML = '<br>'

    expect(editorTextFromElement(div)).toBe('')
  })

  it('treats empty editor as empty text', () => {
    const div = document.createElement('div')
    div.innerHTML = ''

    expect(editorTextFromElement(div)).toBe('')
  })

  it('ignores Firefox moz-br placeholder', () => {
    const div = document.createElement('div')
    div.innerHTML = 'hello<br type="_moz">'

    expect(editorTextFromElement(div)).toBe('hello')
  })

  it('ignores Firefox moz-br placeholder at start of new line', () => {
    const div = document.createElement('div')
    div.innerHTML = 'hello<br><br type="_moz">world'

    expect(editorTextFromElement(div)).toBe('hello\nworld')
  })
})
