export const URL_REGEX = /https?:\/\/[^\s<]+(?<![.,;:!?)])/g
export const HASHTAG_REGEX = /#[\w\u4E00-\u9FFF]+/g

export function findRanges(
  text: string,
  regex: RegExp,
  element: HTMLElement | null,
): Range[] {
  if (!element?.firstChild)
    return []

  const textNode = element.firstChild as Text
  const ranges: Range[] = []
  regex.lastIndex = 0
  let match: RegExpExecArray | null
  match = regex.exec(text)
  while (match !== null) {
    const range = document.createRange()
    range.setStart(textNode, match.index)
    range.setEnd(textNode, match.index + match[0].length)
    ranges.push(range)
    match = regex.exec(text)
  }
  return ranges
}
