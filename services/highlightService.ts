import type { buildTextNodeMap } from './editorContentService'

export const URL_REGEX = /https?:\/\/[^\s<]+(?<![.,;:!?)>"'\]}])/g
// Mastodon/Twitter rule: hashtag must contain at least one letter (not digits-only).
// See mastodon/mastodon app/models/tag.rb HASHTAG_NAME_PAT (requires [[:alpha:]]).
export const HASHTAG_REGEX = /(?<![\w\u4E00-\u9FFF])#[\w\u4E00-\u9FFF]*[A-Za-z\u4E00-\u9FFF][\w\u4E00-\u9FFF]*/g

export interface Span {
  start: number
  end: number
}

function overlapsAny(span: Span, others: Span[]): boolean {
  return others.some(other => span.start < other.end && other.start < span.end)
}

export function findMatchSpans(text: string, regex: RegExp): Span[] {
  const spans: Span[] = []
  regex.lastIndex = 0
  let match = regex.exec(text)
  while (match !== null) {
    spans.push({ start: match.index, end: match.index + match[0].length })
    match = regex.exec(text)
  }
  return spans
}

export function findHighlightSpans(text: string): { url: Span[], hashtag: Span[] } {
  const url = findMatchSpans(text, URL_REGEX)
  const hashtag = findMatchSpans(text, HASHTAG_REGEX).filter(span => !overlapsAny(span, url))
  return { url, hashtag }
}

function charOffsetToRange(
  map: { node: Text, start: number }[],
  globalStart: number,
  globalEnd: number,
): Range | null {
  let startNode: Text | null = null
  let startOffset = 0
  let endNode: Text | null = null
  let endOffset = 0

  for (const entry of map) {
    const nodeLen = entry.node.textContent?.length ?? 0
    if (!startNode && globalStart < entry.start + nodeLen) {
      startNode = entry.node
      startOffset = globalStart - entry.start
    }
    if (globalEnd <= entry.start + nodeLen) {
      endNode = entry.node
      endOffset = globalEnd - entry.start
      break
    }
  }

  if (!startNode || !endNode)
    return null

  const range = document.createRange()
  range.setStart(startNode, startOffset)
  range.setEnd(endNode, endOffset)
  return range
}

export function spansToRanges(
  spans: Span[],
  map: ReturnType<typeof buildTextNodeMap>,
): Range[] {
  const ranges: Range[] = []
  for (const span of spans) {
    const range = charOffsetToRange(map, span.start, span.end)
    if (range)
      ranges.push(range)
  }
  return ranges
}
