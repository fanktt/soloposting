import { describe, expect, it } from 'vitest'
import { buildTextNodeMap } from '../editorContentService'
import { findHighlightSpans, spansToRanges } from '../highlightService'

function urls(text: string): string[] {
  return findHighlightSpans(text).url.map(span => text.slice(span.start, span.end))
}

function hashtags(text: string): string[] {
  return findHighlightSpans(text).hashtag.map(span => text.slice(span.start, span.end))
}

describe('url_regex', () => {
  it('matches https://example.com', () => {
    const matches = urls('Check https://example.com out')
    expect(matches.length).toBe(1)
    expect(matches[0]).toBe('https://example.com')
  })

  it('matches http:// URLs', () => {
    const matches = urls('Visit http://example.com')
    expect(matches.length).toBe(1)
    expect(matches[0]).toBe('http://example.com')
  })

  it('excludes trailing delimiters', () => {
    const cases = [
      'https://example.com.',
      'https://example.com,',
      'https://example.com;)',
      '<https://example.com>',
      '"https://example.com"',
      '\'https://example.com\'',
      '[https://example.com]',
      '{https://example.com}',
    ]

    for (const text of cases)
      expect(urls(text)[0]).toBe('https://example.com')
  })

  it('includes URL query, fragment, and port syntax', () => {
    const cases = [
      'https://example.com?foo=bar',
      'https://example.com#section',
      'https://example.com:8080',
    ]

    for (const url of cases)
      expect(urls(`Visit ${url}`)[0]).toBe(url)
  })

  it('matches multiple URLs', () => {
    const text = 'See https://a.com and https://b.com'
    const matches = urls(text)
    expect(matches.length).toBe(2)
  })
})

describe('hashtag_regex', () => {
  it('matches #vue3', () => {
    const matches = hashtags('Hello #vue3')
    expect(matches.length).toBe(1)
    expect(matches[0]).toBe('#vue3')
  })

  it('does not match # followed by space', () => {
    const matches = hashtags('Hello # world')
    expect(matches.length).toBe(0)
  })

  it('matches second # in ##test', () => {
    const matches = hashtags('##test')
    expect(matches.length).toBe(1)
    expect(matches[0]).toBe('#test')
  })

  it('matches underscore hashtag', () => {
    const matches = hashtags('Hello #my_tag')
    expect(matches.length).toBe(1)
    expect(matches[0]).toBe('#my_tag')
  })

  it('does not match # preceded by word char (Clear#Clear)', () => {
    const matches = hashtags('Clear#Clear')
    expect(matches.length).toBe(0)
  })

  it('matches hashtags at valid text boundaries', () => {
    const cases: Array<[string, string]> = [
      ['Hello #vue3', '#vue3'],
      ['#hello world', '#hello'],
      ['hello\n#world', '#world'],
    ]

    for (const [text, expected] of cases)
      expect(hashtags(text)[0]).toBe(expected)
  })

  it('does not match digits-only hashtag (#588)', () => {
    const matches = hashtags('issue #588 closed')
    expect(matches.length).toBe(0)
  })

  it('matches hashtag that starts with digits but has a letter (#3a)', () => {
    const matches = hashtags('Hello #3a')
    expect(matches.length).toBe(1)
    expect(matches[0]).toBe('#3a')
  })

  it('matches complete Unicode hashtags', () => {
    const matches = hashtags('#café #россия #العربية #日本語')
    expect(matches).toEqual(['#café', '#россия', '#العربية', '#日本語'])
  })

  it('keeps decomposed accents in the hashtag', () => {
    const decomposed = '#cafe\u0301'
    const matches = hashtags(decomposed)
    expect(matches[0]).toBe(decomposed)
  })

  it('does not match # preceded by a Unicode letter', () => {
    const matches = hashtags('é#test ж#test 測試#測試')
    expect(matches.length).toBe(0)
  })

  it('does not match underscore-only hashtag', () => {
    const matches = hashtags('Hello #_')
    expect(matches.length).toBe(0)
  })
})

describe('find_highlight_spans url', () => {
  it('returns empty array when no matches', () => {
    const spans = findHighlightSpans('no urls here').url
    expect(spans).toEqual([])
  })

  it('returns spans for URL matches', () => {
    const spans = findHighlightSpans('Visit https://example.com now').url
    expect(spans).toEqual([{ start: 6, end: 6 + 'https://example.com'.length }])
  })

  it('handles multiple matches', () => {
    const spans = findHighlightSpans('https://a.com and https://b.com').url
    expect(spans.length).toBe(2)
  })

  it('resets lastIndex between calls on a shared regex', () => {
    const first = findHighlightSpans('https://a.com').url
    const second = findHighlightSpans('no urls here').url
    const third = findHighlightSpans('https://b.com').url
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
    const spans = findHighlightSpans('Visit https://example.com now').url
    const ranges = spansToRanges(spans, map)
    expect(ranges.length).toBe(1)
    expect(ranges[0]!.startOffset).toBe(6)
    expect(ranges[0]!.endOffset).toBe(6 + 'https://example.com'.length)
  })

  it('handles multiple matches', () => {
    const div = document.createElement('div')
    div.textContent = 'https://a.com and https://b.com'
    const map = buildTextNodeMap(div)
    const spans = findHighlightSpans('https://a.com and https://b.com').url
    const ranges = spansToRanges(spans, map)
    expect(ranges.length).toBe(2)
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
    expect(ranges[0]!.startOffset).toBe(4)
    expect(ranges[0]!.endOffset).toBe(4 + 'https://a.com'.length)
    expect(ranges[1]!.startOffset).toBe(4)
    expect(ranges[1]!.endOffset).toBe(4 + '#tag'.length)
  })
})
