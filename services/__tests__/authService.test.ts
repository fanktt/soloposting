import { describe, it, expect } from 'vitest';
import { normalizeInstanceUrl } from '../authService';

describe('normalizeInstanceUrl', () => {
  it('strips https scheme', () => {
    expect(normalizeInstanceUrl('https://mastodon.social')).toBe('mastodon.social');
  });
  it('strips http scheme', () => {
    expect(normalizeInstanceUrl('http://mastodon.social')).toBe('mastodon.social');
  });
  it('strips trailing slash', () => {
    expect(normalizeInstanceUrl('mastodon.social/')).toBe('mastodon.social');
  });
  it('handles https with trailing slash', () => {
    expect(normalizeInstanceUrl('https://mastodon.social/')).toBe('mastodon.social');
  });
  it('passes through a clean url unchanged', () => {
    expect(normalizeInstanceUrl('mastodon.social')).toBe('mastodon.social');
  });
  it('strips multiple trailing slashes', () => {
    expect(normalizeInstanceUrl('mastodon.social///')).toBe('mastodon.social');
  });
});
