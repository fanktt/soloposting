import { describe, it, expect } from 'vitest';
import { stripHtml, matchLanguage } from '../postingService';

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
