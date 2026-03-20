import { describe, it, expect, vi, afterEach } from 'vitest';
import { stripHtml, matchLanguage, fetchCharLimit } from '../postingService';

describe('stripHtml', () => {
  it('removes HTML tags', () => {
    expect(stripHtml('<p>Hello world</p>')).toBe('Hello world');
  });
  it('collapses tags and extra spaces', () => {
    expect(stripHtml('<p>Hello</p> <p>world</p>')).toBe('Hello world');
  });
  it('decodes common HTML entities', () => {
    expect(stripHtml('&amp; &lt; &gt; &quot; &#39;')).toBe("& < > \" '");
  });
  it('handles empty string', () => {
    expect(stripHtml('')).toBe('');
  });
  it('handles plain text without tags', () => {
    expect(stripHtml('Hello world')).toBe('Hello world');
  });
});

describe('matchLanguage', () => {
  const langs = [
    { code: 'en' },
    { code: 'fr' },
    { code: 'zh-TW' },
    { code: 'zh-CN' },
  ];

  it('returns exact match', () => {
    expect(matchLanguage('fr', langs)).toBe('fr');
  });
  it('matches case-insensitively', () => {
    expect(matchLanguage('ZH-TW', langs)).toBe('zh-TW');
  });
  it('matches zh-TW exactly', () => {
    expect(matchLanguage('zh-TW', langs)).toBe('zh-TW');
  });
  it('falls back to prefix match for regional codes', () => {
    expect(matchLanguage('en-US', langs)).toBe('en');
  });
  it('returns en for unknown language', () => {
    expect(matchLanguage('xx', langs)).toBe('en');
  });
  it('returns en when language list is empty', () => {
    expect(matchLanguage('fr', [])).toBe('en');
  });
});

describe('fetchCharLimit', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns max_characters from v2 API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ configuration: { statuses: { max_characters: 1000 } } }),
    }));
    expect(await fetchCharLimit('mastodon.social')).toBe(1000);
  });

  it('falls back to v1 max_toot_chars when v2 has no value', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({}) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ max_toot_chars: 777 }) }),
    );
    expect(await fetchCharLimit('mastodon.social')).toBe(777);
  });

  it('returns 500 when both APIs return no usable value', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }));
    expect(await fetchCharLimit('mastodon.social')).toBe(500);
  });

  it('returns 500 when v2 and v1 both return non-ok', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    expect(await fetchCharLimit('mastodon.social')).toBe(500);
  });

  it('returns 500 when fetch throws', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network error')));
    expect(await fetchCharLimit('mastodon.social')).toBe(500);
  });

  it('ignores zero value from API and falls back to 500', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ configuration: { statuses: { max_characters: 0 } } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ max_toot_chars: 0 }) }),
    );
    expect(await fetchCharLimit('mastodon.social')).toBe(500);
  });

  it('uses instance url in the request', async () => {
    const mockFetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ configuration: { statuses: { max_characters: 500 } } }) });
    vi.stubGlobal('fetch', mockFetch);
    await fetchCharLimit('example.social');
    expect(mockFetch.mock.calls[0][0]).toContain('example.social');
  });
});
