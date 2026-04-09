import { editorTextFromNode, isEditorBlockElement } from './editorContentService'

export const URL_REGEX = /https?:\/\/[^\s<]+(?<![.,;:!?)])/g
export const HASHTAG_REGEX = /(?<![\w\u4E00-\u9FFF])#[\w\u4E00-\u9FFF]+/g

function buildTextNodeMap(element: HTMLElement): { node: Text, start: number }[] {
  const map: { node: Text, start: number }[] = []
  let offset = 0

  function walkChildren(parent: Node) {
    let previousVisibleChild: Node | null = null
    let endsWithNewline = false

    for (const child of Array.from(parent.childNodes)) {
      const childText = editorTextFromNode(child)
      if (!childText)
        continue

      if (
        previousVisibleChild
        && (isEditorBlockElement(previousVisibleChild) || isEditorBlockElement(child))
        && !endsWithNewline
      ) {
        offset += 1
      }

      walkNode(child)
      previousVisibleChild = child
      endsWithNewline = childText.endsWith('\n')
    }
  }

  function walkNode(node: Node) {
    if (node.nodeType === Node.TEXT_NODE) {
      map.push({ node: node as Text, start: offset })
      offset += node.textContent?.length ?? 0
      return
    }
    if (node instanceof HTMLBRElement) {
      offset += 1
      return
    }
    if (node.nodeType === Node.ELEMENT_NODE)
      walkChildren(node)
  }

  walkChildren(element)
  return map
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

export function findRanges(
  text: string,
  regex: RegExp,
  element: HTMLElement | null,
): Range[] {
  if (!element)
    return []

  const map = buildTextNodeMap(element)
  if (map.length === 0)
    return []

  const ranges: Range[] = []
  regex.lastIndex = 0
  let match = regex.exec(text)
  while (match !== null) {
    const range = charOffsetToRange(map, match.index, match.index + match[0].length)
    if (range)
      ranges.push(range)
    match = regex.exec(text)
  }
  return ranges
}
