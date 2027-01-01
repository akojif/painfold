// A small PDF writer for invented test files: the unit and end-to-end tests
// and the document evaluation. Text is placed line by line, as in a real PDF,
// with a font that maps every character, so German and other names are exact.
export type PdfLine = { text: string, x?: number, y: number, size?: number }
export type PdfPageSpec = { lines: readonly PdfLine[], comments?: readonly string[], fields?: readonly string[], rotated?: boolean }
export type PdfSpec = { pages: readonly PdfPageSpec[], info?: Record<string, string>, attachments?: Record<string, string> }

/** Every character is half the font size wide, so a line's width is known. */
export const CHAR_WIDTH = 0.5
const utf16 = (text: string) => Array.from({ length: text.length }, (_, i) => text.charCodeAt(i).toString(16).padStart(4, '0')).join('')
const string = (text: string) => `<feff${utf16(text)}>`
const byte = (n: number) => n.toString(16).padStart(2, '0')

/** Maps each two-byte code to the same character, in blocks of 100 as the format asks. */
function toUnicode(): string {
  const ranges = Array.from({ length: 256 }, (_, high) => `<${byte(high)}00> <${byte(high)}ff> <${byte(high)}00>`)
  const blocks: string[] = []
  for (let i = 0; i < ranges.length; i += 100) {
    const block = ranges.slice(i, i + 100)
    blocks.push(`${block.length} beginbfrange\n${block.join('\n')}\nendbfrange`)
  }
  return `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CMapName /Painfold def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <ffff>\nendcodespacerange\n${blocks.join('\n')}\nendcmap\nend\nend`
}

export function pdfFile({ pages, info = {}, attachments = {} }: PdfSpec): Uint8Array {
  const objects: string[] = []
  const add = (body: string) => objects.push(body)
  const stream = (content: string, entries = '') => add(`<< ${entries} /Length ${content.length} >>\nstream\n${content}\nendstream`)
  const [catalog, tree] = [add(''), add('')]
  const map = stream(toUnicode())
  const descriptor = add('<< /Type /FontDescriptor /FontName /Invented /Flags 32 /FontBBox [0 -200 1000 800] /ItalicAngle 0 /Ascent 800 /Descent -200 /CapHeight 700 /StemV 80 >>')
  const cid = add(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /Invented /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${descriptor} 0 R /DW ${CHAR_WIDTH * 1000} >>`)
  const font = add(`<< /Type /Font /Subtype /Type0 /BaseFont /Invented /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${map} 0 R >>`)
  const fields: number[] = []
  const kids = pages.map(({ lines, comments = [], fields: values = [], rotated }) => {
    const place = ({ x = 72, y, size = 11 }: PdfLine) => (rotated ? `/F1 ${size} Tf 0 1 -1 0 ${595 - y} ${x} Tm` : `/F1 ${size} Tf 1 0 0 1 ${x} ${y} Tm`)
    const content = stream(`BT\n${lines.map(line => `${place(line)} <${utf16(line.text)}> Tj`).join('\n')}\nET`)
    const notes = comments.map(text => add(`<< /Type /Annot /Subtype /Text /Rect [10 10 30 30] /Contents ${string(text)} /T ${string('Invented')} >>`))
    const widgets = values.map((value, i) => add(`<< /Type /Annot /Subtype /Widget /FT /Tx /T ${string(`field${i}`)} /V ${string(value)} /Rect [10 50 200 70] >>`))
    fields.push(...widgets)
    return add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 595 842]${rotated ? ' /Rotate 90' : ''} /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${content} 0 R /Annots [${[...notes, ...widgets].map(id => `${id} 0 R`).join(' ')}] >>`)
  })
  const files = Object.entries(attachments).map(([name, text]) => `${string(name)} ${add(`<< /Type /Filespec /F ${string(name)} /UF ${string(name)} /EF << /F ${stream(text, '/Type /EmbeddedFile')} 0 R >> >>`)} 0 R`)
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${tree} 0 R${fields.length ? ` /AcroForm << /Fields [${fields.map(id => `${id} 0 R`).join(' ')}] >>` : ''}${files.length ? ` /Names << /EmbeddedFiles << /Names [${files.join(' ')}] >> >>` : ''} >>`
  objects[tree - 1] = `<< /Type /Pages /Kids [${kids.map(id => `${id} 0 R`).join(' ')}] /Count ${kids.length} >>`
  const infoId = add(`<< ${Object.entries(info).map(([key, value]) => `/${key} ${string(value)}`).join(' ')} >>`)

  let out = '%PDF-1.7\n'
  const offsets = objects.map((body, i) => {
    const at = out.length
    out += `${i + 1} 0 obj\n${body}\nendobj\n`
    return at
  })
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(at => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return new TextEncoder().encode(out)
}

/** A text broken into lines of at most `chars` characters, between words. */
export function wrap(text: string, chars: number): string[] {
  const lines: string[] = []
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (lines.length > 0 && lines.at(-1)!.length + 1 + word.length <= chars) lines[lines.length - 1] += ` ${word}`
    else lines.push(word)
  }
  return lines
}
