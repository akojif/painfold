import { describe, expect, it } from 'vitest'
import { reportOf } from '../../core/ai/results'
import type { Growing } from '../../core/ai/segments'
import { opportunitiesOf, stepOf, strongThemes, summaryOf } from '../../core/ai/summary'
import { SENTIMENTS, TYPES } from '../../core/ai/tagging'
import type { Theme } from '../../core/ai/themes'

// The summary and the opportunities (#215) come from the counts, with invented themes.
const theme = (kind: Theme['kind'], name: string, count: number, intensity: number, total = 100): Theme => ({
  kind, name, labels: [name], items: Array.from({ length: count }, (_, i) => `${name}-${i}`), count, share: count / total, intensity,
  confidence: count >= 5 ? 'enough' : 'low', quotes: [], sentiment: Object.fromEntries(SENTIMENTS.map(key => [key, 0])) as Theme['sentiment'], types: Object.fromEntries(TYPES.map(key => [key, 0])) as Theme['types'],
})
const themes = {
  jobs: [theme('jobs', 'Export reports', 40, 2), theme('jobs', 'Pay by card', 12, 1.2)],
  pains: [theme('pains', 'Slow exports', 30, 2.8), theme('pains', 'Login keeps failing', 9, 1.4), theme('pains', 'Odd totals', 6, 1.2), theme('pains', 'Typo', 2, 1)],
  gains: [theme('gains', 'A dark theme', 15, 1.3), theme('gains', 'Faster support', 5, 2.6)],
}
const report = reportOf(themes)

describe('the summary', () => {
  it('names the most frequent pain, the most frequent job and the most frequent gain, in that order', () => {
    expect(summaryOf(report, []).map(finding => ('entry' in finding ? finding.key : `${finding.key}:${finding.theme.name}`))).toEqual(['topPain:Slow exports', 'topJob:Export reports', 'topGain:A dark theme'])
  })

  it('puts the theme that grew most in third place when there are periods, a new theme first', () => {
    const grown: Growing[] = [
      { theme: 'pains:Odd totals', kind: 'pains', name: 'Odd totals', before: 1, after: 5, isNew: false },
      { theme: 'gains:Faster support', kind: 'gains', name: 'Faster support', before: 0, after: 3, isNew: true },
    ]
    const third = summaryOf(report, grown)[2]
    expect(third).toEqual({ key: 'isNew', entry: grown[1] })
    expect(summaryOf(report, [grown[0]!])[2]).toEqual({ key: 'growing', entry: grown[0] })
    // A theme already named stays out of the third place.
    const same: Growing = { theme: 'pains:Slow exports', kind: 'pains', name: 'Slow exports', before: 10, after: 20, isNew: false }
    expect(summaryOf(report, [same])[2]).toEqual({ key: 'topGain', theme: themes.gains[0] })
  })

  it('skips what has too few texts, and has fewer findings when a kind is empty', () => {
    const only = reportOf({ jobs: [], pains: [theme('pains', 'Typo', 2, 1)], gains: [theme('gains', 'A dark theme', 15, 1.3)] })
    expect(summaryOf(only, []).map(finding => finding.key)).toEqual(['topGain'])
  })
})

describe('the opportunities', () => {
  it('take the three strongest pains and two strongest gains with enough texts, each with a next step', () => {
    expect(opportunitiesOf(report).map(entry => `${entry.kind}:${entry.theme.name}:${entry.step}`)).toEqual([
      'pains:Slow exports:roadmap', 'pains:Login keeps failing:investigate', 'pains:Odd totals:quickFix', 'gains:A dark theme:investigate', 'gains:Faster support:investigate',
    ])
  })

  it('suggest a roadmap candidate only when widespread (half the largest share) and strongly felt, a quick fix only when narrow (under a quarter) and mild', () => {
    expect(stepOf(theme('pains', 'a', 10, 2.5), 0.2)).toBe('roadmap')
    expect(stepOf(theme('pains', 'a', 9, 3), 0.2)).toBe('investigate')
    expect(stepOf(theme('pains', 'a', 4, 1.4), 0.2)).toBe('quickFix')
    expect(stepOf(theme('pains', 'a', 5, 1.4), 0.2)).toBe('investigate')
    expect(stepOf(theme('pains', 'a', 10, 1), 0.2)).toBe('investigate')
  })
})

describe('the strong themes', () => {
  it('are the ones with at least five texts, the most texts first, at most four per kind', () => {
    expect(strongThemes(themes).map(entry => entry.name)).toEqual(['Export reports', 'Pay by card', 'Slow exports', 'Login keeps failing', 'Odd totals', 'A dark theme', 'Faster support'])
  })
})
