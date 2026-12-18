// The cleaned transcript as a file (#87): plain text or Markdown, in the
// original order, with times and speakers as the file had them (speakers
// replaced when the review replaced them). Notes about the cleaning go in
// the separate cleaning report, as for tables.
import type { Turn } from '../import/transcript.ts'

/** Seconds as hh:mm:ss, or mm:ss under an hour, whole seconds. */
export function formatTime(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds))
  const pad = (n: number) => String(n).padStart(2, '0')
  const hours = Math.floor(whole / 3600)
  const minutes = Math.floor((whole % 3600) / 60)
  const rest = whole % 60
  return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(rest)}` : `${pad(minutes)}:${pad(rest)}`
}

/** One turn per line: "[00:12] Speaker: text". */
export function toTranscriptText(turns: readonly Turn[]): string {
  return `${turns.map(turn => `${turn.start === undefined ? '' : `[${formatTime(turn.start)}] `}${turn.speaker === undefined ? '' : `${turn.speaker}: `}${turn.text}`).join('\n')}\n`
}

/** One paragraph per turn, the speaker in bold and the time after it. */
export function toTranscriptMarkdown(turns: readonly Turn[], title: string): string {
  const lines = [`# ${title}`, '', ...turns.flatMap(turn => [
    `${turn.speaker === undefined ? '' : `**${turn.speaker}**`}${turn.start === undefined ? '' : ` (${formatTime(turn.start)})`}${turn.speaker !== undefined || turn.start !== undefined ? ': ' : ''}${turn.text}`,
    '',
  ])]
  return `${lines.join('\n')}`
}

/** The cleaned transcript's file name: the original name with "_cleaned" and the chosen extension. */
export function cleanedTranscriptName(fileName: string, extension: 'txt' | 'md'): string {
  return `${fileName.replace(/\.[a-z0-9]+$/i, '')}_cleaned.${extension}`
}
