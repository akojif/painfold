import { describe, expect, it } from 'vitest'
import { detect, DETECTORS } from '../../core/detect'
import { compilePattern, customDetector, type CustomPattern, MAX_PATTERN_LENGTH, patternDetectors, simpleToRegExp } from '../../core/detect/custom'
import { handleDetectRequest, type DetectResponse } from '../../core/detect/worker-protocol'
import { removedByKind } from '../../core/export/csv'
import { labelWord, PlaceholderMap, redact, valueKey } from '../../core/redact/placeholders'
import { Review } from '../../core/review/review'

const customer: CustomPattern = { id: 'p1', name: 'Customer number', source: 'KD-#####', kind: 'simple' }
const contract: CustomPattern = { id: 'p2', name: 'Vertragsnummer', source: 'V/####/*', kind: 'simple' }
const ticket: CustomPattern = { id: 'p3', name: 'Ticket', source: '\\bINC\\d{4}\\b', kind: 'regex' }

const values = (pattern: CustomPattern, text: string) => {
  const compiled = compilePattern(pattern)
  if (!compiled.ok) throw new Error(compiled.problem)
  return customDetector(pattern, compiled.regex).detect(text).map(found => found.value)
}

describe('the simple form', () => {
  it('turns # into a digit, ? into a letter and * into anything up to a space, the rest literal', () => {
    expect(simpleToRegExp('KD-#####')).toBe('(?<![\\p{L}\\p{N}])KD-\\p{N}\\p{N}\\p{N}\\p{N}\\p{N}(?![\\p{L}\\p{N}])')
    expect(simpleToRegExp('(ID) ?.*')).toBe('(?<![\\p{L}\\p{N}])\\(ID\\)\\s+\\p{L}\\.\\S*(?<![.,;:!?)\\]}\'"»”])(?![\\p{L}\\p{N}])')
  })

  it.each([
    ['Kunde KD-48213 meldet sich erneut.', ['KD-48213']],
    ['kd-48213 (small letters)', ['kd-48213']],
    ['Two: KD-48213 and KD-00001.', ['KD-48213', 'KD-00001']],
    ['Nicht XKD-48213, nicht KD-482130, nicht KD-4821.', []],
  ])('finds the customer number in %j', (text, expected) => {
    expect(values(customer, text)).toEqual(expected)
  })

  it('lets * run to the next space and keeps slashes literal', () => {
    expect(values(contract, 'Vertrag V/2024/0917 wurde gekündigt, V/2023/A-7 auch.')).toEqual(['V/2024/0917', 'V/2023/A-7'])
    expect(values(contract, 'Siehe V/2024/0917. Danke (V/2024/0918).')).toEqual(['V/2024/0917', 'V/2024/0918'])
    expect(values(contract, 'V/20/0917 ist zu kurz')).toEqual([])
  })
})

describe('compilePattern', () => {
  it('runs a regular expression as written, with the u flag', () => {
    expect(values(ticket, 'Tickets INC0042 and INC12345; inc0042 stays.')).toEqual(['INC0042'])
  })

  it.each([
    [{ name: '', source: 'KD-#####', kind: 'simple' }, 'name-missing'],
    [{ name: 'X'.repeat(41), source: 'KD-#####', kind: 'simple' }, 'name-missing'],
    [{ name: 'Empty', source: '   ', kind: 'simple' }, 'empty'],
    [{ name: 'Long', source: '#'.repeat(MAX_PATTERN_LENGTH + 1), kind: 'simple' }, 'too-long'],
    [{ name: 'Broken', source: '(', kind: 'regex' }, 'invalid'],
    [{ name: 'Escape', source: 'KD\\-\\d+', kind: 'regex' }, 'invalid'],
    [{ name: 'Anything', source: '*', kind: 'simple' }, 'matches-anything'],
    [{ name: 'Anything', source: '.*', kind: 'regex' }, 'matches-anything'],
  ] as const)('reports the problem with %j', (pattern, problem) => {
    expect(compilePattern(pattern)).toEqual({ ok: false, problem })
  })

  it('leaves a pattern with a problem out of the detectors', () => {
    expect(patternDetectors([customer, { id: 'x', name: 'Broken', source: '(', kind: 'regex' }])).toHaveLength(1)
  })
})

describe('custom findings next to the built-in rules', () => {
  it('carries the pattern\'s name as the label', () => {
    const [found] = patternDetectors([customer])[0]!.detect('KD-48213')
    expect(found).toMatchObject({ type: 'CUSTOM', label: 'Customer number', start: 0, end: 8 })
  })

  it('loses to a longer built-in finding over the same span', () => {
    const text = 'IBAN AT61 1904 3002 3457 3201 and 4711'
    const digits: CustomPattern = { id: 'd', name: 'Digits', source: '####', kind: 'simple' }
    expect(detect(text, patternDetectors([digits])).map(found => found.value)).toEqual(['1904', '3002', '3457', '3201', '4711'])
    expect(detect(text, [...DETECTORS, ...patternDetectors([digits])]).map(found => found.type)).toEqual(['IBAN', 'CUSTOM'])
  })

  it('reaches the worker with the request and is counted in a survey', () => {
    const sent: DetectResponse[] = []
    const items = [{ id: 'a', text: 'KD-48213 wrote to anna@example.com' }, { id: 'b', text: 'nothing here' }]
    handleDetectRequest({ kind: 'detect', id: 1, items, patterns: [customer] }, response => sent.push(response))
    const result = sent.find(response => response.kind === 'result')
    expect(result?.kind === 'result' && result.items[0]?.detections.map(found => [found.type, found.label])).toEqual([['CUSTOM', 'Customer number'], ['EMAIL', undefined]])
    handleDetectRequest({ kind: 'survey', id: 2, items, patterns: [customer] }, response => sent.push(response))
    const survey = sent.find(response => response.kind === 'survey')
    expect(survey?.kind === 'survey' && survey.counts).toEqual([{ id: 'a', counts: { CUSTOM: 1, EMAIL: 1 } }])
  })
})

describe('placeholders for custom findings', () => {
  it('uses the pattern\'s name as the word, numbered per pattern, the same for the same value', () => {
    const map = new PlaceholderMap()
    expect(map.placeholderFor('CUSTOM', 'KD-48213', 'Customer number')).toBe('[CUSTOMER_NUMBER_1]')
    expect(map.placeholderFor('CUSTOM', 'kd-48213', 'Customer number')).toBe('[CUSTOMER_NUMBER_2]')
    expect(map.placeholderFor('CUSTOM', 'KD-48213', 'Customer number')).toBe('[CUSTOMER_NUMBER_1]')
    expect(map.placeholderFor('CUSTOM', 'V/2024/0917', 'Vertragsnummer')).toBe('[VERTRAGSNUMMER_1]')
    expect(map.placeholderFor('EMAIL', 'a@example.com')).toBe('[EMAIL_1]')
  })

  it.each([
    ['Customer number', 'CUSTOMER_NUMBER'],
    ['Kundennummer', 'KUNDENNUMMER'],
    ['Vertrags-Nr.', 'VERTRAGS_NR'],
    ['Nº client', 'NO_CLIENT'],
    ['Auftragsnummer (alt)', 'AUFTRAGSNUMMER_ALT'],
    ['***', 'CUSTOM'],
  ])('writes %j as %s', (label, word) => {
    expect(labelWord(label)).toBe(word)
  })

  it('keys the same value under different patterns apart, and built-in keys as before', () => {
    expect(valueKey('CUSTOM', '12345', 'Customer number')).not.toBe(valueKey('CUSTOM', '12345', 'Ticket'))
    expect(valueKey('EMAIL', 'A@example.com')).toBe('EMAIL\u0000a@example.com')
  })

  it('redacts with the pattern\'s word', () => {
    const text = 'KD-48213 again KD-48213, then V/2024/0917.'
    const detections = detect(text, patternDetectors([customer, contract]))
    expect(redact(text, detections, new PlaceholderMap())).toBe('[CUSTOMER_NUMBER_1] again [CUSTOMER_NUMBER_1], then [VERTRAGSNUMMER_1].')
  })

  it('flows through the review into the cleaned text', () => {
    const items = [{ id: 'a', text: 'KD-48213 called', unit: 'u1' }]
    const detections = detect(items[0]!.text, patternDetectors([customer]))
    const review = new Review(items, [{ id: 'a', detections }])
    expect(review.findings[0]).toMatchObject({ type: 'CUSTOM', label: 'Customer number' })
    expect(review.placeholderFor(review.findings[0]!)).toBe('[CUSTOMER_NUMBER_1]')
    expect(review.cleanedItem('a')).toBe('[CUSTOMER_NUMBER_1] called')
  })

  it('is counted per pattern in the cleaning report, next to the types', () => {
    const items = [{ id: 'a', text: 'KD-48213 and KD-00001, V/2024/0917, anna@example.com', unit: 'u1' }]
    const detections = detect(items[0]!.text, [...DETECTORS, ...patternDetectors([customer, contract])])
    const review = new Review(items, [{ id: 'a', detections }])
    expect(removedByKind(review)).toEqual([
      { type: 'CUSTOM', label: 'Customer number', count: 2 },
      { type: 'CUSTOM', label: 'Vertragsnummer', count: 1 },
      { type: 'EMAIL', count: 1 },
    ])
  })
})
