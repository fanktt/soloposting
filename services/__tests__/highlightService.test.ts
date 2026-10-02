import { describe, expect, it } from 'vitest'
import { findHighlightRanges } from '../highlightService'

function highlight(text: string, nodes: string[] = [text]) {
  const div = document.createElement('div')
  for (const node of nodes)
    div.appendChild(document.createTextNode(node))
  return findHighlightRanges(div, text)
}

function urls(text: string): string[] {
  return highlight(text).url.map(range => range.toString())
}

function hashtags(text: string): string[] {
  return highlight(text).hashtag.map(range => range.toString())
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

describe('url matches', () => {
  it('returns no ranges when there are no matches', () => {
    expect(urls('no urls here')).toEqual([])
  })

  it('returns a range at the URL offsets', () => {
    const [range] = highlight('Visit https://example.com now').url
    expect(range!.startOffset).toBe(6)
    expect(range!.endOffset).toBe(6 + 'https://example.com'.length)
  })

  it('handles multiple matches', () => {
    expect(urls('https://a.com and https://b.com')).toEqual(['https://a.com', 'https://b.com'])
  })

  it('resets lastIndex between calls on a shared regex', () => {
    expect(urls('https://a.com')).toHaveLength(1)
    expect(urls('no urls here')).toHaveLength(0)
    expect(urls('https://b.com')).toHaveLength(1)
  })
})

describe('findHighlightRanges', () => {
  it('returns no ranges for plain text', () => {
    expect(highlight('no urls or tags here')).toEqual({ url: [], hashtag: [] })
  })

  it('finds both url and hashtag ranges', () => {
    const text = 'Visit https://example.com and check #vue3'
    expect(urls(text)).toEqual(['https://example.com'])
    expect(hashtags(text)).toEqual(['#vue3'])
  })

  it('drops a hashtag that overlaps a URL (fragment)', () => {
    const text = 'https://example.com/#vue3'
    expect(urls(text)).toEqual([text])
    expect(hashtags(text)).toEqual([])
  })

  it('still matches a hashtag adjacent to but outside a URL', () => {
    const text = 'https://example.com #vue3'
    expect(urls(text)).toEqual(['https://example.com'])
    expect(hashtags(text)).toEqual(['#vue3'])
  })

  it('returns no ranges when the element has no text nodes', () => {
    expect(highlight('https://a.com', [])).toEqual({ url: [], hashtag: [] })
  })

  it('maps offsets into the right node when the browser splits text on Enter', () => {
    const text = 'see https://a.com\nand #tag here'
    const { url, hashtag } = highlight(text, ['see https://a.com\n', 'and #tag here'])
    expect(url[0]!.startContainer.textContent).toBe('see https://a.com\n')
    expect(url[0]!.startOffset).toBe(4)
    expect(url[0]!.endOffset).toBe(4 + 'https://a.com'.length)
    expect(hashtag[0]!.startContainer.textContent).toBe('and #tag here')
    expect(hashtag[0]!.startOffset).toBe(4)
    expect(hashtag[0]!.endOffset).toBe(4 + '#tag'.length)
  })

  it('builds a range that crosses text nodes', () => {
    const [range] = highlight('see https://a.com now', ['see https://a.', 'com now']).url
    expect(range!.toString()).toBe('https://a.com')
    expect(range!.startContainer).not.toBe(range!.endContainer)
  })
})
