// Transcript accuracy (#87): the labelled texts of data/eval/ composed into
// invented interviews, so no new evaluation text is written by anyone. Each
// labelled text becomes one turn with a speaker label from a fixed list; the
// gold labels are the text's own spans plus the speaker label. The transcript
// is written as VTT and as plain text, read back through the real parsers
// and the transcript adapter, and scored by value: a labelled value is found
// when a detection of its type holds it, a detection is correct when it holds
// a labelled value of its type. Speaker labels are scored on their own, and
// "intact" counts the turns the parser gave back as they were composed (the
// plain-text format can split a turn at a line that looks like a speaker).
import { detect } from '../core/detect/index.ts'
import type { Detection } from '../core/detect/types.ts'
import { readTranscript } from '../core/import/transcript.ts'
import { detectableItems, itemsFromTranscript, speakerDetections } from '../core/items/transcript.ts'
import { PII_TYPES, type PiiType } from '../core/pii-types.ts'
import type { EvalItem, Lang, Score, SetScores } from './eval.ts'

export const SPEAKERS: Record<Lang, readonly string[]> = {
  de: ['Moderatorin', 'Herr Huber', 'Frau Lindner', 'Interviewer', 'Kundin'],
  en: ['Interviewer', 'Anna Berger', 'Tom Reilly', 'Customer', 'Moderator'],
}
export const TURNS_PER_TRANSCRIPT = 8
export const SEED = 20261218

export type ComposedTurn = { id: string, speaker: string, text: string, spans: EvalItem['spans'] }
export type TranscriptCase = { lang: Lang, turns: ComposedTurn[], vtt: string, text: string }

/** A small deterministic generator (mulberry32), so the composition is the same on every run. */
export function random(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6D2B79F5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clock = (seconds: number) => `${String(Math.floor(seconds / 3600)).padStart(2, '0')}:${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}.000`

/** The labelled texts as interviews: shuffled per language, cut into transcripts, two or three speakers each, taking turns. */
export function composeTranscripts(items: readonly EvalItem[], seed = SEED, turnsPer = TURNS_PER_TRANSCRIPT): TranscriptCase[] {
  const next = random(seed)
  const cases: TranscriptCase[] = []
  for (const lang of ['de', 'en'] as const) {
    const pool = items.filter(item => item.lang === lang && item.text.trim() !== '')
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [pool[i], pool[j]] = [pool[j]!, pool[i]!]
    }
    for (let at = 0; at < pool.length; at += turnsPer) {
      const slice = pool.slice(at, at + turnsPer)
      const count = 2 + Math.floor(next() * 2)
      const offset = Math.floor(next() * SPEAKERS[lang].length)
      const speakers = Array.from({ length: count }, (_, k) => SPEAKERS[lang][(offset + k) % SPEAKERS[lang].length]!)
      const turns = slice.map((item, index) => ({ id: item.id, speaker: speakers[index % speakers.length]!, text: item.text, spans: item.spans }))
      // A cue cannot hold a blank line (it would end the cue), so a text's blank lines become line breaks.
      const vtt = `WEBVTT\n\n${turns.map((turn, index) => `${clock(index * 5)} --> ${clock(index * 5 + 4)}\n<v ${turn.speaker}>${turn.text.replace(/\n\s*\n+/g, '\n')}\n`).join('\n')}`
      const text = turns.map(turn => `${turn.speaker}: ${turn.text}`).join('\n')
      cases.push({ lang, turns, vtt, text })
    }
  }
  return cases
}

const normal = (text: string) => text.replace(/\s+/g, ' ').trim()
const holds = (value: string, labelled: string) => normal(value).includes(normal(labelled)) || normal(labelled).includes(normal(value))
const perLang = (): Record<Lang, Score> => ({ de: { labelled: 0, found: 0, detected: 0, correct: 0 }, en: { labelled: 0, found: 0, detected: 0, correct: 0 } })

export type TranscriptScores = {
  scores: SetScores
  /** Speaker labels: labelled per turn with a speaker, found when the adapter's finding holds the whole label. */
  speakers: Record<Lang, Score>
  /** Turns the parser gave back as composed: labelled is the turns composed, found the turns intact. */
  intact: Record<Lang, Score>
}

/** Reads each case in the given format through the real path and scores it by value. */
export function evaluateTranscripts(cases: readonly TranscriptCase[], find: (text: string) => Detection[] = detect, format: 'vtt' | 'text' = 'vtt'): TranscriptScores {
  const byType = new Map<PiiType, Record<Lang, Score>>(PII_TYPES.map(type => [type, perLang()]))
  const anyType = perLang()
  const speakers = perLang()
  const intact = perLang()
  for (const transcript of cases) {
    const read = readTranscript(format === 'vtt' ? 'interview.vtt' : 'interview.txt', new TextEncoder().encode(format === 'vtt' ? transcript.vtt : transcript.text))
    const set = itemsFromTranscript(read, 'replace')
    const found = new Map(speakerDetections(set).map(entry => [entry.id, entry.detections]))
    const lang = transcript.lang
    for (const [index, composed] of transcript.turns.entries()) {
      const turn = read.turns[index]
      intact[lang].labelled++
      if (turn && normal(turn.text) === normal(composed.text) && turn.speaker === composed.speaker) intact[lang].found++
      speakers[lang].labelled++
      const label = found.get(`speaker:${index}`) ?? []
      if (turn?.speaker === composed.speaker && label.some(detection => detection.type === 'NAME' && detection.value === composed.speaker)) speakers[lang].found++
      const detections = turn ? find(turn.text) : []
      for (const span of composed.spans) {
        byType.get(span.type)![lang].labelled++
        anyType[lang].labelled++
        if (detections.some(detection => detection.type === span.type && holds(detection.value, span.text))) byType.get(span.type)![lang].found++
        if (detections.some(detection => holds(detection.value, span.text))) anyType[lang].found++
      }
      for (const detection of detections) {
        byType.get(detection.type)![lang].detected++
        anyType[lang].detected++
        if (composed.spans.some(span => span.type === detection.type && holds(detection.value, span.text))) byType.get(detection.type)![lang].correct++
        if (composed.spans.some(span => holds(detection.value, span.text))) anyType[lang].correct++
      }
    }
  }
  void detectableItems
  return { scores: { byType, anyType }, speakers, intact }
}

const share = (score: Pick<Score, 'labelled' | 'found'>) => (score.labelled === 0 ? '–' : `${score.found}/${score.labelled}`)

/** The lines under the transcript table in docs/accuracy.md. */
export function transcriptLines(vtt: TranscriptScores, text: TranscriptScores, transcripts: number, turns: number): string {
  return [
    `${transcripts} transcripts with ${turns} turns, composed from the labelled texts above.`,
    `Speaker labels replaced (VTT): DE ${share(vtt.speakers.de)}, EN ${share(vtt.speakers.en)}.`,
    `Turns read intact: VTT DE ${share(vtt.intact.de)}, EN ${share(vtt.intact.en)}; plain text DE ${share(text.intact.de)}, EN ${share(text.intact.en)}.`,
  ].join('\n')
}
