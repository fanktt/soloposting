import { describe, expect, it } from 'vitest'
import { findRanges, HASHTAG_REGEX, URL_REGEX } from '../highlightService'

function createEditorWithHtml(html: string): HTMLElement {
  const div = document.createElement('div')
  div.innerHTML = html
  return div
}

describe('url_regex', () => {
  it('matches https://example.com', () => {
    const matches = [...'Check https://example.com out'.matchAll(URL_REGEX)]
    expect(matches.length).toBe(1)
    expect(matches[0][0]).toBe('https://example.com')
  })

  it('matches http:// URLs', () => {
    const matches = [...'Visit http://example.com'.matchAll(URL_REGEX)]
    expect(matches.length).toBe(1)
    expect(matches[0][0]).toBe('http://example.com')
  })

  it('excludes trailing punctuation', () => {
    const text = 'See https://example.com.'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches[0][0]).toBe('https://example.com')
  })

  it('excludes trailing comma', () => {
    const text = 'See https://example.com,'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches[0][0]).toBe('https://example.com')
  })

  it('excludes trailing semicolon colon paren', () => {
    const text = 'See https://example.com;)'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches[0][0]).toBe('https://example.com')
  })

  it('includes query parameters', () => {
    const text = 'Visit https://example.com?foo=bar'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches[0][0]).toBe('https://example.com?foo=bar')
  })

  it('includes URL fragments', () => {
    const text = 'Visit https://example.com#section'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches[0][0]).toBe('https://example.com#section')
  })

  it('includes ports', () => {
    const text = 'Visit https://example.com:8080'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches[0][0]).toBe('https://example.com:8080')
  })

  it('matches multiple URLs', () => {
    const text = 'See https://a.com and https://b.com'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches.length).toBe(2)
  })
})

describe('hashtag_regex', () => {
  it('matches #vue3', () => {
    const matches = [...'Hello #vue3'.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(1)
    expect(matches[0][0]).toBe('#vue3')
  })

  it('matches CJK hashtag', () => {
    const matches = [...'Hello #日本語'.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(1)
    expect(matches[0][0]).toBe('#日本語')
  })

  it('does not match # followed by space', () => {
    const matches = [...'Hello # world'.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(0)
  })

  it('matches second # in ##test', () => {
    const matches = [...'##test'.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(1)
    expect(matches[0][0]).toBe('#test')
  })

  it('matches underscore hashtag', () => {
    const matches = [...'Hello #my_tag'.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(1)
    expect(matches[0][0]).toBe('#my_tag')
  })

  it('does not match # preceded by word char (Clear#Clear)', () => {
    const matches = [...'Clear#Clear'.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(0)
  })

  it('does not match # preceded by CJK word (測試#測試)', () => {
    const matches = [...'測試#測試'.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(0)
  })

  it('matches valid hashtag after space', () => {
    const matches = [...'Hello #vue3 and #typescript'.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(2)
    expect(matches[0][0]).toBe('#vue3')
    expect(matches[1][0]).toBe('#typescript')
  })

  it('matches hashtag at start of string', () => {
    const matches = [...'#hello world'.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(1)
    expect(matches[0][0]).toBe('#hello')
  })

  it('matches hashtag after newline', () => {
    const matches = [...'hello\n#world'.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(1)
    expect(matches[0][0]).toBe('#world')
  })
})

describe('find_ranges', () => {
  it('returns empty array for empty element', () => {
    const ranges = findRanges('', URL_REGEX, null)
    expect(ranges).toEqual([])
  })

  it('returns empty array when no matches', () => {
    const div = document.createElement('div')
    div.textContent = 'no urls here'
    const ranges = findRanges('no urls here', URL_REGEX, div)
    expect(ranges).toEqual([])
  })

  it('returns Range objects for URL matches', () => {
    const div = document.createElement('div')
    div.textContent = 'Visit https://example.com now'
    const ranges = findRanges('Visit https://example.com now', URL_REGEX, div)
    expect(ranges.length).toBe(1)
    const _textNode = div.firstChild as Text
    expect(ranges[0].startOffset).toBe(6)
    expect(ranges[0].endOffset).toBe(6 + 'https://example.com'.length)
  })

  it('returns Range objects for hashtag matches', () => {
    const div = document.createElement('div')
    div.textContent = 'Hello #vue3!'
    const ranges = findRanges('Hello #vue3!', HASHTAG_REGEX, div)
    expect(ranges.length).toBe(1)
    expect(ranges[0].startOffset).toBe(6)
    expect(ranges[0].endOffset).toBe(6 + '#vue3'.length)
  })

  it('handles multiple matches', () => {
    const div = document.createElement('div')
    div.textContent = 'https://a.com and https://b.com'
    const ranges = findRanges('https://a.com and https://b.com', URL_REGEX, div)
    expect(ranges.length).toBe(2)
  })

  it('finds URL across br elements', () => {
    const div = createEditorWithHtml('hello<br>https://example.com')
    const text = 'hello\nhttps://example.com'
    const ranges = findRanges(text, URL_REGEX, div)
    expect(ranges.length).toBe(1)
    expect(ranges[0].startOffset).toBe(0)
    expect(ranges[0].endOffset).toBe('https://example.com'.length)
  })

  it('finds hashtag in second text node after br', () => {
    const div = createEditorWithHtml('hello<br>#vue3')
    const text = 'hello\n#vue3'
    const ranges = findRanges(text, HASHTAG_REGEX, div)
    expect(ranges.length).toBe(1)
    expect(ranges[0].startOffset).toBe(0)
    expect(ranges[0].endOffset).toBe('#vue3'.length)
  })

  it('finds hashtag in second block after div wrappers', () => {
    const div = createEditorWithHtml('<div>hello</div><div>#vue3</div>')
    const text = 'hello\n#vue3'
    const ranges = findRanges(text, HASHTAG_REGEX, div)
    expect(ranges.length).toBe(1)
    expect(ranges[0].startOffset).toBe(0)
    expect(ranges[0].endOffset).toBe('#vue3'.length)
  })

  it('handles empty element', () => {
    const div = document.createElement('div')
    const ranges = findRanges('', URL_REGEX, div)
    expect(ranges).toEqual([])
  })
})
