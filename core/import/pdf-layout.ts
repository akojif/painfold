// A PDF has no paragraphs, only pieces of text at positions on a page. This
// puts the pieces back into lines and the lines into paragraphs. Where it is
// unsure it joins rather than splits: a name or an address cut into two
// paragraphs could not be found, a paragraph that is too long can.

/** One piece of text as pdf.js gives it: the matrix places it, width runs along its baseline. */
export type PdfPiece = { str: string, transform: readonly number[], width: number, height: number }
type Line = { text: string, x: number, end: number, y: number, size: number, angle: number }

const SENTENCE_END = /[.!?:;]["'”“»«)\]]*$/
const BULLET = /^[•▪◦‣●○■]\s*/
const LIST_MARK = /^(?:[-–*]|\d{1,2}[.)]|[a-z]\))\s/
/** After a hyphen these start a new word ("Vor- und Nachteile"), so the hyphen is not a line-break hyphen. */
const AFTER_HANGING_HYPHEN = /^(?:und|oder|bzw\.?|sowie|and|or|to|bis)\b/i

/** Old TeX fonts write an umlaut as a separate dots character before its letter. */
const clean = (text: string) => text.replace(/¨\s?([aouAOU])/g, '$1\u0308').normalize('NFC').replace(/\s+/g, ' ')

/** The pieces as lines, in the order the page draws them. */
export function linesOf(pieces: readonly PdfPiece[]): Line[] {
  const lines: Line[] = []
  let space = false
  for (const piece of pieces) {
    if (piece.str.trim() === '') {
      if (piece.str !== '') space = true
      continue
    }
    const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = piece.transform
    const angle = Math.round(Math.atan2(b, a) * 180 / Math.PI)
    // Positions along and across the text's own direction, so turned pages read like upright ones.
    const turn = Math.atan2(b, a)
    const x = e * Math.cos(turn) + f * Math.sin(turn)
    const y = f * Math.cos(turn) - e * Math.sin(turn)
    const size = piece.height || Math.hypot(c, d) || 1
    const line = lines.at(-1)
    if (line && line.angle === angle && Math.abs(line.y - y) < 0.6 * Math.max(line.size, size) && x > line.end - size) {
      line.text += (space || x - line.end > 0.25 * size ? ' ' : '') + piece.str
      line.end = Math.max(line.end, x + piece.width)
      line.size = Math.max(line.size, size)
    }
    else {
      lines.push({ text: piece.str, x, end: x + piece.width, y, size, angle })
    }
    space = false
  }
  return lines.map(line => ({ ...line, text: clean(line.text).trim() })).filter(line => line.text !== '')
}

/** Two lines of one paragraph as one text: a word, an address or a number broken at the line's end is put back together. */
export function joinLines(before: string, after: string): string {
  if (before.endsWith('\u00AD')) return before.slice(0, -1) + after
  const last = before.slice(before.lastIndexOf(' ') + 1)
  const next = after.split(' ', 1)[0]!
  // An email address or a link goes on without a space.
  if (/@$|@[\w.-]*[.-]$/.test(last) || /^(?:https?:\/\/|www\.)\S*[/.=&?_-]$/i.test(last)) return before + after
  if (/[\w-]$/.test(last) && (/^@[\w-]/.test(next) || (last.includes('@') && /^\.\w/.test(next)))) return before + after
  if (/\p{L}-$/u.test(before) && !AFTER_HANGING_HYPHEN.test(after)) {
    // "Kunden-" + "service" is one word; "E-Mail-" + "Adresse" and an address in two halves keep the hyphen.
    return /^\p{Ll}/u.test(after) && !/[@\d]/.test(last + next) ? before.slice(0, -1) + after : before + after
  }
  if (/\d[-/]$/.test(before) && /^\d/.test(after)) return before + after
  return `${before} ${after}`
}

/** The smallest usual distance between lines: the lower quartile, so paragraph gaps do not raise it. */
function usualGap(lines: readonly Line[]): number {
  const gaps = lines.slice(1).map((line, i) => lines[i]!.y - line.y).filter(gap => gap > 0).sort((a, b) => a - b)
  return gaps[Math.floor(gaps.length / 4)] ?? Infinity
}

/** One page's text as paragraphs, top to bottom in the order the page draws it. */
export function paragraphsOfPage(pieces: readonly PdfPiece[]): string[] {
  const lines = linesOf(pieces)
  const usual = usualGap(lines)
  const right = Math.max(0, ...lines.map(line => line.end))
  const paragraphs: string[] = []
  for (const [i, line] of lines.entries()) {
    const before = lines[i - 1]
    if (!before || startsParagraph(paragraphs.at(-1)!, before, line, usual, right)) paragraphs.push(line.text)
    else paragraphs[paragraphs.length - 1] = joinLines(paragraphs.at(-1)!, line.text)
  }
  return paragraphs.map(text => text.replaceAll('\u00AD', ''))
}

function startsParagraph(paragraph: string, before: Line, line: Line, usual: number, right: number): boolean {
  if (before.angle !== line.angle) return true
  // Another size is a heading, or the text after one.
  if (Math.max(before.size, line.size) > 1.15 * Math.min(before.size, line.size)) return true
  if (BULLET.test(line.text)) return true
  const ended = SENTENCE_END.test(before.text)
  const gap = before.y - line.y
  // Back up the page: the next column, which may go on with the same sentence.
  if (gap <= 0) return ended
  if (gap > 1.35 * Math.min(usual, 1.5 * line.size)) return true
  if (LIST_MARK.test(line.text)) return ended || LIST_MARK.test(paragraph) || before.end < 0.75 * right
  return ended && line.x > before.x + line.size
}
