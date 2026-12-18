import { describe, expect, it } from 'vitest'
import { DEFAULT_SORT, explorerRows, filterRows, levelOf, NO_FILTERS, sortRows, toggleSort } from '../../core/ai/explorer'
import type { Theme } from '../../core/ai/themes'

// The report's explorer (#211): rows, filters and sorting over the counted themes. Every value is invented.

const theme = (kind: Theme['kind'], name: string, count: number, intensity: number, negative = 0, quote?: string): Theme => ({
  kind, name, labels: [name], items: Array.from({ length: count }, (_, i) => `${name}-${i}`), count, share: count / 40, intensity, confidence: count >= 5 ? 'enough' : 'low',
  quotes: quote ? [{ item: `${name}-0`, quote, intensity: 3 }] : [], sentiment: { negative, neutral: count - negative, positive: 0, mixed: 0 }, types: { 'bug': 0, 'feature request': 0, 'question': 0, 'praise': 0, 'complaint': 0, 'other': 0 },
})
const themes = {
  jobs: [theme('jobs', 'Export reports', 40, 1.2, 4, 'I export every week')],
  pains: [theme('pains', 'Slow exports', 12, 2.8, 10), theme('pains', 'Rare glitch', 2, 3, 2)],
  gains: [theme('gains', 'Dark mode', 6, 1.8, 0), theme('gains', 'Autosave', 6, 2.0, 5)],
}

describe('explorerRows', () => {
  it('lists every theme from 5 texts with its level, negative share and strongest quote', () => {
    const rows = explorerRows(themes)
    expect(rows.map(row => row.theme.name)).toEqual(['Export reports', 'Slow exports', 'Dark mode', 'Autosave'])
    expect(rows[0]).toMatchObject({ kind: 'jobs', level: 'mild', negative: 0.1, quote: 'I export every week' })
    expect(rows[1]).toMatchObject({ level: 'strong', negative: 10 / 12 })
    expect(rows[2]!.quote).toBeUndefined()
    expect([levelOf(1), levelOf(1.5), levelOf(2.5)]).toEqual(['mild', 'moderate', 'strong'])
  })
})

describe('filterRows', () => {
  const rows = explorerRows(themes)
  it('narrows by kind, level, confidence and mostly negative, and all together', () => {
    expect(filterRows(rows, NO_FILTERS)).toHaveLength(4)
    expect(filterRows(rows, { ...NO_FILTERS, kind: 'gains' }).map(row => row.theme.name)).toEqual(['Dark mode', 'Autosave'])
    expect(filterRows(rows, { ...NO_FILTERS, level: 'strong' }).map(row => row.theme.name)).toEqual(['Slow exports'])
    expect(filterRows(rows, { ...NO_FILTERS, confidence: 'low' })).toHaveLength(0)
    expect(filterRows(rows, { ...NO_FILTERS, mostlyNegative: true }).map(row => row.theme.name)).toEqual(['Slow exports', 'Autosave'])
    expect(filterRows(rows, { kind: 'gains', level: 'any', confidence: 'enough', mostlyNegative: true }).map(row => row.theme.name)).toEqual(['Autosave'])
  })
})

describe('sortRows and toggleSort', () => {
  const rows = explorerRows(themes)
  it('sorts by texts first by default, ties by texts then name, and by any column either way', () => {
    expect(sortRows(rows, DEFAULT_SORT).map(row => row.theme.name)).toEqual(['Export reports', 'Slow exports', 'Autosave', 'Dark mode'])
    expect(sortRows(rows, { column: 'intensity', direction: 'descending' }).map(row => row.theme.name)).toEqual(['Slow exports', 'Autosave', 'Dark mode', 'Export reports'])
    expect(sortRows(rows, { column: 'theme', direction: 'ascending' }).map(row => row.theme.name)).toEqual(['Autosave', 'Dark mode', 'Export reports', 'Slow exports'])
    expect(sortRows(rows, { column: 'negative', direction: 'descending' })[0]!.theme.name).toBe('Slow exports')
    expect(sortRows(rows, { column: 'kind', direction: 'ascending' }).map(row => row.kind)).toEqual(['jobs', 'pains', 'gains', 'gains'])
  })

  it('flips the same column and starts a new one with its natural direction', () => {
    expect(toggleSort(DEFAULT_SORT, 'count')).toEqual({ column: 'count', direction: 'ascending' })
    expect(toggleSort(DEFAULT_SORT, 'theme')).toEqual({ column: 'theme', direction: 'ascending' })
    expect(toggleSort(DEFAULT_SORT, 'share')).toEqual({ column: 'share', direction: 'descending' })
  })
})
