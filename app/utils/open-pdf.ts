import { PDF_SETTINGS, type PdfOpener } from '~~/core/import'

/**
 * Opens a PDF with pdf.js, in the browser (#88). The library and its worker are
 * loaded from this site when the first PDF is opened. Each file gets its own
 * worker, stopped once the text is read, so nothing of the file stays in it.
 */
export const openPdf: PdfOpener = async (bytes) => {
  const { getDocument, PDFWorker } = await import('pdfjs-dist')
  const port = new Worker(new URL('../workers/pdf.worker.ts', import.meta.url), { type: 'module' })
  const worker = PDFWorker.create({ port })
  // pdf.js takes over the bytes it is given; the open file keeps its own.
  const task = getDocument({ ...PDF_SETTINGS, data: bytes.slice(), worker })
  const close = async () => {
    await task.destroy()
    worker.destroy()
    port.terminate()
  }
  try {
    return { document: await task.promise, close }
  }
  catch (error) {
    await close()
    throw error
  }
}
