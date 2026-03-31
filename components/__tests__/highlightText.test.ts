import { describe, expect, it } from 'vitest'
import { highlightText } from '../highlightText'

describe('highlightText', () => {
  describe('empty / falsy input', () => {
    it('returns empty string for empty input', () => {
      expect(highlightText('')).toBe('')
    })
  })

  describe('html escaping', () => {
    it('escapes ampersands', () => {
      expect(highlightText('a & b')).toBe('a &amp; b')
    })
    it('escapes less-than', () => {
      expect(highlightText('a < b')).toBe('a &lt; b')
    })
    it('escapes greater-than', () => {
      expect(highlightText('a > b')).toBe('a &gt; b')
    })
    it('prevents script injection via <script>', () => {
      const result = highlightText('<script>alert(1)</script>')
      expect(result).not.toContain('<script>')
      expect(result).toContain('&lt;script&gt;')
    })
    it('prevents img injection', () => {
      const result = highlightText('<img src=x onerror=alert(1)>')
      expect(result).not.toContain('<img')
      expect(result).toContain('&lt;img')
    })
  })

  describe('line breaks', () => {
    it('converts newlines to <br>', () => {
      expect(highlightText('line1\nline2')).toBe('line1<br>line2')
    })
    it('handles multiple newlines', () => {
      expect(highlightText('a\nb\nc')).toBe('a<br>b<br>c')
    })
  })

  describe('url highlighting', () => {
    it('highlights a basic https URL', () => {
      const result = highlightText('visit https://example.com today')
      expect(result).toBe('visit <span class="highlight-url">https://example.com</span> today')
    })
    it('highlights a basic http URL', () => {
      const result = highlightText('visit http://example.com today')
      expect(result).toBe('visit <span class="highlight-url">http://example.com</span> today')
    })
    it('highlights URL with path', () => {
      const result = highlightText('https://example.com/path/to/page')
      expect(result).toContain('<span class="highlight-url">https://example.com/path/to/page</span>')
    })
    it('highlights URL with query parameters including ampersand', () => {
      const result = highlightText('https://example.com?foo=bar&baz=1')
      expect(result).toBe('<span class="highlight-url">https://example.com?foo=bar&amp;baz=1</span>')
    })
    it('strips trailing period from URL', () => {
      const result = highlightText('see https://example.com.')
      expect(result).toContain('<span class="highlight-url">https://example.com</span>')
      expect(result).toContain('.')
    })
    it('strips trailing comma from URL', () => {
      const result = highlightText('see https://example.com,')
      expect(result).toContain('<span class="highlight-url">https://example.com</span>')
    })
    it('strips trailing closing paren from URL not in parens', () => {
      const result = highlightText('https://example.com)')
      expect(result).toContain('<span class="highlight-url">https://example.com</span>')
    })
    it('highlights URL at start of text', () => {
      const result = highlightText('https://example.com is great')
      expect(result).toContain('<span class="highlight-url">https://example.com</span>')
    })
    it('highlights URL at end of text', () => {
      const result = highlightText('visit https://example.com')
      expect(result).toContain('<span class="highlight-url">https://example.com</span>')
    })
    it('highlights multiple URLs', () => {
      const result = highlightText('https://a.com and https://b.com')
      const matches = result.match(/<span class="highlight-url">/g)
      expect(matches).toHaveLength(2)
    })
    it('does not highlight bare text that looks like a domain', () => {
      const result = highlightText('example.com')
      expect(result).not.toContain('highlight-url')
    })
  })

  describe('hashtag highlighting', () => {
    it('highlights a basic ASCII hashtag', () => {
      const result = highlightText('hello #world')
      expect(result).toBe('hello <span class="highlight-hashtag">#world</span>')
    })
    it('highlights hashtag at start of text', () => {
      const result = highlightText('#vue is great')
      expect(result).toContain('<span class="highlight-hashtag">#vue</span>')
    })
    it('highlights hashtag at end of text', () => {
      const result = highlightText('great post #vue')
      expect(result).toContain('<span class="highlight-hashtag">#vue</span>')
    })
    it('highlights hashtag with numbers', () => {
      const result = highlightText('#vue3')
      expect(result).toContain('<span class="highlight-hashtag">#vue3</span>')
    })
    it('highlights hashtag with underscores', () => {
      const result = highlightText('#tag_name')
      expect(result).toContain('<span class="highlight-hashtag">#tag_name</span>')
    })
    it('highlights CJK hashtag', () => {
      const result = highlightText('#台灣')
      expect(result).toContain('<span class="highlight-hashtag">#台灣</span>')
    })
    it('highlights multiple hashtags', () => {
      const result = highlightText('#foo and #bar')
      const matches = result.match(/<span class="highlight-hashtag">/g)
      expect(matches).toHaveLength(2)
    })
    it('does not highlight ## (double hash)', () => {
      const result = highlightText('##test')
      expect(result).not.toContain('highlight-hashtag')
    })
    it('does not highlight tag#test (word directly before hash)', () => {
      const result = highlightText('tag#test')
      expect(result).not.toContain('highlight-hashtag')
    })
    it('does not highlight CJK text directly before hash (測試#test)', () => {
      const result = highlightText('測試#test')
      expect(result).not.toContain('highlight-hashtag')
    })
    it('highlights hashtag after CJK text with space (測試 #test)', () => {
      const result = highlightText('測試 #test')
      expect(result).toContain('<span class="highlight-hashtag">#test</span>')
    })
    it('does not highlight Japanese text directly before hash (テスト#test)', () => {
      const result = highlightText('テスト#test')
      expect(result).not.toContain('highlight-hashtag')
    })
    it('does not highlight Korean text directly before hash (테스트#test)', () => {
      const result = highlightText('테스트#test')
      expect(result).not.toContain('highlight-hashtag')
    })
    it('does not highlight bare # with no word chars', () => {
      const result = highlightText('# not a tag')
      expect(result).not.toContain('highlight-hashtag')
    })
  })

  describe('combined URLs and hashtags', () => {
    it('highlights both URL and hashtag in same text', () => {
      const result = highlightText('check https://example.com #cool')
      expect(result).toContain('<span class="highlight-url">')
      expect(result).toContain('<span class="highlight-hashtag">')
    })
    it('does not double-highlight URL fragment as hashtag', () => {
      // URL with fragment should highlight the whole URL, not the fragment as hashtag
      const result = highlightText('https://example.com#section')
      const hashtagMatches = result.match(/<span class="highlight-hashtag">/g)
      expect(hashtagMatches).toBeNull()
    })
    it('highlights #https as a hashtag (not confused with URL scheme)', () => {
      const result = highlightText('#https is a hashtag')
      expect(result).toContain('<span class="highlight-hashtag">#https</span>')
      expect(result).not.toContain('highlight-url')
    })
    it('highlights URL adjacent to emoji', () => {
      const result = highlightText('🎉 https://example.com 🎉')
      expect(result).toContain('<span class="highlight-url">https://example.com</span>')
    })
    it('does not highlight hashtag directly after emoji (no space)', () => {
      const result = highlightText('🎉#tag')
      expect(result).not.toContain('highlight-hashtag')
    })
    it('highlights hashtag after emoji with space', () => {
      const result = highlightText('🎉 #tag')
      expect(result).toContain('<span class="highlight-hashtag">#tag</span>')
    })
    it('highlights CJK characters mixed with URLs', () => {
      const result = highlightText('訪問 https://example.com 很好')
      expect(result).toContain('<span class="highlight-url">https://example.com</span>')
    })
  })

  describe('url edge cases', () => {
    it('highlights URL with port number', () => {
      const result = highlightText('visit https://example.com:8080/path')
      expect(result).toContain('<span class="highlight-url">https://example.com:8080/path</span>')
    })
    it('highlights URL with fragment', () => {
      const result = highlightText('https://example.com#section is here')
      expect(result).toContain('<span class="highlight-url">https://example.com#section</span>')
    })
  })
})
