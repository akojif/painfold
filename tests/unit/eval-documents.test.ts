import { describe, expect, it } from 'vitest'
import { composeDocuments, evaluateDocuments, PEOPLE } from '../../scripts/eval-documents'
import type { EvalItem } from '../../scripts/eval'

// The document evaluation (#88) on invented items; the real run uses data/eval/.
const item = (id: string, lang: 'de' | 'en', text: string, spans: EvalItem['spans'] = []): EvalItem => ({ id, lang, text, spans })
const items: EvalItem[] = [
  item('a', 'en', 'Write to anna@example.com please.', [{ start: 9, end: 25, type: 'EMAIL', text: 'anna@example.com' }]),
  item('b', 'en', 'The export is slow & <unhappy>.'),
  item('c', 'en', 'Call +43 660 1234567 today.', [{ start: 5, end: 20, type: 'PHONE', text: '+43 660 1234567' }]),
  item('d', 'de', 'Bitte an max@example.com schreiben.', [{ start: 9, end: 24, type: 'EMAIL', text: 'max@example.com' }]),
]

describe('composing documents', () => {
  it('is deterministic, keeps every text once as a paragraph, and carries invented metadata', () => {
    const first = composeDocuments(items, 3, 3)
    expect(composeDocuments(items, 3, 3)).toEqual(first)
    expect(first.flatMap(document => document.paragraphs.map(paragraph => paragraph.id)).sort()).toEqual(['a', 'b', 'c', 'd'])
    for (const document of first) {
      expect(document.metadataValues).toHaveLength(4)
      expect(PEOPLE[document.lang].some(name => document.metadataValues.includes(name))).toBe(true)
      expect(document.bytes.length).toBeGreaterThan(200)
    }
  })
})

describe('evaluating documents', () => {
  it('finds the labeled values through the real reader, reads every paragraph intact, and keeps the metadata out of the export', () => {
    const results = evaluateDocuments(composeDocuments(items, 3, 3))
    expect(results.scores.byType.get('EMAIL')!.en).toMatchObject({ labelled: 1, found: 1 })
    expect(results.scores.byType.get('EMAIL')!.de).toMatchObject({ labelled: 1, found: 1 })
    expect(results.scores.byType.get('PHONE')!.en).toMatchObject({ labelled: 1, found: 1 })
    expect(results.intact.en).toMatchObject({ labelled: 3, found: 3 })
    expect(results.intact.de).toMatchObject({ labelled: 1, found: 1 })
    expect(results.metadataKept.en).toMatchObject({ labelled: 4, found: 4 })
    expect(results.metadataKept.de).toMatchObject({ labelled: 4, found: 4 })
  })
})
