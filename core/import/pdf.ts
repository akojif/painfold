// A PDF (#88) read as paragraphs with their page, and what it carries besides
// its text. pdf.js (Mozilla, Apache-2.0) does the parsing; whoever opens the
// file brings it (the app in its own worker, scripts and tests in Node), so it
// is loaded only when a PDF is opened. As with Word documents, everything but
// the text is counted by kind and never read out by value.
import type { DocumentMetadata, Paragraph, ReadDocument } from './docx.ts'
import { paragraphsOfPage, type PdfPiece } from './pdf-layout.ts'
import { ImportError } from './types.ts'

/** The parts of a pdf.js page and document the reader uses. */
export type PdfAnnotation = { subtype?: string, contentsObj?: { str?: string }, fieldType?: string | null, fieldValue?: unknown }
export type PdfPage = {
  getTextContent: () => Promise<{ items: readonly object[] }>
  getAnnotations: () => Promise<PdfAnnotation[]>
  cleanup: () => unknown
}
export type PdfDocument = {
  numPages: number
  getPage: (page: number) => Promise<PdfPage>
  getMetadata: () => Promise<{ info: object, metadata?: { get: (name: string) => unknown } | null }>
  getAttachments: () => Promise<object | null | undefined>
}
/** Opens the bytes with pdf.js; close frees the document and its worker. */
export type PdfOpener = (bytes: Uint8Array) => Promise<{ document: PdfDocument, close: () => Promise<void> }>

/**
 * Settings for every pdf.js call: only the text is wanted, so nothing is
 * fetched, no font is loaded into the page, and nothing about the file is
 * written to the console.
 */
export const PDF_SETTINGS = { useWorkerFetch: false, useSystemFonts: false, disableFontFace: true, enableXfa: false, verbosity: 0 } as const

const filled = (value: unknown): boolean => (Array.isArray(value) ? value.some(filled) : value !== null && value !== undefined && String(value).trim() !== '')

const INFO: Array<[name: string, keys: string[]]> = [
  ['creator', ['Author']],
  ['title', ['Title']],
  ['subject', ['Subject']],
  ['keywords', ['Keywords']],
  ['software', ['Creator', 'Producer']],
  ['dates', ['CreationDate', 'ModDate']],
]

/** The names of the properties that hold something. */
async function propertiesOf(document: PdfDocument): Promise<string[]> {
  const { info, metadata } = await document.getMetadata()
  const values = info as Record<string, unknown>
  const names = INFO.filter(([name, keys]) => keys.some(key => filled(values[key])) || (name === 'creator' && filled(metadata?.get('dc:creator')))).map(([name]) => name)
  // pdf.js puts properties it does not know into a Map.
  return values.Custom instanceof Map && [...values.Custom.values()].some(filled) ? [...names, 'custom'] : names
}

/** Links and pop-ups say nothing themselves, and form fields are counted on their own. */
const isComment = (annotation: PdfAnnotation) => !['Link', 'Popup', 'Widget'].includes(annotation.subtype ?? '') && filled(annotation.contentsObj?.str)
/** Text, choices and the like with something in them; buttons and boxes are not text. */
const isFilledField = (annotation: PdfAnnotation) => annotation.subtype === 'Widget' && annotation.fieldType !== 'Btn' && annotation.fieldType !== 'Sig' && filled(annotation.fieldValue)

/** Reads a PDF. Throws an ImportError for one that is locked, damaged, or has no text (a scan). */
export async function readPdf(bytes: Uint8Array, open: PdfOpener): Promise<ReadDocument> {
  let opened: Awaited<ReturnType<PdfOpener>>
  try {
    opened = await open(bytes)
  }
  catch (error) {
    throw new ImportError((error as Error | undefined)?.name === 'PasswordException' ? 'password' : 'unreadable')
  }
  try {
    const { document } = opened
    const paragraphs: Paragraph[] = []
    let comments = 0
    let formFields = 0
    let emptyPages = 0
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number)
      const [content, annotations] = await Promise.all([page.getTextContent(), page.getAnnotations()])
      const texts = paragraphsOfPage(content.items.filter((item): item is PdfPiece => 'str' in item))
      if (texts.length === 0) emptyPages++
      for (const text of texts) paragraphs.push({ index: paragraphs.length, page: number, text })
      comments += annotations.filter(isComment).length
      formFields += annotations.filter(isFilledField).length
      page.cleanup()
    }
    if (paragraphs.length === 0) throw new ImportError('no-text')
    const attached = await document.getAttachments()
    const metadata: DocumentMetadata = {
      properties: await propertiesOf(document),
      comments,
      trackedChanges: { insertions: 0, deletions: 0 },
      headersFooters: 0,
      images: 0,
      formFields,
      attachments: attached instanceof Map ? attached.size : Object.keys(attached ?? {}).length,
      emptyPages,
    }
    return { format: 'pdf', paragraphs, metadata, pages: document.numPages }
  }
  catch (error) {
    throw error instanceof ImportError ? error : new ImportError('unreadable')
  }
  finally {
    await opened.close()
  }
}
