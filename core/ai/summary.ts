// The report's summary and opportunities (#215): chosen by the counts, never
// written by the AI. The sentences are templates filled with the numbers
// counted in themes.ts; the "How might we" questions carry the theme's own
// name, and the next step is a rule over its share and intensity.
import { KINDS, type Kind } from './merge.ts'
import type { Report } from './results.ts'
import { MIN_CELL, type Growing, type ThemeItems } from './segments.ts'
import type { Theme } from './themes.ts'

/** The themes worth a segment row or a trend line: at least MIN_CELL texts, the most texts first, up to this many per kind. */
export const ROWS_PER_KIND = 4
/** The themes followed over time. */
export const TREND_THEMES = 6
export function strongThemes(themes: Readonly<Record<Kind, readonly Theme[]>>): Array<Theme & ThemeItems> {
  return KINDS.flatMap(kind => [...themes[kind]].filter(theme => theme.count >= MIN_CELL).sort((a, b) => b.count - a.count).slice(0, ROWS_PER_KIND))
}

export type Finding
  = | { key: 'topPain' | 'topJob' | 'topGain', theme: Theme }
    | { key: 'growing' | 'isNew', entry: Growing }

export const FINDINGS = 3

/**
 * The three most important findings: the most frequent pain, the most
 * frequent job, then the theme that grew most between the last two periods
 * (new themes first), or, without dates, the most frequent gain. Only themes
 * with enough texts count; with fewer themes there are fewer findings.
 */
export function summaryOf(report: Report, growing: readonly Growing[]): Finding[] {
  const top = (kind: Kind): Theme | undefined => report.sections.find(section => section.kind === kind)?.main[0]
  const findings: Finding[] = []
  const pain = top('pains')
  const job = top('jobs')
  const gain = top('gains')
  if (pain) findings.push({ key: 'topPain', theme: pain })
  if (job) findings.push({ key: 'topJob', theme: job })
  // What grew, unless it is already named above: the same theme twice says nothing new.
  const named = new Set(findings.flatMap(finding => ('theme' in finding ? [`${finding.theme.kind}:${finding.theme.name}`] : [])))
  const grown = [...growing].filter(entry => !named.has(`${entry.kind}:${entry.name}`)).sort((a, b) => Number(b.isNew) - Number(a.isNew) || (b.after - b.before) - (a.after - a.before))[0]
  if (grown) findings.push({ key: grown.isNew ? 'isNew' : 'growing', entry: grown })
  else if (gain) findings.push({ key: 'topGain', theme: gain })
  return findings.slice(0, FINDINGS)
}

export type Step = 'investigate' | 'quickFix' | 'roadmap'
export type Opportunity = { kind: 'pains' | 'gains', theme: Theme, step: Step }

/** How many of the strongest pains and gains become questions. */
export const OPPORTUNITIES = { pains: 3, gains: 2 } as const
/** A theme is widespread from this share of the largest pain's or gain's share, narrow below this share of it. */
export const WIDESPREAD = 0.5
export const NARROW = 0.25
const STRONG = 2.5
const MILD = 1.5

/**
 * The suggested next step, from the counts alone: widespread (at least half
 * the share of the largest pain or gain) and strongly felt is a roadmap
 * candidate; narrow (under a quarter of it) and mildly felt is a quick fix;
 * the rest asks for a closer look first.
 */
export function stepOf(theme: Theme, largestShare: number): Step {
  const relative = largestShare > 0 ? theme.share / largestShare : 0
  if (relative >= WIDESPREAD && theme.intensity >= STRONG) return 'roadmap'
  if (relative < NARROW && theme.intensity < MILD) return 'quickFix'
  return 'investigate'
}

/** The strongest pains and gains with enough texts, each framed for the team's value map. */
export function opportunitiesOf(report: Report): Opportunity[] {
  const mainOf = (kind: 'pains' | 'gains') => report.sections.find(section => section.kind === kind)?.main ?? []
  const largest = Math.max(0, ...(['pains', 'gains'] as const).flatMap(kind => mainOf(kind).map(theme => theme.share)))
  return (['pains', 'gains'] as const).flatMap(kind => mainOf(kind).slice(0, OPPORTUNITIES[kind]).map(theme => ({ kind, theme, step: stepOf(theme, largest) })))
}
