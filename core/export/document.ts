// The cleaned document as a file (#88): plain text or Markdown (PDF and Word are in
// pdf.ts and docx.ts), the paragraphs
// in order, the headings as headings in Markdown. The metadata the document
// carried is not here, by design; the cleaning report lists what it was.
import type { Paragraph } from '../import/docx.ts'

/** One paragraph per block, separated by a blank line; a page change is marked once. */
export function toDocumentText(paragraphs: readonly Paragraph[], pageLabel: (page: number) => string): string {
  const blocks: string[] = []
  let page = 1
  for (const paragraph of paragraphs) {
    if (paragraph.page !== page) {
      page = paragraph.page
      blocks.push(pageLabel(page))
    }
    blocks.push(paragraph.text)
  }
  return `${blocks.join('\n\n')}\n`
}

const MARK: Record<NonNullable<Paragraph['style']>, string> = { heading1: '# ', heading2: '## ', heading3: '### ' }

/** Markdown: headings by their style, the other paragraphs as they are. */
export function toDocumentMarkdown(paragraphs: readonly Paragraph[]): string {
  return `${paragraphs.map(paragraph => `${paragraph.style ? MARK[paragraph.style] : ''}${paragraph.text}`).join('\n\n')}\n`
}

/** The cleaned document's file name: the original name with "_cleaned" and the chosen extension. */
export function cleanedDocumentName(fileName: string, extension: 'txt' | 'md' | 'pdf' | 'docx'): string {
  return `${fileName.replace(/\.[a-z0-9]+$/i, '')}_cleaned.${extension}`
}
