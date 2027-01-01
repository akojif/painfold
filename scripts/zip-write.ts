// Minimal Word files for the tests and the document evaluation, just enough
// for the real reader to open them.
import { escapeXml, zipStored } from '../core/export/zip.ts'

export { escapeXml, zipStored }

/** A paragraph element with one run; a style for headings. */
export const paragraphXml = (text: string, style?: string) => `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}<w:r><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`
export const pageBreakXml = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'

/** A minimal .docx around a body, with any extra parts (properties, comments, headers, media). */
export function docxFile(bodyXml: string, extras: Record<string, string | Uint8Array> = {}): Uint8Array {
  return zipStored({
    '[Content_Types].xml': '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
    'word/document.xml': `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${bodyXml}</w:body></w:document>`,
    ...extras,
  })
}
