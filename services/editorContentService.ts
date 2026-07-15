// Build a map of text nodes and their character offsets within a
// contenteditable="plaintext-only" element.  With plaintext-only +
// white-space: pre-wrap the DOM only contains text nodes (possibly split
// by the browser on Enter).  No <br> or block-element handling is needed.

export function buildTextNodeMap(element: HTMLElement): { node: Text, start: number }[] {
  const map: { node: Text, start: number }[] = []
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
