import Papa from 'papaparse'
import { describe, expect, it } from 'vitest'
import { exportedThemes, jiraCsv, notionCsv, toolFileNames, type ToolExportText } from '../../core/ai/export-tools'
import type { Theme } from '../../core/ai/themes'

// Exports for Jira and Notion (#298): one row per theme from 5 texts, built
// from the counts and the verified quotes. Every value here is invented.

const theme = (kind: Theme['kind'], name: string, count: number, intensity: number, quotes: Array<[string, string]> = []): Theme => ({
  kind, name, labels: [name], items: Array.from({ length: count }, (_, i) => `${name}-${i}`), count, share: count / 20, intensity, confidence: count >= 5 ? 'enough' : 'low',
  quotes: quotes.map(([item, quote]) => ({ item, quote, intensity: 3 as const })), sentiment: { negative: 0, neutral: 0, positive: 0, mixed: 0 }, types: { 'bug': 0, 'feature request': 0, 'question': 0, 'praise': 0, 'complaint': 0, 'other': 0 },
})
const themes = {
  jobs: [theme('jobs', 'Export reports', 20, 1.2)],
  pains: [theme('pains', 'Slow exports', 12, 2.8, [['a', 'The export, "really", takes ages'], ['b', 'Export hangs\nevery time'], ['c', 'Three'], ['d', 'Four']]), theme('pains', 'Rare glitch', 2, 3)],
  gains: [theme('gains', 'Dark mode', 6, 1.8, [['e', '=SUM(A1) would be nice']])],
}
const rows: Record<string, number> = { a: 1, b: 2, c: 3, d: 4, e: 5 }
const input = { themes, rowOf: (item: string) => rows[item], format: { number: String, percent: (share: number) => `${Math.round(share * 100)}%`, decimal: (value: number) => value.toFixed(1) } }
const text: ToolExportText = {
  kinds: { jobs: 'Job', pains: 'Pain', gains: 'Gain' },
  intensity: { mild: 'Mild', moderate: 'Moderate', strong: 'Strong' },
  step: { investigate: 'Investigate', quickFix: 'Quick fix', roadmap: 'Roadmap candidate' },
  question: { pains: 'How might we take away "{name}"?', gains: 'How might we give customers "{name}"?' },
  row: 'Row {n}',
  basis: '{n} texts ({share}), {intensity}',
  nextStep: 'Suggested next step',
  jira: { summary: 'Summary', issueType: 'Issue Type', description: 'Description', labels: 'Labels', priority: 'Priority', task: 'Task', priorities: { mild: 'Low', moderate: 'Medium', strong: 'High' } },
  notion: { name: 'Name', kind: 'Kind', texts: 'Texts', share: 'Share', intensity: 'Intensity', nextStep: 'Next step', quotes: 'Quotes', question: 'Question' },
}
const parse = (csv: string) => Papa.parse<Record<string, string>>(csv.replace(/^\uFEFF/, ''), { header: true, skipEmptyLines: true }).data

describe('the themes exported', () => {
  it('are the ones with 5 texts or more, jobs, pains and gains in the report\'s order', () => {
    expect(exportedThemes(themes).map(entry => entry.name)).toEqual(['Export reports', 'Slow exports', 'Dark mode'])
  })
})

describe('jiraCsv', () => {
  const data = parse(jiraCsv(input, text))

  it('has the columns Jira\'s importer maps, one row per theme, the priority from the intensity', () => {
    expect(Object.keys(data[0]!)).toEqual(['Summary', 'Issue Type', 'Description', 'Labels', 'Priority'])
    expect(data.map(row => [row.Summary, row['Issue Type'], row.Priority])).toEqual([['Export reports', 'Task', 'Low'], ['Slow exports', 'Task', 'High'], ['Dark mode', 'Task', 'Medium']])
  })

  it('describes a pain with its numbers, the question, the next step and up to three quotes with their rows', () => {
    const pain = data[1]!
    expect(pain.Description).toContain('Pain: 12 texts (60%), Strong 2.8')
    expect(pain.Description).toContain('How might we take away "Slow exports"?')
    expect(pain.Description).toMatch(/Suggested next step: (Investigate|Quick fix|Roadmap candidate)/)
    expect(pain.Description).toContain('"The export, "really", takes ages" (Row 1)')
    expect(pain.Description).toContain('"Export hangs every time" (Row 2)')
    expect(pain.Description).toContain('"Three" (Row 3)')
    expect(pain.Description).not.toContain('Four')
    expect(pain.Labels!.split(' ')).toEqual(expect.arrayContaining(['painfold', 'pains']))
    // A job has no question and no next step.
    expect(data[0]!.Description).not.toContain('How might we')
    expect(data[0]!.Labels).toBe('painfold jobs')
  })

  it('keeps a quote that starts like a formula from running in a spreadsheet', () => {
    expect(jiraCsv(input, text)).not.toMatch(/\n=SUM/)
    expect(data[2]!.Description).toContain('SUM(A1) would be nice')
  })
})

describe('notionCsv', () => {
  const data = parse(notionCsv(input, text))

  it('starts with the title column and gives every property as text', () => {
    expect(Object.keys(data[0]!)).toEqual(['Name', 'Kind', 'Texts', 'Share', 'Intensity', 'Next step', 'Quotes', 'Question'])
    expect(data[1]).toMatchObject({ Name: 'Slow exports', Kind: 'Pain', Texts: '12', Share: '60%', Intensity: 'Strong 2.8', Question: 'How might we take away "Slow exports"?' })
    expect(data[1]!.Quotes!.split('\n')).toHaveLength(3)
    expect(data[0]).toMatchObject({ 'Kind': 'Job', 'Next step': '', 'Question': '' })
  })
})

describe('file names', () => {
  it('come from the cleaned file\'s name', () => {
    expect(toolFileNames('support-tickets_cleaned.csv')).toEqual({ jira: 'support-tickets_themes_jira.csv', notion: 'support-tickets_themes_notion.csv' })
  })
})
