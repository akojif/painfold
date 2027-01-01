import { readCsv } from './csv.ts'
import { readDocx, type ReadDocument } from './docx.ts'
import { identify, type FileFormatInfo } from './formats.ts'
import { readPdf, type PdfOpener } from './pdf.ts'
import { readXlsx } from './xlsx.ts'
import { readTranscript, type Transcript } from './transcript.ts'
import { ImportError, MAX_FILE_BYTES, type ImportedTable } from './types.ts'

export * from './types.ts'
export { docxParagraphs, parseDocx, readDocx, readDocxStored, type DocumentMetadata, type Paragraph, type ReadDocument } from './docx.ts'
export { PDF_SETTINGS, readPdf, type PdfOpener } from './pdf.ts'
export { parseSrt, parseTextTranscript, parseTime, parseVtt, readTranscript, speakersOf, type Transcript, type Turn } from './transcript.ts'
export { FORMATS, identify, looksLikeTable, SUPPORTED_EXTENSIONS, type FileFormatInfo, type FormatId, type FormatKind } from './formats.ts'

/**
 * What opening a file gives: a table, a transcript or a document to clean, or a
 * format that is on the roadmap but not read yet (RTF, ODT and the like).
 */
export type OpenedFile
  = | { kind: 'table', table: ImportedTable }
    | { kind: 'transcript', transcript: Transcript, format: FileFormatInfo }
    | { kind: 'document', document: ReadDocument, format: FileFormatInfo }
    | { kind: 'planned', format: FileFormatInfo }

/**
 * Opens a file entirely in memory. identify() decides the format (by content
 * where it can, by extension otherwise). A PDF needs openPdf, which brings
 * pdf.js, so the library is loaded only for a PDF. Throws an ImportError for files Painfold cannot use.
 */
export async function openFile(file: { name: string, bytes: Uint8Array }, options: { sheetName?: string, openPdf?: PdfOpener } = {}): Promise<OpenedFile> {
  const { name, bytes } = file
  if (bytes.length === 0) throw new ImportError('empty-file')
  if (bytes.length > MAX_FILE_BYTES) throw new ImportError('file-too-large', String(bytes.length))

  const format = identify(file)
  if (!format) throw new ImportError('unsupported-format', name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1])
  if (format.status === 'legacy') throw new ImportError('legacy-excel')
  if (format.id === 'docx') return { kind: 'document', document: await readDocx(bytes), format }
  if (format.id === 'pdf' && options.openPdf) return { kind: 'document', document: await readPdf(bytes, options.openPdf), format }
  if (format.kind === 'document' && format.status === 'supported') throw new ImportError('unsupported-format', format.id)
  if (format.kind === 'document') return { kind: 'planned', format }
  if (format.kind === 'transcript') return { kind: 'transcript', transcript: readTranscript(name, bytes), format }
  return { kind: 'table', table: format.id === 'xlsx' ? await readXlsx(name, bytes, options.sheetName) : readCsv(name, bytes) }
}

/** Opens a file that must be a table; a document is reported as unsupported for now. */
export async function importFile(file: { name: string, bytes: Uint8Array }, options: { sheetName?: string } = {}): Promise<ImportedTable> {
  const opened = await openFile(file, options)
  if (opened.kind !== 'table') throw new ImportError('unsupported-format', opened.format.id)
  return opened.table
}
