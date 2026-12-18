// The report's exports (v0.4, #187, #204): a CSV of the analysed texts with
// their themes, and the report as Markdown. Both are built only from what the
// report itself holds: the cleaned texts as they were sent, the rows' values
// kept as they are or cleaned, and the themes counted in code. Never the
// original file, never the review's list of removed values. The texts of the
// interface come in as strings, so the files read in the interface's language.
import type { Comparison } from './compare.ts'
import type { Kind } from './merge.ts'
import { KINDS, labelKey } from './merge.ts'
import { MIN_CELL, MIN_GROUP, OTHER, themeKey, type Growing, type Segmentation, type Trend } from './segments.ts'
import type { TaggedText } from './tagging.ts'
import type { Theme } from './themes.ts'
import type { Finding, Opportunity, Step } from './summary.ts'
import { neutralizeFormula } from '../export/csv.ts'

export const QUOTES_EXPORTED = 3

/** One analysed text: its short id, its place, its cleaned text and its row's values. */
export type ExportItem = { id: string, item: string, row: number, text: string, attributes: Readonly<Record<string, string>> }

export type ExportInput = {
  items: readonly ExportItem[]
  tagged: ReadonlyMap<string, TaggedText>
  themes: Readonly<Record<Kind, readonly Theme[]>>
}

export type CsvText = {
  id: string
  row: string
  text: string
  sentiment: string
  type: string
  kinds: Record<Kind, string>
  intensity: Record<1 | 2 | 3, string>
}

const quote = (cell: string) => (/[",\r\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell)
/** One CSV line: every cell quoted where needed and kept from reading as a formula in a spreadsheet. */
export const csvLine = (cells: readonly string[]) => cells.map(cell => quote(neutralizeFormula(cell))).join(',')

/** The kept columns present on any item, in the order they first appear. */
export function attributeColumns(items: readonly ExportItem[]): string[] {
  const columns: string[] = []
  for (const item of items) for (const name of Object.keys(item.attributes)) if (!columns.includes(name)) columns.push(name)
  return columns
}

/**
 * One row per text: its short id, its row, its cleaned text as it was sent,
 * the row's values, and per kind its themes with their intensity
 * ("Export reports (strong); Pay invoices (mild)"), then sentiment and type.
 * Theme names are the merged ones the report shows; a label in no theme is
 * its own theme, as in the report.
 */
export function themesCsv(input: ExportInput, text: CsvText): string {
  const columns = attributeColumns(input.items)
  // Which merged theme each label belongs to, per kind.
  const nameOf = {} as Record<Kind, Map<string, string>>
  for (const kind of KINDS) {
    nameOf[kind] = new Map()
    for (const theme of input.themes[kind]) for (const label of theme.labels) nameOf[kind].set(labelKey(label), theme.name)
  }
  const header = [text.id, text.row, text.text, ...columns, ...KINDS.map(kind => text.kinds[kind]), text.sentiment, text.type]
  const lines = [csvLine(header)]
  for (const item of input.items) {
    const tags = input.tagged.get(item.id)
    const kinds = KINDS.map((kind) => {
      const seen = new Map<string, 1 | 2 | 3>()
      for (const tag of tags?.[kind] ?? []) {
        const name = nameOf[kind].get(labelKey(tag.label)) ?? tag.label
        if ((seen.get(name) ?? 0) < tag.intensity) seen.set(name, tag.intensity)
      }
      return [...seen].map(([name, intensity]) => `${name} (${text.intensity[intensity]})`).join('; ')
    })
    lines.push(csvLine([item.id, String(item.row), item.text, ...columns.map(column => item.attributes[column] ?? ''), ...kinds, tags?.sentiment ?? '', tags?.type ?? '']))
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`
}

export type MarkdownText = {
  title: string
  /** "{n} texts analyzed with {model} on {date}." */
  lead: string
  several: string
  kinds: Record<Kind, { title: string, lead: string, none: string, few: string }>
  columns: { theme: string, texts: string, share: string, intensity: string, row: string }
  intensity: Record<'mild' | 'moderate' | 'strong', string>
  noQuote: string
  segments: { title: string, lead: string, by: string, overall: string, other: string, fewer: string, withoutValue: string, hidden: string, disclosure: string }
  trends: { title: string, lead: string, period: string, tooFew: string, growing: string, growingNone: string, change: string, isNew: string, noForecast: string }
  /** Compare (#293): "{a}", "{na}", "{b}", "{nb}" and "{cell}" are filled from the comparison. */
  compare: { title: string, lead: string, sides: string, difference: string, noDifference: string, hiddenThemes: string, note: string }
  /** The summary (#215): "{name}", "{n}", "{total}", "{share}", "{before}" and "{after}" are filled from the counts. */
  summary: { title: string, lead: string, topPain: string, topJob: string, topGain: string, growing: string, isNew: string }
  opportunities: { title: string, lead: string, question: Record<'pains' | 'gains', string>, basis: string, next: string, step: Record<Step, string>, why: Record<Step, string>, none: string }
  privacy: { title: string, lines: readonly string[] }
  accuracy: { title: string, lines: readonly string[] }
}

export type MarkdownInput = ExportInput & {
  findings: readonly Finding[]
  opportunities: readonly Opportunity[]
  segments: readonly Segmentation[]
  trend?: Trend
  /** The two groups chosen in the report's Compare section, with their names as shown there. */
  compare?: { comparison: Comparison, names: [string, string] }
  growing: readonly Growing[]
  trendThemes: readonly Theme[]
  rowOf: (item: string) => number | undefined
  format: { number: (value: number) => string, percent: (share: number) => string, decimal: (value: number) => string, date: (iso: string) => string }
}

const level = (mean: number): 'mild' | 'moderate' | 'strong' => (mean < 1.5 ? 'mild' : mean < 2.5 ? 'moderate' : 'strong')
const escapeCell = (value: string) => value.replaceAll('|', '\\|').replaceAll(/\r?\n/g, ' ')
const table = (header: readonly string[], rows: readonly (readonly string[])[]) => [
  `| ${header.map(escapeCell).join(' | ')} |`,
  `| ${header.map(() => '---').join(' | ')} |`,
  ...rows.map(row => `| ${row.map(escapeCell).join(' | ')} |`),
]
const fill = (template: string, values: Record<string, string>) => template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? `{${key}}`)

/** The report as Markdown: the themes with their numbers and quotes, segments, trends, the privacy report and the accuracy note. */
export function markdownReport(input: MarkdownInput, text: MarkdownText): string {
  const { number, percent, decimal } = input.format
  const lines: string[] = [`# ${text.title}`, '', text.lead, '', text.several, '']
  const total = input.tagged.size
  if (input.findings.length > 0) {
    lines.push(`## ${text.summary.title}`, '', text.summary.lead, '')
    for (const finding of input.findings) {
      if ('entry' in finding) lines.push(`- ${fill(text.summary[finding.key], { name: finding.entry.name, before: number(finding.entry.before), after: number(finding.entry.after) })}`)
      else lines.push(`- ${fill(text.summary[finding.key], { name: finding.theme.name, n: number(finding.theme.count), total: number(total), share: percent(finding.theme.share) })}`)
    }
    lines.push('')
  }
  for (const kind of KINDS) {
    const themes = input.themes[kind]
    const main = themes.filter(theme => theme.confidence === 'enough')
    const few = themes.filter(theme => theme.confidence === 'low')
    lines.push(`## ${text.kinds[kind].title}`, '', text.kinds[kind].lead, '')
    if (themes.length === 0) lines.push(text.kinds[kind].none, '')
    if (main.length > 0) {
      lines.push(...table([text.columns.theme, text.columns.texts, text.columns.share, text.columns.intensity], main.map(theme => [theme.name, number(theme.count), percent(theme.share), `${text.intensity[level(theme.intensity)]} ${decimal(theme.intensity)}`])), '')
      for (const theme of main) {
        lines.push(`### ${theme.name}`, '')
        const quotes = theme.quotes.slice(0, QUOTES_EXPORTED)
        if (quotes.length === 0) lines.push(text.noQuote, '')
        for (const entry of quotes) {
          const row = input.rowOf(entry.item)
          lines.push(`> ${entry.quote.replaceAll(/\r?\n/g, ' ')}`, `> ${row === undefined ? '' : fill(text.columns.row, { n: number(row) })}`.trimEnd(), '')
        }
      }
    }
    if (few.length > 0) {
      lines.push(fill(text.kinds[kind].few, { n: number(few.length), min: number(MIN_CELL) }), '', ...few.map(theme => `- ${theme.name} (${number(theme.count)})`), '')
    }
  }
  lines.push(`## ${text.opportunities.title}`, '', text.opportunities.lead, '')
  if (input.opportunities.length === 0) lines.push(text.opportunities.none, '')
  for (const entry of input.opportunities) {
    lines.push(`### ${fill(text.opportunities.question[entry.kind], { name: entry.theme.name })}`, '')
    lines.push(fill(text.opportunities.basis, { n: number(entry.theme.count), share: percent(entry.theme.share), intensity: `${text.intensity[level(entry.theme.intensity)]} ${decimal(entry.theme.intensity)}` }), '')
    lines.push(`${text.opportunities.next}: ${text.opportunities.step[entry.step]}. ${text.opportunities.why[entry.step]}`, '')
  }
  if (input.segments.length > 0) {
    lines.push(`## ${text.segments.title}`, '', fill(text.segments.lead, { group: number(MIN_GROUP), cell: number(MIN_CELL) }), '')
    for (const segmentation of input.segments) {
      const strong = KINDS.flatMap(kind => input.themes[kind].filter(theme => theme.count >= MIN_CELL))
      lines.push(`### ${fill(text.segments.by, { column: segmentation.column })}`, '')
      const header = [text.columns.theme, `${text.segments.overall} (${number(segmentation.total)})`, ...segmentation.groups.map(group => `${group.key === OTHER ? fill(text.segments.other, { n: number(segmentation.other.values) }) : group.label} (${number(group.count)})`)]
      const rows = strong.map(theme => [theme.name, `${number(theme.count)} ${percent(theme.share)}`, ...segmentation.groups.map((group) => {
        const cell = group.cells.get(themeKey(theme))
        return cell?.count === undefined ? fill(text.segments.fewer, { n: number(MIN_CELL) }) : `${number(cell.count)} ${percent(cell.share!)}`
      })])
      lines.push(...table(header, rows), '')
      if (segmentation.withoutValue > 0) lines.push(fill(text.segments.withoutValue, { n: number(segmentation.withoutValue) }), '')
      if (segmentation.hidden > 0) lines.push(fill(text.segments.hidden, { n: number(segmentation.hidden), group: number(MIN_GROUP) }), '')
    }
    lines.push(fill(text.segments.disclosure, { cell: number(MIN_CELL) }), '')
  }
  if (input.trend) {
    const { trend } = input
    lines.push(`## ${text.trends.title}`, '', fill(text.trends.lead, { column: trend.column, group: number(MIN_GROUP) }), '')
    const header = [text.trends.period, text.columns.texts, ...input.trendThemes.map(theme => theme.name)]
    const rows = trend.periods.map(period => [
      period.start === period.end ? input.format.date(period.start) : `${input.format.date(period.start)} – ${input.format.date(period.end)}`,
      number(period.count),
      ...input.trendThemes.map((theme) => {
        if (period.tooFew) return fill(text.trends.tooFew, { n: number(MIN_GROUP) })
        const cell = period.cells.get(themeKey(theme))
        return cell?.count === undefined ? fill(text.segments.fewer, { n: number(MIN_CELL) }) : `${number(cell.count)} ${percent(cell.share!)}`
      }),
    ])
    lines.push(...table(header, rows), '', `### ${text.trends.growing}`, '')
    if (input.growing.length === 0) lines.push(fill(text.trends.growingNone, { cell: number(MIN_CELL) }), '')
    else lines.push(...input.growing.map(entry => `- ${entry.name}: ${fill(text.trends.change, { before: number(entry.before), after: number(entry.after) })}${entry.isNew ? ` (${text.trends.isNew})` : ''}`), '')
    lines.push(text.trends.noForecast, '')
  }
  if (input.compare) {
    const { comparison, names } = input.compare
    const [nameA, nameB] = names
    lines.push(`## ${text.compare.title}`, '', fill(text.compare.lead, { group: number(MIN_GROUP), cell: number(MIN_CELL) }), '')
    lines.push(fill(text.compare.sides, { a: nameA, na: number(comparison.a.count), b: nameB, nb: number(comparison.b.count) }), '')
    const cellText = (cell: { count: number | undefined, share: number | undefined }) => (cell.count === undefined ? fill(text.segments.fewer, { n: number(MIN_CELL) }) : `${number(cell.count)} ${percent(cell.share!)}`)
    const signed = (difference: number) => `${difference > 0 ? '+' : difference < 0 ? '−' : '±'}${percent(Math.abs(difference))}`
    lines.push(...table(
      [text.columns.theme, `${nameA} (${number(comparison.a.count)})`, `${nameB} (${number(comparison.b.count)})`, text.compare.difference],
      comparison.themes.map(entry => [entry.name, cellText(entry.a), cellText(entry.b), entry.difference === undefined ? text.compare.noDifference : signed(entry.difference)]),
    ), '')
    if (comparison.hiddenThemes > 0) lines.push(fill(text.compare.hiddenThemes, { n: number(comparison.hiddenThemes), cell: number(MIN_CELL) }), '')
    lines.push(fill(text.compare.note, { cell: number(MIN_CELL) }), '')
  }
  lines.push(`## ${text.privacy.title}`, '', ...text.privacy.lines.map(line => `- ${line}`), '', `## ${text.accuracy.title}`, '', ...text.accuracy.lines, '')
  return `${lines.join('\n').trimEnd()}\n`
}

/** The export file names, from the cleaned file's base name. */
export function exportFileNames(cleanedFileName: string): { themes: string, report: string } {
  const base = cleanedFileName.replace(/\.[^.]+$/, '').replace(/_cleaned$/, '')
  return { themes: `${base}_themes.csv`, report: `${base}_report.md` }
}

/** The removed values of a review that appear in an export: must always be empty. */
export function leakedIntoExport(output: string, removed: readonly string[]): string[] {
  return removed.filter(value => value.length > 0 && output.includes(value))
}
