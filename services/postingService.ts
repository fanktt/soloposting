// ── Pure utility functions ──────────────────────────────────────────────────

export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchLanguage(
  browserLang: string,
  supported: readonly { code: string }[],
): string {
  const lang = browserLang.toLowerCase();
  // Exact match (case-insensitive)
  const exact = supported.find(l => l.code.toLowerCase() === lang);
  if (exact) return exact.code;
  // Prefix match: 'en-US' → 'en'
  const prefix = lang.split('-')[0];
  const prefixMatch = supported.find(l => l.code.toLowerCase() === prefix);
  if (prefixMatch) return prefixMatch.code;
  return 'en';
}
