// The cleaned document as a Word file, written new from the cleaned
// paragraphs: headings as Word's own heading styles, a new page where the
// original had one, and nothing else, so no properties, comments, tracked
// changes or images of the original can be in it.
import type { Paragraph } from '../import/docx.ts'
import { escapeXml, zipStored } from './zip.ts'

const MAIN = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006'
const WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml'
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'

const STYLES = { heading1: 'Heading1', heading2: 'Heading2', heading3: 'Heading3' } as const
/** Heading sizes in half points. */
const SIZES = { heading1: 36, heading2: 30, heading3: 26 } as const

// XML has no way to write most control characters; a file with one does not open.
// eslint-disable-next-line no-control-regex
const writable = (text: string) => escapeXml(text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, ''))

export function toDocumentDocx(paragraphs: readonly Paragraph[]): Uint8Array<ArrayBuffer> {
  const body = paragraphs.map(({ text, page, style }, i) => {
    const next = paragraphs[i + 1]
    const properties = style ? `<w:pPr><w:pStyle w:val="${STYLES[style]}"/></w:pPr>` : ''
    const pageBreak = next && next.page !== page ? '<w:r><w:br w:type="page"/></w:r>' : ''
    return `<w:p>${properties}<w:r><w:t xml:space="preserve">${writable(text)}</w:t></w:r>${pageBreak}</w:p>`
  }).join('')
  const headings = (Object.keys(STYLES) as Array<keyof typeof STYLES>).map((style, level) =>
    `<w:style w:type="paragraph" w:styleId="${STYLES[style]}"><w:name w:val="heading ${level + 1}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:outlineLvl w:val="${level}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${SIZES[style]}"/></w:rPr></w:style>`).join('')
  return zipStored({
    '[Content_Types].xml': `${XML}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${WORD}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${WORD}.styles+xml"/></Types>`,
    '_rels/.rels': `${XML}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE}/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/_rels/document.xml.rels': `${XML}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE}/styles" Target="styles.xml"/></Relationships>`,
    'word/styles.xml': `${XML}<w:styles xmlns:w="${MAIN}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${headings}</w:styles>`,
    'word/document.xml': `${XML}<w:document xmlns:w="${MAIN}"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`,
  })
}
