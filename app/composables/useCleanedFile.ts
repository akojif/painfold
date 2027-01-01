import { cleanedFileName, cleanedTable, toCsv } from '~~/core/export/csv'
import { cleanedDocumentName, toDocumentMarkdown, toDocumentText } from '~~/core/export/document'
import { toDocumentPdf } from '~~/core/export/pdf'
import { cleanedTranscriptName, toTranscriptMarkdown, toTranscriptText } from '~~/core/export/transcript'
import { rebuildDocument } from '~~/core/items/document'
import { rebuildTranscript } from '~~/core/items/transcript'

/**
 * The cleaned file: its name, and its download. Used by the Download page and
 * the report (#142), so the file is always built the same way, from the
 * review as it is now. A table downloads as CSV; a transcript (#87) and a
 * document (#88) as plain text or Markdown, and a document as a PDF too. What
 * was opened as a PDF is a PDF again unless another format is asked for.
 */
export function useCleanedFile() {
  const { t } = useI18n()
  const { number } = useFormat()
  const session = useSession()
  const { table, transcript, document, speakers, roles, review } = session
  const documentFormat = computed(() => (document.value?.document.format === 'pdf' ? 'pdf' : 'txt'))
  const fileName = computed(() => (transcript.value ? cleanedTranscriptName(transcript.value.name, 'txt') : document.value ? cleanedDocumentName(document.value.name, documentFormat.value) : cleanedFileName(table.value?.fileName ?? '')))

  async function download(format?: 'txt' | 'md' | 'pdf') {
    if (!review.value) return
    if (transcript.value) {
      const turns = rebuildTranscript(transcript.value.transcript, speakers.value, item => review.value!.cleanedItem(item.id))
      session.markDownloaded()
      if (format === 'md') saveTextFile(cleanedTranscriptName(transcript.value.name, 'md'), toTranscriptMarkdown(turns, transcript.value.name), 'text/markdown;charset=utf-8')
      else saveTextFile(cleanedTranscriptName(transcript.value.name, 'txt'), toTranscriptText(turns), 'text/plain;charset=utf-8')
      return
    }
    if (document.value) {
      const paragraphs = rebuildDocument(document.value.document, item => review.value!.cleanedItem(item.id))
      const chosen = format ?? documentFormat.value
      const { name } = document.value
      if (chosen === 'pdf') {
        const pdf = await toDocumentPdf(paragraphs, drawCharacter)
        session.markDownloaded()
        saveFile(cleanedDocumentName(name, 'pdf'), pdf, 'application/pdf')
        return
      }
      session.markDownloaded()
      if (chosen === 'md') saveTextFile(cleanedDocumentName(name, 'md'), toDocumentMarkdown(paragraphs), 'text/markdown;charset=utf-8')
      else saveTextFile(cleanedDocumentName(name, 'txt'), toDocumentText(paragraphs, page => t('download.pageMark', { n: number(page) })), 'text/plain;charset=utf-8')
      return
    }
    if (!table.value) return
    session.markDownloaded()
    saveTextFile(fileName.value, toCsv(cleanedTable(table.value, roles.value, review.value), { delimiter: table.value.delimiter ?? ',' }))
  }

  return { fileName, documentFormat, download }
}
