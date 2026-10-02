const URL_REGEX = /https?:\/\/[^\s<]+(?<![.,;:!?)>"'\]}])/g
// Mastodon/Twitter rule: hashtag must contain at least one Unicode letter
// (not digits-only). Marks are included so decomposed accents stay intact.
const HASHTAG_REGEX = /(?<![\p{L}\p{M}\p{N}_])#[\p{L}\p{M}\p{N}_]*\p{L}[\p{L}\p{M}\p{N}_]*/gu

interface Span {
  start: number
  end: number
}

function overlapsAny(span: Span, others: Span[]): boolean {
  return others.some(other => span.start < other.end && other.start < span.end)
}

function findMatchSpans(text: string, regex: RegExp): Span[] {
  const spans: Span[] = []
  regex.lastIndex = 0
  let match = regex.exec(text)
  while (match !== null) {
    spans.push({ start: match.index, end: match.index + match[0].length })
    match = regex.exec(text)
  }
  return spans
}

function findHighlightSpans(text: string): { url: Span[], hashtag: Span[] } {
  const url = findMatchSpans(text, URL_REGEX)
  const hashtag = findMatchSpans(text, HASHTAG_REGEX).filter(span => !overlapsAny(span, url))
  return { url, hashtag }
}

type TextNodeMap = { node: Text, start: number }[]

// Build a map of text nodes and their character offsets within a
// contenteditable="plaintext-only" element.  With plaintext-only +
// white-space: pre-wrap the DOM only contains text nodes (possibly split
// by the browser on Enter).  No <br> or block-element handling is needed.
function buildTextNodeMap(element: HTMLElement): TextNodeMap {
  const map: TextNodeMap = []
  let offset = 0

  function walk(node: Node) {
    if (node.nodeType === Node.TEXT_NODE) {
      map.push({ node: node as Text, start: offset })
      offset += node.textContent?.length ?? 0
      return
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      for (const child of Array.from(node.childNodes))
        walk(child)
    }
  }

  walk(element)
  return map
}

function charOffsetToRange(
  map: TextNodeMap,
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

function spansToRanges(
  spans: Span[],
  map: TextNodeMap,
): Range[] {
  const ranges: Range[] = []
  for (const span of spans) {
    const range = charOffsetToRange(map, span.start, span.end)
    if (range)
      ranges.push(range)
  }
  return ranges
}

export function findHighlightRanges(element: HTMLElement): { url: Range[], hashtag: Range[] } {
  const spans = findHighlightSpans(element.textContent ?? '')
  const map = buildTextNodeMap(element)
  return {
    url: spansToRanges(spans.url, map),
    hashtag: spansToRanges(spans.hashtag, map),
  }
}
