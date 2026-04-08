import { describe, expect, it } from 'vitest'
import { findRanges, HASHTAG_REGEX, URL_REGEX } from '../../services/highlightService'

describe('highlighted textarea integration', () => {
  it('url regex matches basic urls', () => {
    const text = 'Visit https://example.com for info'
    const matches = [...text.matchAll(URL_REGEX)]
    expect(matches.length).toBe(1)
    expect(matches[0][0]).toBe('https://example.com')
  })

  it('hashtag regex matches hashtags', () => {
    const text = 'Hello #vue3 and #日本語'
    const matches = [...text.matchAll(HASHTAG_REGEX)]
    expect(matches.length).toBe(2)
    expect(matches[0][0]).toBe('#vue3')
    expect(matches[1][0]).toBe('#日本語')
  })

  it('find ranges returns correct offsets for url', () => {
    const div = document.createElement('div')
    const text = 'Visit https://example.com now'
    div.textContent = text
    const ranges = findRanges(text, URL_REGEX, div)
    expect(ranges.length).toBe(1)
    expect(ranges[0].startOffset).toBe(6)
    expect(ranges[0].endOffset).toBe(6 + 'https://example.com'.length)
  })

  it('url with fragment and hashtag both detected', () => {
    const text = 'https://example.com#section'
    const urlMatches = [...text.matchAll(URL_REGEX)]
    expect(urlMatches.length).toBe(1)
    expect(urlMatches[0][0]).toBe('https://example.com#section')
    // Note: hashtag regex also matches the fragment as a hashtag
    const hashtags = [...text.matchAll(HASHTAG_REGEX)]
    expect(hashtags.length).toBe(1)
    expect(hashtags[0][0]).toBe('#section')
  })

  it('mixed url and hashtag', () => {
    const text = 'Visit https://vuejs.org for #vue3 tips!'
    const urls = [...text.matchAll(URL_REGEX)]
    const tags = [...text.matchAll(HASHTAG_REGEX)]
    expect(urls.length).toBe(1)
    expect(tags.length).toBe(1)
    expect(tags[0][0]).toBe('#vue3')
  })
})
