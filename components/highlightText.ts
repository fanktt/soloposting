// Regex patterns at module scope (ESLint e18e/prefer-static-regex)
// URL: Must NOT be immediately preceded by alphanumeric (allows punctuation like "url:")
const URL_REGEX = /(?<![a-z\d])(https?:\/\/[^\s<]+)(?<![.,;:!?)])/gi
// Hashtag: Must be preceded by whitespace or start-of-string (covers CJK and all scripts)
const HASHTAG_REGEX = /(?<!\S)(#[\w\u4E00-\u9FA5]+)/g
const RE_AMP = /&/g
const RE_LT = /</g
const RE_GT = />/g
const RE_NEWLINE = /\n/g

export function highlightText(text: string): string {
  if (!text)
    return ''
  return text
    .replace(RE_AMP, '&amp;')
    .replace(RE_LT, '&lt;')
    .replace(RE_GT, '&gt;')
    .replace(URL_REGEX, '<span class="highlight-url">$&</span>')
    .replace(HASHTAG_REGEX, '<span class="highlight-hashtag">$&</span>')
    .replace(RE_NEWLINE, '<br>')
}
