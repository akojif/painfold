// A Word document (#88) read as paragraphs with their page, and what the
// document carries besides its text: the properties, comments, tracked
// changes, headers, footers and images. Only the text comes out; the rest is
// counted by kind, so the cleaning report can say what was left out, and
// never by value: a property's value may itself be personal data.
import { zipEntries, zipText } from './zip.ts'
import { ImportError } from './types.ts'

export type Paragraph = { index: number, page: number, text: string, style?: 'heading1' | 'heading2' | 'heading3' }
export type DocumentMetadata = {
  /** The document properties that had a value: their names, never the values. */
  properties: string[]
  comments: number
  trackedChanges: { insertions: number, deletions: number }
  headersFooters: number
  images: number
  /** PDF only: filled-in form fields, attached files, and pages without any text (scans). */
  formFields?: number
  attachments?: number
  emptyPages?: number
}
/** `pages` is given where the file says it (PDF); a Word document's pages are known only from its paragraphs. */
export type ReadDocument = { format: 'docx' | 'pdf', paragraphs: Paragraph[], metadata: DocumentMetadata, pages?: number }

const unescape = (text: string) => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, '\'').replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code))).replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16))).replace(/&amp;/g, '&')

/** The text of one paragraph element: runs joined, tabs and breaks as spaces, deleted text left out. */
function paragraphText(xml: string): string {
  const kept = xml.replace(/<w:del\b[\s\S]*?<\/w:del>/g, '')
  const parts: string[] = []
  for (const match of kept.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\s*\/>|<w:br\b[^>]*\/>|<w:cr\s*\/>/g)) {
    parts.push(match[1] === undefined ? ' ' : unescape(match[1]))
  }
  return parts.join('').replace(/[ \t]+/g, ' ').trim()
}

const styleOf = (xml: string): Paragraph['style'] | undefined => {
  const style = xml.match(/<w:pStyle\s+w:val="([^"]+)"/)?.[1]?.toLowerCase() ?? ''
  if (/^(heading|berschrift|titre)?1$|heading1|berschrift1/.test(style)) return 'heading1'
  if (/heading2|berschrift2/.test(style)) return 'heading2'
  if (/heading3|berschrift3/.test(style)) return 'heading3'
  return undefined
}

/** The body as paragraphs; a page break (rendered or explicit) moves the next paragraph to the next page. */
export function docxParagraphs(documentXml: string): Paragraph[] {
  const body = documentXml.match(/<w:body>([\s\S]*)<\/w:body>/)?.[1] ?? documentXml
  const paragraphs: Paragraph[] = []
  let page = 1
  for (const match of body.matchAll(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>|<w:p\b[^>]*\/>/g)) {
    const xml = match[1] ?? ''
    const breaksBefore = (xml.match(/<w:lastRenderedPageBreak\s*\/>/g) ?? []).length
    page += breaksBefore
    const text = paragraphText(xml)
    if (text !== '') paragraphs.push({ index: paragraphs.length, page, text, ...(styleOf(xml) ? { style: styleOf(xml) } : {}) })
    page += (xml.match(/<w:br\s+w:type="page"\s*\/>/g) ?? []).length
  }
  return paragraphs
}

const PROPERTIES: Array<[name: string, tag: RegExp]> = [
  ['creator', /<dc:creator>\s*[^<\s]/],
  ['lastModifiedBy', /<cp:lastModifiedBy>\s*[^<\s]/],
  ['title', /<dc:title>\s*[^<\s]/],
  ['subject', /<dc:subject>\s*[^<\s]/],
  ['description', /<dc:description>\s*[^<\s]/],
  ['keywords', /<cp:keywords>\s*[^<\s]/],
  ['category', /<cp:category>\s*[^<\s]/],
  ['company', /<Company>\s*[^<\s]/],
  ['manager', /<Manager>\s*[^<\s]/],
]

/** The parts of the archive the reader looks at, as text; a missing part is undefined. */
export type DocxParts = { names: readonly string[], text: (name: string) => string | undefined }

/** The document from its parts: the paragraphs of word/document.xml and the metadata by kind. */
export function parseDocx(parts: DocxParts): ReadDocument {
  const documentXml = parts.text('word/document.xml')
  if (documentXml === undefined) throw new ImportError('unreadable')
  const paragraphs = docxParagraphs(documentXml)
  const core = parts.text('docProps/core.xml') ?? ''
  const app = parts.text('docProps/app.xml') ?? ''
  const properties = PROPERTIES.filter(([, tag]) => tag.test(core) || tag.test(app)).map(([name]) => name)
  const comments = (parts.text('word/comments.xml') ?? '').match(/<w:comment\b/g)?.length ?? 0
  const insertions = (documentXml.match(/<w:ins\b/g) ?? []).length
  const deletions = (documentXml.match(/<w:del\b/g) ?? []).length
  const headersFooters = parts.names.filter(name => /^word\/(header|footer)\d*\.xml$/.test(name) && paragraphText(parts.text(name) ?? '') !== '').length
  const images = parts.names.filter(name => /^word\/media\//.test(name)).length
  return { format: 'docx', paragraphs, metadata: { properties, comments, trackedChanges: { insertions, deletions }, headersFooters, images } }
}

const WANTED = (name: string) => name === 'word/document.xml' || name === 'docProps/core.xml' || name === 'docProps/app.xml' || name === 'word/comments.xml' || /^word\/(header|footer)\d*\.xml$/.test(name)

/** Reads a .docx, inflating the parts it needs. */
export async function readDocx(bytes: Uint8Array): Promise<ReadDocument> {
  const entries = zipEntries(bytes)
  const texts = new Map<string, string>()
  for (const entry of entries) {
    if (WANTED(entry.name)) texts.set(entry.name, (await zipText(bytes, entries, entry.name)) ?? '')
  }
  return parseDocx({ names: entries.map(entry => entry.name), text: name => texts.get(name) })
}

/** Reads a .docx whose entries are stored, not deflated, without waiting: for scripts and tests. */
export function readDocxStored(bytes: Uint8Array): ReadDocument {
  const entries = zipEntries(bytes)
  const decoder = new TextDecoder()
  return parseDocx({ names: entries.map(entry => entry.name), text: (name) => {
    const entry = entries.find(candidate => candidate.name === name)
    if (!entry) return undefined
    if (entry.method !== 0) throw new ImportError('unreadable')
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const start = entry.offset + 30 + view.getUint16(entry.offset + 26, true) + view.getUint16(entry.offset + 28, true)
    return decoder.decode(bytes.subarray(start, start + entry.compressedSize))
  } })
}
