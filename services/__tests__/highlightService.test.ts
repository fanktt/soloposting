import { describe, expect, it } from 'vitest'
import { buildTextNodeMap } from '../editorContentService'
import { findHighlightSpans, findMatchSpans, HASHTAG_REGEX, spansToRanges, URL_REGEX } from '../highlightService'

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

  it('excludes trailing angle bracket', () => {
    const text = '<https://example.com>'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches[0][0]).toBe('https://example.com')
  })

  it('excludes trailing double quote', () => {
    const text = '"https://example.com"'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches[0][0]).toBe('https://example.com')
  })

  it('excludes trailing single quote', () => {
    const text = '\'https://example.com\''
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches[0][0]).toBe('https://example.com')
  })

  it('excludes trailing square bracket', () => {
    const text = '[https://example.com]'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches[0][0]).toBe('https://example.com')
  })

  it('excludes trailing curly brace', () => {
    const text = '{https://example.com}'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches[0][0]).toBe('https://example.com')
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

  it('does not match digits-only hashtag (#588)', () => {
    const matches = [...'issue #588 closed'.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(0)
  })

  it('does not match digits-only hashtag at start (#2019)', () => {
    const matches = [...'#2019 already'.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(0)
  })

  it('matches hashtag that starts with digits but has a letter (#3a)', () => {
    const matches = [...'Hello #3a'.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(1)
    expect(matches[0][0]).toBe('#3a')
  })

  it('does not match underscore-only hashtag', () => {
    const matches = [...'Hello #_'.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(0)
  })
})

describe('find_match_spans', () => {
  it('returns empty array when no matches', () => {
    const spans = findMatchSpans('no urls here', URL_REGEX)
    expect(spans).toEqual([])
  })

  it('returns spans for URL matches', () => {
    const spans = findMatchSpans('Visit https://example.com now', URL_REGEX)
    expect(spans).toEqual([{ start: 6, end: 6 + 'https://example.com'.length }])
  })

  it('returns spans for hashtag matches', () => {
    const spans = findMatchSpans('Hello #vue3!', HASHTAG_REGEX)
    expect(spans).toEqual([{ start: 6, end: 6 + '#vue3'.length }])
  })

  it('handles multiple matches', () => {
    const spans = findMatchSpans('https://a.com and https://b.com', URL_REGEX)
    expect(spans.length).toBe(2)
  })

  it('resets lastIndex between calls on a shared regex', () => {
    const first = findMatchSpans('https://a.com', URL_REGEX)
    const second = findMatchSpans('no urls here', URL_REGEX)
    const third = findMatchSpans('https://b.com', URL_REGEX)
    expect(first.length).toBe(1)
    expect(second.length).toBe(0)
    expect(third.length).toBe(1)
  })
})

describe('find_highlight_spans', () => {
  it('returns empty spans for plain text', () => {
    const { url, hashtag } = findHighlightSpans('no urls or tags here')
    expect(url).toEqual([])
    expect(hashtag).toEqual([])
  })

  it('finds both url and hashtag spans', () => {
    const text = 'Visit https://example.com and check #vue3'
    const { url, hashtag } = findHighlightSpans(text)
    const urlStart = text.indexOf('https://')
    const hashtagStart = text.indexOf('#vue3')
    expect(url).toEqual([{ start: urlStart, end: urlStart + 'https://example.com'.length }])
    expect(hashtag).toEqual([{ start: hashtagStart, end: hashtagStart + '#vue3'.length }])
  })

  it('drops a hashtag span that overlaps a URL span (fragment)', () => {
    const text = 'https://example.com/#vue3'
    const { url, hashtag } = findHighlightSpans(text)
    expect(url).toEqual([{ start: 0, end: text.length }])
    expect(hashtag).toEqual([])
  })

  it('still matches a hashtag adjacent to but outside a URL', () => {
    const text = 'https://example.com #vue3'
    const { url, hashtag } = findHighlightSpans(text)
    const hashtagStart = text.indexOf('#vue3')
    expect(url).toEqual([{ start: 0, end: 'https://example.com'.length }])
    expect(hashtag).toEqual([{ start: hashtagStart, end: hashtagStart + '#vue3'.length }])
  })
})

describe('spans_to_ranges', () => {
  it('returns empty array for empty map', () => {
    const ranges = spansToRanges([{ start: 0, end: 4 }], [])
    expect(ranges).toEqual([])
  })

  it('returns empty array when no spans', () => {
    const div = document.createElement('div')
    div.textContent = 'no urls here'
    const map = buildTextNodeMap(div)
    const ranges = spansToRanges([], map)
    expect(ranges).toEqual([])
  })

  it('returns Range objects for URL spans', () => {
    const div = document.createElement('div')
    div.textContent = 'Visit https://example.com now'
    const map = buildTextNodeMap(div)
    const spans = findMatchSpans('Visit https://example.com now', URL_REGEX)
    const ranges = spansToRanges(spans, map)
    expect(ranges.length).toBe(1)
    expect(ranges[0].startOffset).toBe(6)
    expect(ranges[0].endOffset).toBe(6 + 'https://example.com'.length)
  })

  it('returns Range objects for hashtag spans', () => {
    const div = document.createElement('div')
    div.textContent = 'Hello #vue3!'
    const map = buildTextNodeMap(div)
    const spans = findMatchSpans('Hello #vue3!', HASHTAG_REGEX)
    const ranges = spansToRanges(spans, map)
    expect(ranges.length).toBe(1)
    expect(ranges[0].startOffset).toBe(6)
    expect(ranges[0].endOffset).toBe(6 + '#vue3'.length)
  })

  it('handles multiple matches', () => {
    const div = document.createElement('div')
    div.textContent = 'https://a.com and https://b.com'
    const map = buildTextNodeMap(div)
    const spans = findMatchSpans('https://a.com and https://b.com', URL_REGEX)
    const ranges = spansToRanges(spans, map)
    expect(ranges.length).toBe(2)
  })

  it('finds URL in second text node after newline split', () => {
    // Simulates browser splitting text nodes on Enter
    const div = document.createElement('div')
    div.appendChild(document.createTextNode('hello\n'))
    div.appendChild(document.createTextNode('https://example.com'))
    const text = 'hello\nhttps://example.com'
    const map = buildTextNodeMap(div)
    const spans = findMatchSpans(text, URL_REGEX)
    const ranges = spansToRanges(spans, map)
    expect(ranges.length).toBe(1)
    expect(ranges[0].startOffset).toBe(0)
    expect(ranges[0].endOffset).toBe('https://example.com'.length)
  })

  it('finds hashtag in second text node after newline split', () => {
    const div = document.createElement('div')
    div.appendChild(document.createTextNode('hello\n'))
    div.appendChild(document.createTextNode('#vue3'))
    const text = 'hello\n#vue3'
    const map = buildTextNodeMap(div)
    const spans = findMatchSpans(text, HASHTAG_REGEX)
    const ranges = spansToRanges(spans, map)
    expect(ranges.length).toBe(1)
    expect(ranges[0].startOffset).toBe(0)
    expect(ranges[0].endOffset).toBe('#vue3'.length)
  })

  it('handles empty element', () => {
    const div = document.createElement('div')
    const map = buildTextNodeMap(div)
    const ranges = spansToRanges([{ start: 0, end: 4 }], map)
    expect(ranges).toEqual([])
  })

  it('builds the map once and shares it across a mix of url and hashtag spans from a single text node', () => {
    const div = document.createElement('div')
    const text = 'Visit https://example.com and check #vue3'
    div.textContent = text
    const map = buildTextNodeMap(div)
    const { url, hashtag } = findHighlightSpans(text)
    const ranges = spansToRanges([...url, ...hashtag], map)
    expect(ranges.length).toBe(2)
    expect(ranges[0].startOffset).toBe(text.indexOf('https://'))
    expect(ranges[1].startOffset).toBe(text.indexOf('#vue3'))
  })

  it('resolves spans that span across a map built from multiple text nodes', () => {
    const div = document.createElement('div')
    div.appendChild(document.createTextNode('see https://a.com\n'))
    div.appendChild(document.createTextNode('and #tag here'))
    const text = 'see https://a.com\nand #tag here'
    const map = buildTextNodeMap(div)
    const { url, hashtag } = findHighlightSpans(text)
    const ranges = spansToRanges([...url, ...hashtag], map)
    expect(ranges.length).toBe(2)
    expect(ranges[0].startOffset).toBe(4)
    expect(ranges[0].endOffset).toBe(4 + 'https://a.com'.length)
    expect(ranges[1].startOffset).toBe(4)
    expect(ranges[1].endOffset).toBe(4 + '#tag'.length)
  })
})
