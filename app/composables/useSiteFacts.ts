import accuracy from '~~/data/eval/accuracy.json'
import analysisResults from '~~/data/eval/analysis/results.json'
import type { AnalysisResults } from '~~/scripts/analysis-results'
import type { AccuracyData } from '~~/scripts/eval'

// The figures the website quotes, read from the stored evaluation results the
// Accuracy page is built from (data/eval/accuracy.json, written by `npm run
// eval -- --write`, and the analysis evaluation's results): never typed.
type Counts = { labelled: number, found: number }
const share = (counts: Counts) => (counts.labelled === 0 ? 0 : counts.found / counts.labelled)
const both = (byLang: Record<'de' | 'en', Counts>) => ({ labelled: byLang.de.labelled + byLang.en.labelled, found: byLang.de.found + byLang.en.found })
const sum = (all: Counts[]) => all.reduce((total, counts) => ({ labelled: total.labelled + counts.labelled, found: total.found + counts.found }), { labelled: 0, found: 0 })

export function useSiteFacts() {
  const data = accuracy as AccuracyData
  const { names } = data
  /** The share of test names removed, over every group and both languages. */
  const namesRemoved = share(sum(names.groups.map(group => both(names.removal[group]!))))
  /** The weakest name-origin group's removal share. */
  const weakestGroup = Math.min(...names.groups.map(group => share(both(names.removal[group]!))))
  const groups = names.groups.length
  // The analysis evaluation (#129): recall per kind over the published runs, hits over labelled mentions.
  const analysis = publishedAnalysis(analysisResults as AnalysisResults)
  const rate = (kind: 'pains' | 'gains') => {
    const runs = ANALYSIS_LANGS.flatMap(lang => (analysis.runs[lang] ? [analysis.runs[lang]!.scores.tags[kind].recall] : []))
    const hits = runs.reduce((total, run) => total + run.hits, 0)
    const of = runs.reduce((total, run) => total + run.of, 0)
    return of === 0 ? undefined : hits / of
  }
  return { namesRemoved, weakestGroup, groups, painsFound: rate('pains'), gainsFound: rate('gains'), target: data.target }
}
