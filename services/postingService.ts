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

// ── Types ───────────────────────────────────────────────────────────────────

export interface MastodonStatus {
  url: string;
  content: string; // HTML — strip before display
  in_reply_to_id: string | null;
}

export interface PostParams {
  text: string;
  language: string;
  visibility: 'public' | 'unlisted' | 'private' | 'direct';
  quotePolicy: 'anyone' | 'followers' | 'nobody';
  accessToken: string;
  instanceUrl: string;
}

// ── Constants ────────────────────────────────────────────────────────────────

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'es', label: 'Spanish' },
  { code: 'ja', label: 'Japanese' },
  { code: 'zh-CN', label: 'Chinese (Simplified)' },
  { code: 'zh-TW', label: 'Chinese (Traditional)' },
  { code: 'zh-HK', label: 'Chinese (Hong Kong)' },
  { code: 'zh-SG', label: 'Chinese (Singapore)' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'ar', label: 'Arabic' },
  { code: 'ko', label: 'Korean' },
  { code: 'it', label: 'Italian' },
  { code: 'ru', label: 'Russian' },
] as const;

export const VISIBILITY_OPTIONS = [
  { value: 'public' as const, label: 'Public', icon: '🌍' },
  { value: 'unlisted' as const, label: 'Unlisted', icon: '🔓' },
  { value: 'private' as const, label: 'Followers', icon: '🔒' },
  { value: 'direct' as const, label: 'Direct', icon: '✉️' },
] as const;

export const QUOTE_OPTIONS = [
  { value: 'anyone' as const, label: 'Anyone', icon: '💬' },
  { value: 'followers' as const, label: 'Followers', icon: '👥' },
  { value: 'nobody' as const, label: 'Nobody', icon: '🚫' },
] as const;

export function defaultLanguage(): string {
  const browserLang = (typeof navigator !== 'undefined' ? navigator.language : null) ?? 'en';
  return matchLanguage(browserLang, SUPPORTED_LANGUAGES);
}

// ── API functions ────────────────────────────────────────────────────────────

// NOTE: Verify the exact quote-policy parameter name and accepted values at:
// https://docs.joinmastodon.org/methods/statuses/#create
// This is a Mastodon 4.3+ feature. The name below is a best-guess placeholder.
const QUOTE_POLICY_PARAM = 'allow_quote';

const QUOTE_API_VALUES: Record<PostParams['quotePolicy'], string> = {
  anyone: 'public',
  followers: 'followers',
  nobody: 'none',
};

export async function fetchCharLimit(instanceUrl: string): Promise<number> {
  const DEFAULT = 500;
  try {
    // Try v2 first (Mastodon 3.5+)
    const res = await fetch(`https://${instanceUrl}/api/v2/instance`);
    if (res.ok) {
      const data = await res.json();
      const limit = data?.configuration?.statuses?.max_characters;
      if (typeof limit === 'number' && limit > 0) return limit;
    }
    // Fall back to v1
    const res1 = await fetch(`https://${instanceUrl}/api/v1/instance`);
    if (res1.ok) {
      const data = await res1.json();
      const limit = data?.max_toot_chars;
      if (typeof limit === 'number' && limit > 0) return limit;
    }
  } catch { /* ignore */ }
  return DEFAULT;
}

export async function postStatus(params: PostParams): Promise<MastodonStatus> {
  const { text, language, visibility, quotePolicy, accessToken, instanceUrl } = params;

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${accessToken}`,
  };

  const bodyWithQuote = {
    status: text,
    language,
    visibility,
    [QUOTE_POLICY_PARAM]: QUOTE_API_VALUES[quotePolicy],
  };

  // First attempt: include quote-policy field
  let res = await fetch(`https://${instanceUrl}/api/v1/statuses`, {
    method: 'POST',
    headers,
    body: JSON.stringify(bodyWithQuote),
  });

  if (!res.ok) {
    // Retry without quote-policy (instance may not support Mastodon 4.3+)
    const { [QUOTE_POLICY_PARAM]: _removed, ...bodyWithoutQuote } = bodyWithQuote;
    res = await fetch(`https://${instanceUrl}/api/v1/statuses`, {
      method: 'POST',
      headers,
      body: JSON.stringify(bodyWithoutQuote),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({})) as { error?: string };
      throw new Error(data.error ?? 'Something went wrong. Please try again.');
    }
  }

  return res.json() as Promise<MastodonStatus>;
}

export async function fetchRecentStatuses(
  accountId: string,
  accessToken: string,
  instanceUrl: string,
): Promise<MastodonStatus[]> {
  try {
    const res = await fetch(
      `https://${instanceUrl}/api/v1/accounts/${accountId}/statuses?limit=5&exclude_replies=true`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    if (!res.ok) return [];
    return res.json() as Promise<MastodonStatus[]>;
  } catch {
    return [];
  }
}
