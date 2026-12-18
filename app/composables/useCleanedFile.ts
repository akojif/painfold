import { cleanedFileName, cleanedTable, toCsv } from '~~/core/export/csv'
import { cleanedTranscriptName, toTranscriptMarkdown, toTranscriptText } from '~~/core/export/transcript'
import { rebuildTranscript } from '~~/core/items/transcript'

/**
 * The cleaned file: its name, and its download. Used by the Download page and
 * the report (#142), so the file is always built the same way, from the
 * review as it is now. A table downloads as CSV; a transcript (#87) as plain
 * text or Markdown.
 */
export function useCleanedFile() {
  const session = useSession()
  const { table, transcript, speakers, roles, review } = session
  const fileName = computed(() => (transcript.value ? cleanedTranscriptName(transcript.value.name, 'txt') : cleanedFileName(table.value?.fileName ?? '')))

  function download(format: 'txt' | 'md' = 'txt') {
    if (!review.value) return
    if (transcript.value) {
      const turns = rebuildTranscript(transcript.value.transcript, speakers.value, item => review.value!.cleanedItem(item.id))
      session.markDownloaded()
      if (format === 'md') saveTextFile(cleanedTranscriptName(transcript.value.name, 'md'), toTranscriptMarkdown(turns, transcript.value.name), 'text/markdown;charset=utf-8')
      else saveTextFile(cleanedTranscriptName(transcript.value.name, 'txt'), toTranscriptText(turns), 'text/plain;charset=utf-8')
      return
    }
    if (!table.value) return
    session.markDownloaded()
    saveTextFile(fileName.value, toCsv(cleanedTable(table.value, roles.value, review.value), { delimiter: table.value.delimiter ?? ',' }))
  }

  return { fileName, download }
}
