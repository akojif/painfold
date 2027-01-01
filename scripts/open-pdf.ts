// Opens a PDF with pdf.js in Node, for the evaluation and the unit tests; the
// app opens it in a worker (app/utils/open-pdf.ts) with the same settings.
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { PDF_SETTINGS, type PdfOpener } from '../core/import/pdf.ts'

export const openPdfInNode: PdfOpener = async (bytes) => {
  const task = getDocument({ ...PDF_SETTINGS, data: bytes.slice() })
  return { document: await task.promise, close: () => task.destroy() }
}
