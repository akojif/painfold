// Interview transcripts (Stage 5, #87): VTT and SRT subtitle files and plain
// text transcripts, read into turns. A turn is one speaker's piece of text
// with its speaker label and time kept apart from the text, so the detectors
// never see a timestamp and a speaker can be replaced on its own.
import { decodeText } from './decode.ts'

export type Turn = {
  /** Position in the transcript, counted from 0. */
  index: number
  /** The speaker label as written ("Anna", "Interviewer"), if any. */
  speaker?: string
  /** Seconds from the start, if the file has times. */
  start?: number
  end?: number
  text: string
}

export type Transcript = { format: 'vtt' | 'srt' | 'text', turns: Turn[] }

/** "hh:mm:ss.mmm", "mm:ss.mmm", "hh:mm:ss,mmm" (SRT) or "mm:ss" as seconds; undefined when it is not a time. */
export function parseTime(value: string): number | undefined {
  const match = value.trim().match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?$/)
  if (!match) return undefined
  const [, hours, minutes, seconds, fraction] = match
  return Number(hours ?? 0) * 3600 + Number(minutes) * 60 + Number(seconds) + (fraction ? Number(fraction.padEnd(3, '0')) / 1000 : 0)
}

// A speaker label: at most 40 characters, with a letter, no sentence
// punctuation, before a colon that is followed by a space (or ends the line).
// "https://" and "Note:" style words are not speakers.
const SPEAKER = /^([^\n:]{1,40}?):(?:\s+|$)/
const NOT_A_SPEAKER = new Set(['http', 'https', 'note', 'hinweis', 'anmerkung', 'ps', 'p.s'])
function splitSpeaker(line: string): { speaker?: string, text: string } {
  const match = line.match(SPEAKER)
  if (!match) return { text: line.trim() }
  const speaker = match[1]!.trim()
  if (!/\p{L}/u.test(speaker) || /[.!?]$/.test(speaker) || NOT_A_SPEAKER.has(speaker.toLowerCase())) return { text: line.trim() }
  return { speaker, text: line.slice(match[0].length).trim() }
}

// Only WebVTT's own tags are dropped (voice, class, bold, italic, underline, ruby, language, timestamps); anything else in angle brackets, such as an address, is text.
const stripTags = (text: string) => text.replace(/<\/?(?:v|c|b|i|u|ruby|rt|lang)(?:[.\s][^>]*)?>|<\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?>/g, '')

/** The text of a VTT or SRT cue: a voice tag or a "Name:" prefix gives the speaker; other tags are dropped. */
function cueText(lines: readonly string[]): { speaker?: string, text: string } {
  const joined = lines.join(' ').trim()
  const voice = joined.match(/^<v(?:\.[^\s>]*)?\s+([^>]+)>/)
  if (voice) return { speaker: voice[1]!.trim(), text: stripTags(joined.slice(voice[0].length)).replace(/\s+/g, ' ').trim() }
  return splitSpeaker(stripTags(joined).replace(/\s+/g, ' '))
}

const TIME_LINE = /^(\S+)\s+-->\s+(\S+)/

/** WebVTT: the header, then cues of a time line and text lines, separated by blank lines; notes and styles are skipped. */
export function parseVtt(text: string): Turn[] {
  const turns: Turn[] = []
  for (const block of text.replace(/^\uFEFF/, '').split(/\r?\n\r?\n+/)) {
    const lines = block.split(/\r?\n/).filter(line => line.trim() !== '')
    const at = lines.findIndex(line => TIME_LINE.test(line))
    if (at === -1) continue
    const [, from, to] = lines[at]!.match(TIME_LINE)!
    const cue = cueText(lines.slice(at + 1))
    if (cue.text === '') continue
    turns.push({ index: turns.length, ...cue, start: parseTime(from!), end: parseTime(to!) })
  }
  return turns
}

/** SubRip: numbered blocks with a time line and text lines. */
export function parseSrt(text: string): Turn[] {
  return parseVtt(text)
}

// A line of a plain-text transcript may start with a time: "[00:12:03]", "(12:03)" or "00:12:03".
const LEADING_TIME = /^[[(]?(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)[\])]?\s*[-–]?\s*/

/**
 * Plain text: a turn starts at a line with a speaker label ("Anna: …"),
 * optionally after a time; lines without one continue the turn before. When
 * no line has a speaker, every paragraph is a turn.
 */
export function parseTextTranscript(text: string): Turn[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  const turns: Turn[] = []
  let current: Turn | undefined
  const spoken = lines.some(line => splitSpeaker(line.replace(LEADING_TIME, '')).speaker !== undefined)
  for (const raw of lines) {
    const line = raw.trim()
    if (line === '') {
      if (!spoken) current = undefined
      continue
    }
    const timed = line.match(LEADING_TIME)
    const start = timed ? parseTime(timed[1]!) : undefined
    const rest = timed ? line.slice(timed[0].length) : line
    const { speaker, text: body } = spoken ? splitSpeaker(rest) : { text: rest }
    if (speaker !== undefined || current === undefined) {
      current = { index: turns.length, ...(speaker === undefined ? {} : { speaker }), ...(start === undefined ? {} : { start }), text: body }
      turns.push(current)
    }
    else {
      current.text = `${current.text} ${body}`.trim()
    }
  }
  return turns.filter(turn => turn.text !== '')
}

/** A transcript file as turns, by its format id from the registry. */
export function readTranscript(name: string, bytes: Uint8Array): Transcript {
  const { text } = decodeText(bytes)
  const extension = name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? ''
  if (extension === 'vtt' || /^\uFEFF?WEBVTT/.test(text)) return { format: 'vtt', turns: parseVtt(text) }
  if (extension === 'srt') return { format: 'srt', turns: parseSrt(text) }
  return { format: 'text', turns: parseTextTranscript(text) }
}

/** The speakers in order of first appearance. */
export const speakersOf = (transcript: Transcript): string[] => [...new Set(transcript.turns.flatMap(turn => (turn.speaker === undefined ? [] : [turn.speaker])))]
