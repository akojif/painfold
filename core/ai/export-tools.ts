// Exports of the themes for Jira and Notion (#298): one row per theme that
// has at least 5 texts, with what the report knows about it, so a pain can
// become a ticket and a gain a page. Built only from the counts, the verified
// quotes and the cleaned text, like the other exports; never the original
// values. The texts of the interface come in as strings.
import { csvLine, QUOTES_EXPORTED } from './export.ts'
import type { Kind } from './merge.ts'
import { reportOf } from './results.ts'
import { stepOf, type Step } from './summary.ts'
import { LOW_CONFIDENCE_BELOW, type Theme } from './themes.ts'

export type Level = 'mild' | 'moderate' | 'strong'
export const level = (mean: number): Level => (mean < 1.5 ? 'mild' : mean < 2.5 ? 'moderate' : 'strong')

export type ToolExportInput = {
  themes: Readonly<Record<Kind, readonly Theme[]>>
  /** The row a text came from, for the quotes; nothing when unknown. */
  rowOf: (item: string) => number | undefined
  format: { number: (value: number) => string, percent: (share: number) => string, decimal: (value: number) => string }
}

/** Jira's CSV importer maps these standard fields by name, in any instance language. */
export const JIRA_COLUMNS = { summary: 'Summary', issueType: 'Issue Type', description: 'Description', labels: 'Labels', priority: 'Priority', task: 'Task', priorities: { mild: 'Low', moderate: 'Medium', strong: 'High' } } as const

export type ToolExportText = {
  kinds: Record<Kind, string>
  intensity: Record<Level, string>
  step: Record<Step, string>
  /** "How might we …" per kind that has one. */
  question: Record<'pains' | 'gains', string>
  /** "Row {n}" */
  row: string
  /** "{n} of texts ({share}), {intensity}" */
  basis: string
  /** "Suggested next step" */
  nextStep: string
  jira: { summary: string, issueType: string, description: string, labels: string, priority: string, task: string, priorities: Record<Level, string> }
  notion: { name: string, kind: string, texts: string, share: string, intensity: string, nextStep: string, quotes: string, question: string }
}

const fill = (template: string, values: Record<string, string>) => template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? `{${key}}`)

/** The themes with a count: jobs, pains and gains in the report's order. */
export function exportedThemes(themes: ToolExportInput['themes']): Theme[] {
  return reportOf(themes as Record<Kind, readonly Theme[]>).sections.flatMap(section => section.main)
}

function detailsOf(theme: Theme, input: ToolExportInput, text: ToolExportText) {
  const { largestShare } = reportOf(input.themes as Record<Kind, readonly Theme[]>)
  const step = theme.kind === 'pains' || theme.kind === 'gains' ? stepOf(theme, largestShare) : undefined
  const question = theme.kind === 'pains' || theme.kind === 'gains' ? fill(text.question[theme.kind], { name: theme.name }) : undefined
  const quotes = theme.quotes.slice(0, QUOTES_EXPORTED).map((entry) => {
    const row = input.rowOf(entry.item)
    const where = row === undefined ? '' : ` (${fill(text.row, { n: input.format.number(row) })})`
    return `"${entry.quote.replaceAll(/\r?\n/g, ' ')}"${where}`
  })
  const basis = fill(text.basis, { n: input.format.number(theme.count), share: input.format.percent(theme.share), intensity: `${text.intensity[level(theme.intensity)]} ${input.format.decimal(theme.intensity)}` })
  return { step, question, quotes, basis }
}

/**
 * Jira's CSV importer maps columns by name: Summary (required), Issue Type,
 * Description, Labels and Priority are standard fields. One row per theme.
 */
export function jiraCsv(input: ToolExportInput, text: ToolExportText): string {
  const { jira } = text
  const lines = [csvLine([jira.summary, jira.issueType, jira.description, jira.labels, jira.priority])]
  for (const theme of exportedThemes(input.themes)) {
    const { step, question, quotes, basis } = detailsOf(theme, input, text)
    const description = [
      `${text.kinds[theme.kind]}: ${basis}`,
      ...(question ? ['', question] : []),
      ...(step ? [`${text.nextStep}: ${text.step[step]}`] : []),
      ...(quotes.length > 0 ? ['', ...quotes] : []),
    ].join('\n')
    const labels = ['painfold', theme.kind, ...(step ? [step] : [])].join(' ')
    lines.push(csvLine([theme.name, jira.task, description, labels, jira.priorities[level(theme.intensity)]]))
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`
}

/**
 * Notion imports a CSV as a database: the first column is the title, every
 * other column a text property the user can retype after the import.
 */
export function notionCsv(input: ToolExportInput, text: ToolExportText): string {
  const { notion } = text
  const lines = [csvLine([notion.name, notion.kind, notion.texts, notion.share, notion.intensity, notion.nextStep, notion.quotes, notion.question])]
  for (const theme of exportedThemes(input.themes)) {
    const { step, question, quotes } = detailsOf(theme, input, text)
    lines.push(csvLine([
      theme.name,
      text.kinds[theme.kind],
      input.format.number(theme.count),
      input.format.percent(theme.share),
      `${text.intensity[level(theme.intensity)]} ${input.format.decimal(theme.intensity)}`,
      step ? text.step[step] : '',
      quotes.join('\n'),
      question ?? '',
    ]))
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`
}

/** The export file names, from the cleaned file's base name. */
export function toolFileNames(cleanedFileName: string): { jira: string, notion: string } {
  const base = cleanedFileName.replace(/\.[^.]+$/, '').replace(/_cleaned$/, '')
  return { jira: `${base}_themes_jira.csv`, notion: `${base}_themes_notion.csv` }
}

export { LOW_CONFIDENCE_BELOW }
