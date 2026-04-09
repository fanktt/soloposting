const AMP_RE = /&/g
const LT_RE = /</g
const GT_RE = />/g
const NL_RE = /\n/g

export function isEditorBlockElement(node: Node): node is HTMLElement {
  return node instanceof HTMLDivElement
    || node instanceof HTMLParagraphElement
    || node instanceof HTMLPreElement
    || node instanceof HTMLHeadingElement
}

function escapeHtml(text: string): string {
  return text.replace(AMP_RE, '&amp;').replace(LT_RE, '&lt;').replace(GT_RE, '&gt;')
}

export function editorHtmlFromText(text: string): string {
  return escapeHtml(text).replace(NL_RE, '<br>')
}

export function editorTextFromNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE)
    return node.textContent ?? ''

  if (node instanceof HTMLBRElement) {
    // Firefox inserts <br type="_moz"> as placeholder — not real content
    if (node.hasAttribute('type'))
      return ''
    return '\n'
  }

  if (node.nodeType !== Node.ELEMENT_NODE)
    return ''

  return editorTextFromChildren(node)
}

export function editorTextFromElement(element: HTMLElement): string {
  const text = editorTextFromChildren(element)
  // A lone <br> in empty contenteditable should be treated as empty
  // Browsers add <br> to empty contenteditables for cursor visibility
  return text === '\n' ? '' : text
}

function editorTextFromChildren(parent: Node): string {
  const parts: string[] = []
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
      parts.push('\n')
    }

    parts.push(childText)
    previousVisibleChild = child
    endsWithNewline = childText.endsWith('\n')
  }

  return parts.join('')
}
