import { describe, expect, it } from 'vitest'
import { composeTranscripts, evaluateTranscripts, random, SPEAKERS } from '../../scripts/eval-transcripts'
import type { EvalItem } from '../../scripts/eval'

// The transcript evaluation (#87) on invented items; the real run uses data/eval/.
const item = (id: string, lang: 'de' | 'en', text: string, spans: EvalItem['spans'] = []): EvalItem => ({ id, lang, text, spans })
const items: EvalItem[] = [
  item('a', 'en', 'Write to anna@example.com please.', [{ start: 9, end: 25, type: 'EMAIL', text: 'anna@example.com' }]),
  item('b', 'en', 'The export is slow.'),
  item('c', 'en', 'Call +43 660 1234567 today.', [{ start: 5, end: 20, type: 'PHONE', text: '+43 660 1234567' }]),
  item('d', 'de', 'Bitte an max@example.com schreiben.', [{ start: 9, end: 24, type: 'EMAIL', text: 'max@example.com' }]),
  item('e', 'de', 'Der Export hängt.'),
]

describe('composing transcripts', () => {
  it('is deterministic, keeps every text once as a turn, and gives each transcript two or three speakers from the list', () => {
    const first = composeTranscripts(items, 7, 3)
    expect(composeTranscripts(items, 7, 3)).toEqual(first)
    expect(first.flatMap(transcript => transcript.turns.map(turn => turn.id)).sort()).toEqual(['a', 'b', 'c', 'd', 'e'])
    for (const transcript of first) {
      const speakers = new Set(transcript.turns.map(turn => turn.speaker))
      expect(speakers.size).toBeGreaterThanOrEqual(Math.min(2, transcript.turns.length))
      for (const speaker of speakers) expect(SPEAKERS[transcript.lang]).toContain(speaker)
      expect(transcript.vtt.startsWith('WEBVTT\n\n00:00:00.000 --> 00:00:04.000\n<v ')).toBe(true)
      expect(transcript.text.split('\n')).toHaveLength(transcript.turns.length)
    }
    expect(random(1)()).toBe(random(1)())
  })
})

describe('evaluating transcripts', () => {
  const cases = composeTranscripts(items, 7, 3)

  it('finds the labelled values through the real parser and adapter, and every speaker label', () => {
    const vtt = evaluateTranscripts(cases, undefined, 'vtt')
    expect(vtt.scores.byType.get('EMAIL')!.en).toMatchObject({ labelled: 1, found: 1 })
    expect(vtt.scores.byType.get('EMAIL')!.de).toMatchObject({ labelled: 1, found: 1 })
    expect(vtt.scores.byType.get('PHONE')!.en).toMatchObject({ labelled: 1, found: 1 })
    expect(vtt.scores.anyType.en.labelled).toBe(2)
    expect(vtt.speakers.en).toMatchObject({ labelled: 3, found: 3 })
    expect(vtt.intact.en).toMatchObject({ labelled: 3, found: 3 })
    expect(vtt.intact.de).toMatchObject({ labelled: 2, found: 2 })
  })

  it('counts a turn that plain text splits at a line looking like a speaker as not intact', () => {
    const tricky = [item('x', 'en', 'Anna said:\nSupport: never answers.'), item('y', 'en', 'Fine.')]
    const text = evaluateTranscripts(composeTranscripts(tricky, 1, 2), undefined, 'text')
    expect(text.intact.en.labelled).toBe(2)
    expect(text.intact.en.found).toBeLessThan(2)
    const vtt = evaluateTranscripts(composeTranscripts(tricky, 1, 2), undefined, 'vtt')
    expect(vtt.intact.en).toMatchObject({ labelled: 2, found: 2 })
  })
})
