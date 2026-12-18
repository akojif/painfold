import { compare } from '../../core/ai/compare'
import { describe, expect, it } from 'vitest'
import { attributeColumns, exportFileNames, leakedIntoExport, markdownReport, themesCsv, type CsvText, type ExportItem, type MarkdownText } from '../../core/ai/export'
import { segment, trend, growing } from '../../core/ai/segments'
import { reportOf } from '../../core/ai/results'
import { opportunitiesOf, summaryOf } from '../../core/ai/summary'
import type { TaggedText } from '../../core/ai/tagging'
import { labelKey } from '../../core/ai/merge'
import { countThemes, type Theme } from '../../core/ai/themes'
import { leakedValues } from '../../core/export/csv'
import { reviewFor } from './review-helpers'

// The report's exports (#204): built only from cleaned text and the rows'
// kept values. Every value here is invented.

const csvText: CsvText = {
  id: 'id', row: 'row', text: 'text', sentiment: 'sentiment', type: 'type',
  kinds: { jobs: 'jobs', pains: 'pains', gains: 'gains' },
  intensity: { 1: 'mild', 2: 'moderate', 3: 'strong' },
}
const mdText: MarkdownText = {
  title: 'What customers said',
  lead: '4 texts analyzed with Claude Haiku 5.5 on 2026-11-30.',
  several: 'A text can appear under several themes.',
  kinds: {
    jobs: { title: 'Jobs', lead: 'What customers are trying to get done.', none: 'No jobs were found.', few: '{n} more jobs, each found in fewer than {min} texts' },
    pains: { title: 'Pains', lead: 'What frustrates customers.', none: 'No pains were found.', few: '{n} more pains, each found in fewer than {min} texts' },
    gains: { title: 'Gains', lead: 'What customers want.', none: 'No gains were found.', few: '{n} more gains, each found in fewer than {min} texts' },
  },
  columns: { theme: 'Theme', texts: 'Texts', share: 'Share', intensity: 'Intensity', row: 'Row {n}' },
  intensity: { mild: 'Mild', moderate: 'Moderate', strong: 'Strong' },
  noQuote: 'No quote was found word for word.',
  segments: { title: 'Segments', lead: 'Groups from {group} texts; cells from {cell}.', by: 'By {column}', overall: 'All texts', other: 'Other ({n} values)', fewer: 'fewer than {n}', withoutValue: '{n} texts have no value.', hidden: '{n} texts in groups under {group} are not shown.', disclosure: 'Counts under {cell} can sometimes be inferred, never the texts.' },
  trends: { title: 'Over time', lead: 'By period from {column}; periods from {group} texts.', period: 'Period', tooFew: 'fewer than {n} texts', growing: 'New or growing', growingNone: 'Nothing grew (themes from {cell} texts).', change: '{before} to {after} texts', isNew: 'new', noForecast: 'Never a forecast.' },
  compare: { title: 'Compare', lead: 'Two groups side by side; groups from {group} texts, cells from {cell}.', sides: '{a}, {na} texts, against {b}, {nb} texts.', difference: 'Difference in share', noDifference: 'no share on one side', hiddenThemes: '{n} themes under {cell} on both sides are not shown.', note: 'B minus A; nothing under {cell} texts.' },
  summary: { title: 'Three findings', lead: 'Chosen by the counts.', topPain: 'The most frequent pain: “{name}”, in {n} of {total} texts ({share}).', topJob: 'Top job: “{name}”, {n} texts ({share}).', topGain: 'Top gain: “{name}”, {n} texts ({share}).', growing: 'Growing: “{name}” from {before} to {after}.', isNew: 'New: “{name}”, {after} texts.' },
  opportunities: { title: 'Opportunities', lead: 'Suggestions from the counts.', question: { pains: 'How might we take away “{name}”?', gains: 'How might we give customers “{name}”?' }, basis: '{n} texts ({share}), {intensity}', next: 'Suggested next step', step: { investigate: 'Investigate', quickFix: 'Quick fix', roadmap: 'Roadmap candidate' }, why: { investigate: 'Ask first.', quickFix: 'Small change.', roadmap: 'Worth a place.' }, none: 'No pain or gain has enough texts yet.' },
  privacy: { title: 'Privacy report', lines: ['2 email addresses removed.', 'Only cleaned text was sent, to Anthropic.'] },
  accuracy: { title: 'Accuracy', lines: ['See painfold.com/accuracy/.'] },
}
const format = { number: (value: number) => String(value), percent: (share: number) => `${Math.round(share * 100)}%`, decimal: (value: number) => value.toFixed(1), date: (iso: string) => iso }

const tag = (label: string, intensity: 1 | 2 | 3, quote = '') => ({ label, intensity, quote })
const texts: ExportItem[] = [
  { id: 't1', item: 'a', row: 1, text: 'The export is slow and =SUM(A1) looks odd.', attributes: { channel: 'Email', plan: 'Team' } },
  { id: 't2', item: 'b', row: 2, text: 'Export hangs, "really" | annoying.', attributes: { channel: 'Chat' } },
  { id: 't3', item: 'c', row: 3, text: 'Love the dark mode.', attributes: { channel: 'Email', plan: 'Solo' } },
]
const tagged = new Map<string, TaggedText>([
  ['t1', { id: 't1', jobs: [tag('Export reports', 2)], pains: [tag('Slow export', 3, 'export is slow'), tag('Export is slow', 1)], gains: [], sentiment: 'negative', type: 'complaint' }],
  ['t2', { id: 't2', jobs: [tag('export reports', 1)], pains: [tag('Slow export', 2, 'Export hangs')], gains: [], sentiment: 'negative', type: 'bug' }],
  ['t3', { id: 't3', jobs: [], pains: [], gains: [tag('Dark mode', 2, 'dark mode')], sentiment: 'positive', type: 'praise' }],
])
const itemOf = new Map([['t1', 'a'], ['t2', 'b'], ['t3', 'c']])
const themes = countThemes(tagged, { pains: [{ name: 'Exports are slow', labels: [labelKey('Slow export'), labelKey('Export is slow')] }] }, itemOf)

describe('the themes CSV', () => {
  const csv = themesCsv({ items: texts, tagged, themes }, csvText)
  const lines = csv.replace(/^\uFEFF/, '').split('\r\n')

  it('has the kept columns in order of first appearance, one row per text, and starts with a byte order mark', () => {
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(attributeColumns(texts)).toEqual(['channel', 'plan'])
    expect(lines[0]).toBe('id,row,text,channel,plan,jobs,pains,gains,sentiment,type')
    expect(lines).toHaveLength(5)
    expect(lines[4]).toBe('')
  })

  it('names the merged theme with the text\'s strongest intensity, keeps labels in no theme as their own, and quotes cells', () => {
    expect(lines[1]).toBe('t1,1,The export is slow and =SUM(A1) looks odd.,Email,Team,Export reports (moderate),Exports are slow (strong),,negative,complaint')
    expect(lines[2]).toBe('t2,2,"Export hangs, ""really"" | annoying.",Chat,,Export reports (mild),Exports are slow (moderate),,negative,bug')
    expect(lines[3]).toBe('t3,3,Love the dark mode.,Email,Solo,,,Dark mode (moderate),positive,praise')
  })

  it('neutralizes a cell that could run as a formula', () => {
    const risky = themesCsv({ items: [{ ...texts[0]!, text: '=HYPERLINK("x")', attributes: { note: '+foo', amount: '-12,50' } }], tagged, themes }, csvText)
    expect(risky).toContain('"\'=HYPERLINK(""x"")"')
    expect(risky).toContain(",'+foo,")
    // A plain number is left alone.
    expect(risky).toContain('"-12,50"')
  })
})

describe('the Markdown report', () => {
  const contexts = texts.map(item => ({ item: item.item, attributes: item.attributes }))
  const strong = Object.values(themes).flat() as Theme[]
  const themeItems = strong.map(theme => ({ kind: theme.kind, name: theme.name, items: theme.items }))
  const many = Array.from({ length: 24 }, (_, i) => ({ item: `m${i}`, attributes: { channel: i < 12 ? 'Email' : 'Chat', created_at: i < 12 ? '2026-01-10' : '2026-02-10' } }))
  const trendData = trend(many, 'created_at', themeItems)
  const report = markdownReport({
    items: texts, tagged, themes,
    findings: summaryOf(reportOf(themes), []),
    opportunities: opportunitiesOf(reportOf(themes)),
    segments: [segment([...contexts, ...many], 'channel', themeItems)],
    trend: trendData,
    compare: { comparison: compare({ kind: 'segment', column: 'channel', value: 'Email' }, { kind: 'segment', column: 'channel', value: 'Chat' }, [...contexts, ...many], themeItems)!, names: ['Email (channel)', 'Chat (channel)'] },
    growing: growing(themeItems, trendData.periods),
    trendThemes: strong.slice(0, 2),
    rowOf: item => texts.find(text => text.item === item)?.row,
    format,
  }, mdText)

  it('carries the Compare section with the two sides, their counts and the difference per theme', () => {
    const start = report.indexOf('## Compare')
    expect(start).toBeGreaterThan(0)
    const section = report.slice(start, report.indexOf('## Privacy report'))
    expect(section).toContain('Two groups side by side; groups from 10 texts, cells from 5.')
    expect(section).toContain('Email (channel), 14 texts, against Chat (channel), 13 texts.')
    expect(section).toContain('| Theme | Email (channel) (14) | Chat (channel) (13) | Difference in share |')
    // The invented themes have no texts in these groups: every theme is under 5 on both sides, so the table holds no row and the count says so.
    expect(section).not.toMatch(/\| fewer than 5 \|/)
    expect(section).toContain('3 themes under 5 on both sides are not shown.')
    expect(section).toContain('B minus A; nothing under 5 texts.')
  })

  it('reads top down: title, lead, the kinds with their tables, quotes with their rows, and the few-text themes as a list', () => {
    expect(report.startsWith('# What customers said\n\n4 texts analyzed with Claude Haiku 5.5 on 2026-11-30.\n\nA text can appear under several themes.\n\n## Jobs\n')).toBe(true)
    // Every theme here is under 5 texts, so each kind lists them instead of a table ("Export reports" and "export reports" are one theme).
    expect(report).toContain('1 more jobs, each found in fewer than 5 texts\n\n- Export reports (2)\n')
    expect(report).toContain('- Exports are slow (2)')
    expect(report).toContain('- Dark mode (1)')
    expect(report).toMatch(/## Pains\n\nWhat frustrates customers\.\n\n/)
  })

  it('holds the segments with the groups\' counts, "fewer than 5" cells and the disclosure, and the trends with what grew', () => {
    expect(report).toContain('## Segments\n\nGroups from 10 texts; cells from 5.\n\n### By channel\n\n| Theme | All texts (27) | Email (14) | Chat (13) |')
    // Only themes with 5 texts get a row; none here, so the table is its header alone.
    expect(report).toContain('| Theme | All texts (27) | Email (14) | Chat (13) |\n| --- | --- | --- | --- |\n\n')
    expect(report).toContain('Counts under 5 can sometimes be inferred, never the texts.')
    expect(report).toContain('## Over time\n\nBy period from created_at; periods from 10 texts.\n\n| Period | Texts | ')
    expect(report).toContain('| 2026-01-10 | 12 | fewer than 5 | fewer than 5 |')
    expect(report).toContain('### New or growing\n\nNothing grew (themes from 5 texts).\n\nNever a forecast.')
  })

  it('has no findings and an empty opportunities section while every theme is under 5 texts, and fills both from the counts otherwise (#215)', () => {
    expect(report).not.toContain('## Three findings')
    expect(report).toContain('## Opportunities\n\nSuggestions from the counts.\n\nNo pain or gain has enough texts yet.\n\n## Segments')
    const pain = { ...themes.pains[0]!, name: 'Exports are slow', count: 12, share: 0.3, intensity: 2.7, confidence: 'enough' as const }
    const md = markdownReport({ items: texts, tagged, themes, findings: [{ key: 'topPain', theme: pain }, { key: 'isNew', entry: { theme: 'gains:Dark mode', kind: 'gains', name: 'Dark mode', before: 0, after: 6, isNew: true } }], opportunities: [{ kind: 'pains', theme: pain, step: 'roadmap' }], segments: [], growing: [], trendThemes: [], rowOf: () => 1, format }, mdText)
    expect(md).toContain('## Three findings\n\nChosen by the counts.\n\n- The most frequent pain: “Exports are slow”, in 12 of 3 texts (30%).\n- New: “Dark mode”, 6 texts.\n\n## Jobs')
    expect(md).toContain('## Opportunities\n\nSuggestions from the counts.\n\n### How might we take away “Exports are slow”?\n\n12 texts (30%), Strong 2.7\n\nSuggested next step: Roadmap candidate. Worth a place.\n')
  })

  it('ends with the privacy report and the accuracy note, and escapes pipes in cells', () => {
    expect(report.trimEnd().endsWith('## Privacy report\n\n- 2 email addresses removed.\n- Only cleaned text was sent, to Anthropic.\n\n## Accuracy\n\nSee painfold.com/accuracy/.')).toBe(true)
    expect(report).not.toMatch(/\| [^|\n]*[^\\]\| annoying/)
  })

  it('names the files after the cleaned file', () => {
    expect(exportFileNames('support-tickets_cleaned.csv')).toEqual({ themes: 'support-tickets_themes.csv', report: 'support-tickets_report.md' })
  })
})

describe('never the original values', () => {
  // A review of invented texts with an email and a phone number; both get removed.
  const rows = [
    ['1', 'Bitte an vera.lind@example.com schreiben, Rückruf +43 660 234 2972. Der Export ist langsam.', 'email'],
    ['2', 'The export is too slow.', 'chat'],
  ]
  const review = reviewFor(rows, [1])
  const exportsFor = (textOf: (item: string) => string) => {
    const items: ExportItem[] = review.items.map((item, index) => ({ id: `t${index + 1}`, item: item.id, row: index + 1, text: textOf(item.id), attributes: {} }))
    // The analysis quotes the text it was given; a theme name may echo it too.
    const tagged = new Map<string, TaggedText>(items.map(item => [item.id, { id: item.id, jobs: [], pains: [tag(`Slow export ${item.text.slice(0, 40)}`, 3, item.text.slice(0, 40))], gains: [], sentiment: 'negative', type: 'complaint' }]))
    const themes = countThemes(tagged, {}, new Map(items.map(item => [item.id, item.item])))
    const csv = themesCsv({ items, tagged, themes }, csvText)
    const md = markdownReport({ items, tagged, themes, findings: [], opportunities: [], segments: [], growing: [], trendThemes: [], rowOf: () => 1, format }, mdText)
    return csv + md
  }

  it('no value removed in the review appears in either export', () => {
    expect(review.findings.length).toBeGreaterThan(0)
    const output = exportsFor(item => review.cleanedItem(item))
    expect(leakedValues(output, review)).toEqual([])
    expect(leakedIntoExport(output, review.findings.map(finding => finding.value))).toEqual([])
    expect(output).toContain('[EMAIL_1]')
  })

  it('mutation check: with redaction switched off, the same check finds the leak', () => {
    const output = exportsFor(item => review.textOf(item))
    expect(leakedValues(output, review)).toEqual(['vera.lind@example.com', '+43 660 234 2972'])
  })
})
