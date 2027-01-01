// The cleaned document as a PDF: written new from the cleaned paragraphs, so
// nothing of the original file (its layout, images, properties, hidden text)
// can be in it. The text is set in Helvetica, one of the fonts every PDF
// reader has, and stays text that can be searched and copied. Characters that
// font does not have (emoji, other scripts) are drawn by the caller and placed
// as small pictures that still copy as the right character. The file is plain
// ASCII, so every offset is a string length.
import type { Paragraph } from '../import/docx.ts'

/** A drawn character: RGB pixels on white, `em` pixels to the font size, `descent` of the rows below the baseline. */
export type DrawnCharacter = { width: number, height: number, em: number, descent: number, rgb: Uint8Array<ArrayBuffer> }
export type DrawCharacter = (character: string) => DrawnCharacter

const PAGE = { width: 595, height: 842, margin: 72 }
const LINE_WIDTH = PAGE.width - 2 * PAGE.margin
const SIZES = { heading1: 18, heading2: 15, heading3: 13, text: 11 } as const
const LEADING = 1.4
/** Bold letters are a little wider; only used to break lines. */
const BOLD = 1.1
/** A Type 3 font holds one byte's worth of characters. */
const FONT_SIZE = 255

// Windows-1252, the encoding of the standard font: its own characters from 0x80 to 0x9F, the rest as in Latin-1.
const WINDOWS_1252 = '€ ‚ƒ„…†‡ˆ‰Š‹Œ Ž  ‘’“”•–—˜™š›œ žŸ'
/** The byte of a character in the standard font, or undefined where the font does not have it. */
function byteOf(character: string): number | undefined {
  if (character.length !== 1) return undefined
  const code = character.charCodeAt(0)
  if ((code >= 0x20 && code <= 0x7E) || (code >= 0xA0 && code <= 0xFF)) return code
  const at = WINDOWS_1252.indexOf(character)
  return at >= 0 ? 0x80 + at : undefined
}

// Helvetica's published widths, in thousandths of the font size.
const ASCII_WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
]
const OTHER_WIDTHS: Array<[characters: string, width: number]> = [
  ['‚‘’', 222], ['ìíîï', 278], ['„“”‹›¡', 333], ['•', 350], ['°', 400], ['†‡–€«»¿ðƒ§¢£¥', 556], ['ßø', 611], ['©®', 737], ['Þ', 667], ['Ð', 722], ['Ø', 778], ['¼½¾', 834], ['æ', 889], ['œ', 944], ['…—‰™ÆŒ', 1000],
]
const WIDTHS = new Map(OTHER_WIDTHS.flatMap(([characters, width]) => [...characters].map(character => [character, width] as const)))
/** An accented letter is as wide as its letter; the few signs not listed are at most as wide as a digit or an equals sign. */
const widthOf = (character: string) => WIDTHS.get(character) ?? ASCII_WIDTHS[character.normalize('NFD').charCodeAt(0) - 0x20] ?? 584

const hex = (bytes: Iterable<number>) => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
const utf16 = (text: string) => Array.from({ length: text.length }, (_, i) => text.charCodeAt(i).toString(16).padStart(4, '0')).join('')

async function deflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer())
}

/** What a reader sees as one character each: one form per accented letter, every kind of space as a space, nothing invisible. */
function charactersOf(text: string): string[] {
  // eslint-disable-next-line no-control-regex
  const visible = text.normalize('NFC').replace(/\s/g, ' ').replace(/[\u0000-\u001F\u007F-\u009F\u00AD\u200B\u2060\uFEFF]/g, '')
  return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(visible), ({ segment }) => segment)
}

/** The PDF of the cleaned paragraphs; a new page where the original had one. */
export async function toDocumentPdf(paragraphs: readonly Paragraph[], draw: DrawCharacter): Promise<Uint8Array<ArrayBuffer>> {
  const drawn = new Map<string, { index: number, picture: DrawnCharacter }>()
  const pictureOf = (character: string) => {
    const known = drawn.get(character)
    if (known) return known
    const entry = { index: drawn.size, picture: draw(character) }
    drawn.set(character, entry)
    return entry
  }
  const measure = (character: string, bold: boolean) => {
    if (byteOf(character) !== undefined) return widthOf(character) * (bold ? BOLD : 1) / 1000
    const { picture } = pictureOf(character)
    return picture.width / picture.em
  }

  /** Lines no wider than the page, broken between words; a word too long for a line is broken anywhere. */
  const linesOf = (text: string, size: number, bold: boolean): string[][] => {
    const lines: string[][] = []
    let line: string[] = []
    let width = 0
    let lastSpace = -1
    for (const character of charactersOf(text)) {
      const wide = measure(character, bold) * size
      if (width + wide > LINE_WIDTH && line.length > 0 && character !== ' ') {
        const rest = lastSpace >= 0 ? line.slice(lastSpace + 1) : []
        lines.push(lastSpace >= 0 ? line.slice(0, lastSpace) : line)
        line = rest
        width = rest.reduce((sum, kept) => sum + measure(kept, bold) * size, 0)
        lastSpace = -1
      }
      if (character === ' ') lastSpace = line.length
      line.push(character)
      width += wide
    }
    return line.length > 0 ? [...lines, line] : lines
  }

  /** The operators that show a line: one piece per font. */
  const show = (line: string[], size: number, bold: boolean): string => {
    const pieces: Array<{ font: string, codes: number[] }> = []
    for (const character of line) {
      const byte = byteOf(character)
      const index = byte === undefined ? pictureOf(character).index : 0
      const font = byte === undefined ? `D${Math.floor(index / FONT_SIZE)}` : bold ? 'B' : 'T'
      const code = byte ?? index % FONT_SIZE
      if (pieces.at(-1)?.font === font) pieces.at(-1)!.codes.push(code)
      else pieces.push({ font, codes: [code] })
    }
    return pieces.map(({ font, codes }) => `/${font} ${size} Tf <${hex(codes)}> Tj`).join(' ')
  }

  const pages: string[][] = [[]]
  let y = PAGE.height - PAGE.margin
  let source = paragraphs[0]?.page ?? 1
  const newPage = () => {
    pages.push([])
    y = PAGE.height - PAGE.margin
  }
  for (const { text, page, style } of paragraphs) {
    if (page !== source) {
      source = page
      if (pages.at(-1)!.length > 0) newPage()
    }
    const size = SIZES[style ?? 'text']
    for (const line of linesOf(text, size, Boolean(style))) {
      if (y - size < PAGE.margin) newPage()
      y -= size * LEADING
      pages.at(-1)!.push(`1 0 0 1 ${PAGE.margin} ${y.toFixed(2)} Tm ${show(line, size, Boolean(style))}`)
    }
    y -= size * 0.9
  }

  const objects: string[] = []
  const add = (body: string) => objects.push(body)
  const stream = (content: string, entries = '') => add(`<< ${entries} /Length ${content.length} >>\nstream\n${content}\nendstream`)
  const [catalog, tree] = [add(''), add('')]
  const fonts = [['T', 'Helvetica'], ['B', 'Helvetica-Bold']].map(([name, base]) => `/${name} ${add(`<< /Type /Font /Subtype /Type1 /BaseFont /${base} /Encoding /WinAnsiEncoding >>`)} 0 R`)

  const all = [...drawn]
  for (let from = 0; from < all.length; from += FONT_SIZE) {
    const part = all.slice(from, from + FONT_SIZE)
    const [glyphs, pictures, widths, maps]: [string[], string[], number[], string[]] = [[], [], [], []]
    for (const [code, [character, { picture }]] of part.entries()) {
      const { width, height, em, descent, rgb } = picture
      const data = `${hex(await deflate(rgb))}>`
      pictures.push(`/P${code} ${stream(data, `/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /FlateDecode]`)} 0 R`)
      const advance = Math.round(width / em * 1000)
      const tall = Math.round(height / em * 1000)
      glyphs.push(`/g${code} ${stream(`${advance} 0 d0 q ${advance} 0 0 ${tall} 0 ${-Math.round(descent / em * 1000)} cm /P${code} Do Q`)} 0 R`)
      widths.push(advance)
      maps.push(`<${hex([code])}> <${utf16(character)}>`)
    }
    const blocks = Array.from({ length: Math.ceil(maps.length / 100) }, (_, i) => maps.slice(i * 100, (i + 1) * 100)).map(block => `${block.length} beginbfchar\n${block.join('\n')}\nendbfchar`)
    const unicode = stream(`/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CMapName /Drawn def\n/CMapType 2 def\n1 begincodespacerange\n<00> <ff>\nendcodespacerange\n${blocks.join('\n')}\nendcmap\nend\nend`)
    fonts.push(`/D${from / FONT_SIZE} ${add(`<< /Type /Font /Subtype /Type3 /FontBBox [0 0 0 0] /FontMatrix [0.001 0 0 0.001 0 0] /FirstChar 0 /LastChar ${part.length - 1} /Widths [${widths.join(' ')}] /Encoding << /Type /Encoding /Differences [0 ${part.map((_, code) => `/g${code}`).join(' ')}] >> /CharProcs << ${glyphs.join(' ')} >> /Resources << /XObject << ${pictures.join(' ')} >> >> /ToUnicode ${unicode} 0 R >>`)} 0 R`)
  }

  const resources = add(`<< /Font << ${fonts.join(' ')} >> >>`)
  const kids = pages.map(lines => add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] /Resources ${resources} 0 R /Contents ${stream(`BT\n${lines.join('\n')}\nET`)} 0 R >>`))
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${tree} 0 R >>`
  objects[tree - 1] = `<< /Type /Pages /Kids [${kids.map(id => `${id} 0 R`).join(' ')}] /Count ${kids.length} >>`

  const parts = ['%PDF-1.7\n']
  let length = parts[0]!.length
  const offsets = objects.map((body, i) => {
    const at = length
    const object = `${i + 1} 0 obj\n${body}\nendobj\n`
    parts.push(object)
    length += object.length
    return at
  })
  parts.push(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(at => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${length}\n%%EOF\n`)
  return new TextEncoder().encode(parts.join(''))
}
