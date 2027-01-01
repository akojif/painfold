import { cleanedFileName, cleanedTable, toCsv } from '~~/core/export/csv'
import { cleanedDocumentName, toDocumentMarkdown, toDocumentText } from '~~/core/export/document'
import { toDocumentDocx } from '~~/core/export/docx'
import { toDocumentPdf } from '~~/core/export/pdf'
import { cleanedTranscriptName, toTranscriptMarkdown, toTranscriptText } from '~~/core/export/transcript'
import { fitsExcel, toXlsx } from '~~/core/export/xlsx'
import { rebuildDocument } from '~~/core/items/document'
import { rebuildTranscript } from '~~/core/items/transcript'

export type CleanedFormat = 'csv' | 'xlsx' | 'pdf' | 'docx' | 'txt' | 'md'
const TYPES: Record<CleanedFormat, string> = {
  csv: 'text/csv;charset=utf-8',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain;charset=utf-8',
  md: 'text/markdown;charset=utf-8',
}

/**
 * The cleaned file: its name, its formats, and its download. Used by the
 * Download page and the report (#142), so the file is always built the same
 * way, from the review as it is now. The first format is the one that was
 * opened (Excel, Word and PDF files come back as such); the others are also
 * offered. Transcripts (#87) come as plain text or Markdown.
 */
export function useCleanedFile() {
  const { t } = useI18n()
  const { number } = useFormat()
  const session = useSession()
  const { table, transcript, document, speakers, roles, review } = session
  const formats = computed<[CleanedFormat, ...CleanedFormat[]]>(() => {
    if (transcript.value) return ['txt', 'md']
    if (document.value) return document.value.document.format === 'pdf' ? ['pdf', 'docx', 'txt', 'md'] : ['docx', 'pdf', 'txt', 'md']
    return table.value?.format === 'xlsx' ? ['xlsx', 'csv'] : ['csv']
  })

  function nameFor(format: CleanedFormat): string {
    if (transcript.value) return cleanedTranscriptName(transcript.value.name, format as 'txt' | 'md')
    if (document.value) return cleanedDocumentName(document.value.name, format as 'txt' | 'md' | 'pdf' | 'docx')
    return cleanedFileName(table.value?.fileName ?? '', format)
  }
  const fileName = computed(() => nameFor(formats.value[0]))

  async function contentFor(format: CleanedFormat): Promise<BlobPart | undefined> {
    const cleaned = (item: { id: string }) => review.value!.cleanedItem(item.id)
    if (transcript.value) {
      const turns = rebuildTranscript(transcript.value.transcript, speakers.value, cleaned)
      return format === 'md' ? toTranscriptMarkdown(turns, transcript.value.name) : toTranscriptText(turns)
    }
    if (document.value) {
      const paragraphs = rebuildDocument(document.value.document, cleaned)
      if (format === 'pdf') return await toDocumentPdf(paragraphs, drawCharacter)
      if (format === 'docx') return toDocumentDocx(paragraphs)
      return format === 'md' ? toDocumentMarkdown(paragraphs) : toDocumentText(paragraphs, page => t('download.pageMark', { n: number(page) }))
    }
    if (!table.value) return undefined
    const file = cleanedTable(table.value, roles.value, review.value!)
    return format === 'xlsx' ? await toXlsx(file, t('download.sheet')) : toCsv(file, { delimiter: table.value.delimiter ?? ',' })
  }

  async function download(format: CleanedFormat = formats.value[0]) {
    if (!review.value) return
    // A placeholder can make a cell longer than Excel allows; CSV has no limit.
    const chosen = format === 'xlsx' && table.value && !fitsExcel(cleanedTable(table.value, roles.value, review.value)) ? 'csv' : format
    const name = nameFor(chosen)
    const content = await contentFor(chosen)
    if (content === undefined) return
    session.markDownloaded()
    saveFile(name, content, TYPES[chosen])
  }

  return { fileName, formats, download }
}
