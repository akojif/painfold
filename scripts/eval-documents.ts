// Word and PDF document accuracy (#88): the labelled texts of data/eval/ composed into
// invented documents, so no new evaluation text is written. Each labelled text
// is one paragraph; a heading opens the document and a page break comes every
// few paragraphs; the document carries invented properties, a comment and a
// header, with names from a fixed list. The file is built as a real .docx,
// read back through the real reader and adapter, scored by value like the
// transcripts, and checked that no metadata value reaches the exported text.
// The same documents are also set as PDFs, with the lines wrapped as on a
// printed page, and read back with pdf.js.
import { detect } from '../core/detect/index.ts'
import type { Detection } from '../core/detect/types.ts'
import { toDocumentText } from '../core/export/document.ts'
import { readDocxStored, type ReadDocument } from '../core/import/docx.ts'
import { readPdf } from '../core/import/pdf.ts'
import { itemsFromDocument, rebuildDocument } from '../core/items/document.ts'
import { PII_TYPES, type PiiType } from '../core/pii-types.ts'
import type { EvalItem, Lang, Score, SetScores } from './eval.ts'
import { random } from './eval-transcripts.ts'
import { openPdfInNode } from './open-pdf.ts'
import { pdfFile, wrap, type PdfLine, type PdfPageSpec } from './pdf-write.ts'
import { docxFile, escapeXml, pageBreakXml, paragraphXml } from './zip-write.ts'

export const PEOPLE: Record<Lang, readonly string[]> = {
  de: ['Maria Steiner', 'Lukas Brandl', 'Eva Pichler'],
  en: ['Anna Berger', 'Tom Reilly', 'Priya Nair'],
}
export const PARAGRAPHS_PER_DOCUMENT = 10
export const SEED = 20261218

export type ComposedParagraph = { id: string, text: string, spans: EvalItem['spans'] }
export type DocumentCase = { lang: Lang, heading: string, paragraphs: ComposedParagraph[], metadataValues: string[], bytes: Uint8Array }

/** The labelled texts as documents: shuffled per language, cut into documents with a heading, page breaks, and invented metadata. */
export function composeDocuments(items: readonly EvalItem[], seed = SEED, perDocument = PARAGRAPHS_PER_DOCUMENT): DocumentCase[] {
  const next = random(seed)
  const cases: DocumentCase[] = []
  for (const lang of ['de', 'en'] as const) {
    const pool = items.filter(item => item.lang === lang && item.text.trim() !== '')
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [pool[i], pool[j]] = [pool[j]!, pool[i]!]
    }
    for (let at = 0; at < pool.length; at += perDocument) {
      const slice = pool.slice(at, at + perDocument)
      const people = PEOPLE[lang]
      const creator = people[Math.floor(next() * people.length)]!
      const editor = people[Math.floor(next() * people.length)]!
      const commenter = people[Math.floor(next() * people.length)]!
      const heading = lang === 'de' ? 'Gesprächsnotizen' : 'Interview notes'
      const body = [paragraphXml(heading, 'Heading1'), ...slice.flatMap((item, index) => [paragraphXml(item.text), ...(index % 4 === 3 ? [pageBreakXml] : [])])].join('')
      const metadataValues = [creator, editor, `${commenter} says: check this`, `Confidential, ${creator}`]
      const bytes = docxFile(body, {
        'docProps/core.xml': `<cp:coreProperties><dc:creator>${escapeXml(creator)}</dc:creator><cp:lastModifiedBy>${escapeXml(editor)}</cp:lastModifiedBy></cp:coreProperties>`,
        'word/comments.xml': `<w:comments><w:comment w:id="0" w:author="${escapeXml(commenter)}"><w:p><w:r><w:t>${escapeXml(`${commenter} says: check this`)}</w:t></w:r></w:p></w:comment></w:comments>`,
        'word/header1.xml': `<w:hdr><w:p><w:r><w:t>${escapeXml(`Confidential, ${creator}`)}</w:t></w:r></w:p></w:hdr>`,
      })
      cases.push({ lang, heading, paragraphs: slice.map(item => ({ id: item.id, text: item.text, spans: item.spans })), metadataValues, bytes })
    }
  }
  return cases
}

/** Characters per line: an A4 page with normal margins at 11 points. */
export const PDF_LINE_CHARS = 82
const [PDF_TOP, PDF_BOTTOM, PDF_LEADING, PDF_GAP] = [780, 70, 14, 24]

/** A composed document as a PDF: the heading, each text wrapped into lines, a new page when one is full, and the same invented metadata. */
export function pdfOf({ heading, paragraphs, metadataValues }: DocumentCase): Uint8Array {
  const [creator, editor, comment, header] = metadataValues as [string, string, string, string]
  const pages: PdfLine[][] = [[{ text: heading, y: PDF_TOP, size: 18 }]]
  let y = PDF_TOP - 2 * PDF_GAP
  for (const { text } of paragraphs) {
    const lines = wrap(text, PDF_LINE_CHARS)
    // A paragraph stays on one page, as word processors keep short ones; a value cut by a page is a known gap.
    if (y - (lines.length - 1) * PDF_LEADING < PDF_BOTTOM) {
      pages.push([])
      y = PDF_TOP
    }
    for (const [i, line] of lines.entries()) pages.at(-1)!.push({ text: line, y: y - i * PDF_LEADING })
    y -= (lines.length - 1) * PDF_LEADING + PDF_GAP
  }
  return pdfFile({
    pages: pages.map((lines, i): PdfPageSpec => ({ lines, ...(i === 0 ? { comments: [comment] } : {}) })),
    info: { Author: creator, LastEditor: editor },
    attachments: { 'note.txt': header },
  })
}

/** The composed documents written as PDFs and read back through the real reader. */
export async function readAsPdfs(cases: readonly DocumentCase[]): Promise<ReadDocument[]> {
  const read: ReadDocument[] = []
  for (const composed of cases) read.push(await readPdf(pdfOf(composed), openPdfInNode))
  return read
}

const normal = (text: string) => text.replace(/\s+/g, ' ').trim()
const holds = (value: string, labelled: string) => normal(value).includes(normal(labelled)) || normal(labelled).includes(normal(value))
const perLang = (): Record<Lang, Score> => ({ de: { labelled: 0, found: 0, detected: 0, correct: 0 }, en: { labelled: 0, found: 0, detected: 0, correct: 0 } })

export type DocumentScores = {
  scores: SetScores
  /** Paragraphs the reader gave back as composed: labelled is the paragraphs composed, found the paragraphs intact. */
  intact: Record<Lang, Score>
  /** Metadata values (properties, the comment, the header) that must stay out of the exported text: labelled is the values, found the values that did stay out. */
  metadataKept: Record<Lang, Score>
}

/**
 * Scores the documents, read through the real reader and adapter, by value. A
 * paragraph is looked up by its words, so one the reader changed counts as not
 * intact and its values as missed, without shifting the others.
 */
export function evaluateDocuments(cases: readonly DocumentCase[], find: (text: string) => Detection[] = detect, documents: readonly ReadDocument[] = cases.map(composed => readDocxStored(composed.bytes))): DocumentScores {
  const byType = new Map<PiiType, Record<Lang, Score>>(PII_TYPES.map(type => [type, perLang()]))
  const anyType = perLang()
  const intact = perLang()
  const metadataKept = perLang()
  for (const [at, composed] of cases.entries()) {
    const read = documents[at]!
    const { items } = itemsFromDocument(read)
    const lang = composed.lang
    // The heading is the first paragraph; the labelled texts follow.
    const body = new Map(read.paragraphs.slice(1).map(paragraph => [normal(paragraph.text), paragraph]))
    for (const paragraph of composed.paragraphs) {
      const got = body.get(normal(paragraph.text))
      intact[lang].labelled++
      if (got) intact[lang].found++
      const detections = got ? find(got.text) : []
      for (const span of paragraph.spans) {
        byType.get(span.type)![lang].labelled++
        anyType[lang].labelled++
        if (detections.some(detection => detection.type === span.type && holds(detection.value, span.text))) byType.get(span.type)![lang].found++
        if (detections.some(detection => holds(detection.value, span.text))) anyType[lang].found++
      }
      for (const detection of detections) {
        byType.get(detection.type)![lang].detected++
        anyType[lang].detected++
        if (paragraph.spans.some(span => span.type === detection.type && holds(detection.value, span.text))) byType.get(detection.type)![lang].correct++
        if (paragraph.spans.some(span => holds(detection.value, span.text))) anyType[lang].correct++
      }
    }
    const exported = toDocumentText(rebuildDocument(read, item => item.text), page => `[${page}]`)
    for (const value of composed.metadataValues) {
      metadataKept[lang].labelled++
      if (!exported.includes(value)) metadataKept[lang].found++
    }
    void items
  }
  return { scores: { byType, anyType }, intact, metadataKept }
}

const share = (score: Pick<Score, 'labelled' | 'found'>) => (score.labelled === 0 ? '–' : `${score.found}/${score.labelled}`)

/** The lines under the document table in docs/accuracy.md. */
export function documentLines(results: DocumentScores, documents: number, paragraphs: number, kind: 'docx' | 'pdf' = 'docx'): string {
  return [
    kind === 'pdf'
      ? `The same ${documents} documents with ${paragraphs} paragraphs as PDFs, each with invented properties, a comment and an attached file.`
      : `${documents} Word documents with ${paragraphs} paragraphs, composed from the labelled texts above, each with invented properties, a comment and a header.`,
    `Paragraphs read intact: DE ${share(results.intact.de)}, EN ${share(results.intact.en)}.`,
    `Metadata values kept out of the exported text: DE ${share(results.metadataKept.de)}, EN ${share(results.metadataKept.en)}.`,
  ].join('\n')
}
