import { compare, compareOptions } from '~~/core/ai/compare'
import { decodeSide, useCompareSides } from '~/composables/useCompareSides'
import { exportFileNames, markdownReport, themesCsv, type ExportItem, type MarkdownText } from '~~/core/ai/export'
import { JIRA_COLUMNS, jiraCsv, notionCsv, toolFileNames, type ToolExportText } from '~~/core/ai/export-tools'
import { KINDS } from '~~/core/ai/merge'
import { ANTHROPIC_MODELS } from '~~/core/ai/providers'
import { dateColumn, growing, MIN_CELL, segment, segmentColumns, trend, type ThemeItems } from '~~/core/ai/segments'
import { opportunitiesOf, summaryOf, TREND_THEMES } from '~~/core/ai/summary'
import { reportOf } from '~~/core/ai/results'
import type { Theme } from '~~/core/ai/themes'
import { removedByKind } from '~~/core/export/csv'
import { useReportContexts } from './useReportContexts'

/**
 * The report's downloads (#187, #204): the themes per text as CSV and the
 * report as Markdown, built in the browser from the cleaned texts as they
 * were sent, the rows' kept or cleaned values and the counts. Never the
 * original file or the removed values. Downloaded only, never sent.
 */
export function useReportExport() {
  const { t } = useI18n()
  const sides = useCompareSides()
  const { number, percent, decimal, date } = useFormat()
  const tagging = useTagging()
  const session = useSession()
  const contexts = useReportContexts()
  const cleanedFile = useCleanedFile()

  const fileNames = computed(() => exportFileNames(session.open.value ? cleanedFile.fileName.value : tagging.demo.value ? 'painfold-demo_cleaned.csv' : 'painfold_cleaned.csv'))

  function items(): ExportItem[] {
    const tagged = tagging.result.value?.tagged
    if (!tagged) return []
    const demo = tagging.demo.value
    const attributesOf = new Map(contexts.value.map(context => [context.item, context.attributes]))
    return [...tagged.keys()].map((id) => {
      const item = tagging.itemOf.value.get(id) ?? id
      const row = demo ? (demo.items[item]?.row ?? 0) : session.placeOfUnit(session.itemById(item)?.unit ?? '').number
      return { id, item, row, text: tagging.sentText.value.get(item) ?? '', attributes: attributesOf.get(item) ?? {} }
    })
  }

  const modelName = (id: string) => ANTHROPIC_MODELS.find(choice => choice.id === id)?.name ?? id

  function privacyLines(): string[] {
    const demo = tagging.demo.value
    const lines: string[] = []
    const review = (session.revision.value, session.review.value)
    if (review) {
      const removed = removedByKind(review)
      lines.push(...(removed.length > 0 ? removed.map(kind => t('results.export.privacy.removed', { type: kind.label ?? t(`typeMany.${kind.type}`), n: number(kind.count) })) : [t('results.export.privacy.nothingRemoved')]))
      const warnings = review.warningCounts()
      if (warnings.total > 0) lines.push(t('results.export.privacy.warnings', { n: number(warnings.total) }, warnings.total))
    }
    if (demo) lines.push(t('results.export.privacy.demo', { date: date(demo.createdAt) }))
    const sent = tagging.sent.value
    const target = tagging.sentTo.value
    if (sent && target) {
      // The same words as the consent step: the provider, the model and the host, or Ollama on this computer.
      const to = target.id === 'ollama'
        ? t('consent.toValue.ollama', { model: modelName(sent.model) })
        : t('consent.toValue.key', { provider: target.name, model: modelName(sent.model), host: new URL(target.endpoint).host })
      lines.push(t('results.export.privacy.sent', { to }))
    }
    return lines
  }

  function text(): MarkdownText {
    const sent = tagging.sent.value
    const analyzed = tagging.result.value?.tagged.size ?? 0
    const kind = (name: typeof KINDS[number]) => ({ title: t(`results.kinds.${name}.title`), lead: t(`results.kinds.${name}.lead`), none: t(`results.kinds.${name}.none`), few: t(`results.kinds.${name}.few`, { n: '{n}', min: '{min}' }, 2) })
    return {
      title: t('results.heading'),
      lead: t('results.lead', { n: number(analyzed), model: modelName(sent?.model ?? '') }, analyzed),
      several: t('results.several'),
      kinds: { jobs: kind('jobs'), pains: kind('pains'), gains: kind('gains') },
      columns: { theme: t('workspace.report.theme'), texts: t('results.column.texts'), share: t('results.column.share'), intensity: t('results.column.intensity'), row: t('review.row', { n: '{n}' }) },
      intensity: { mild: t('results.intensity.mild'), moderate: t('results.intensity.moderate'), strong: t('results.intensity.strong') },
      noQuote: t('results.noQuote'),
      segments: {
        title: t('results.segments.title'),
        lead: t('results.segments.lead', { n: number(analyzed), group: '{group}', cell: '{cell}' }),
        by: `${t('results.segments.by')} {column}`,
        overall: t('results.segments.overall'),
        other: t('results.segments.other', { n: '{n}' }, 2),
        fewer: t('results.segments.fewer', { n: '{n}' }),
        withoutValue: t('results.segments.withoutValue', { n: '{n}' }, 2),
        hidden: t('results.segments.hidden', { n: '{n}', group: '{group}' }, 2),
        disclosure: t('results.segments.disclosure', { cell: '{cell}' }),
      },
      compare: {
        title: t('results.compare.title'),
        lead: t('results.compare.lead', { group: '{group}', cell: '{cell}' }),
        sides: t('results.compare.sides', { a: '{a}', na: '{na}', b: '{b}', nb: '{nb}' }),
        difference: t('results.compare.difference'),
        noDifference: t('results.compare.noDifference'),
        hiddenThemes: t('results.compare.hiddenThemes', { n: '{n}', cell: '{cell}' }, 2),
        note: t('results.compare.note', { cell: '{cell}' }),
      },
      trends: {
        title: t('results.trends.title'),
        lead: t('results.trends.leadMonth', { column: '{column}', group: '{group}' }),
        period: t('results.trends.periodColumn'),
        tooFew: t('results.trends.tooFew', { n: '{n}' }),
        growing: t('results.trends.growingTitleNone'),
        growingNone: t('results.trends.growingNone', { cell: '{cell}' }),
        change: t('results.trends.change', { before: '{before}', after: '{after}' }),
        isNew: t('results.trends.new'),
        noForecast: t('results.trends.noForecast'),
      },
      summary: { title: t('results.summary.title'), lead: t('results.summary.lead'), ...Object.fromEntries((['topPain', 'topJob', 'topGain', 'growing', 'isNew'] as const).map(key => [key, t(`results.summary.${key}`, { name: '{name}', n: '{n}', total: '{total}', share: '{share}', before: '{before}', after: '{after}' })])) as Record<'topPain' | 'topJob' | 'topGain' | 'growing' | 'isNew', string> },
      opportunities: {
        title: t('results.opportunities.title'),
        lead: t('results.opportunities.lead'),
        question: { pains: t('results.opportunities.question.pains', { name: '{name}' }), gains: t('results.opportunities.question.gains', { name: '{name}' }) },
        basis: t('results.opportunities.basis', { n: '{n}', share: '{share}', intensity: '{intensity}' }),
        next: t('results.opportunities.next'),
        step: { investigate: t('results.opportunities.step.investigate'), quickFix: t('results.opportunities.step.quickFix'), roadmap: t('results.opportunities.step.roadmap') },
        why: { investigate: t('results.opportunities.why.investigate'), quickFix: t('results.opportunities.why.quickFix'), roadmap: t('results.opportunities.why.roadmap') },
        none: t('results.opportunities.none'),
      },
      privacy: { title: t('results.export.privacy.title'), lines: privacyLines() },
      accuracy: { title: t('results.export.accuracy.title'), lines: [t('results.export.accuracy.line', { url: 'https://painfold.com/accuracy/' })] },
    }
  }

  function downloadThemes() {
    const themes = tagging.themes.value
    const tagged = tagging.result.value?.tagged
    if (!themes || !tagged) return
    const csv = themesCsv({ items: items(), tagged, themes }, {
      id: t('results.export.csv.id'),
      row: t('results.export.csv.row'),
      text: t('results.export.csv.text'),
      sentiment: t('results.export.csv.sentiment'),
      type: t('results.export.csv.type'),
      kinds: { jobs: t('results.kinds.jobs.title'), pains: t('results.kinds.pains.title'), gains: t('results.kinds.gains.title') },
      intensity: { 1: t('results.intensity.mild'), 2: t('results.intensity.moderate'), 3: t('results.intensity.strong') },
    })
    saveTextFile(fileNames.value.themes, csv)
  }

  /** The words the Jira and Notion files are written with (#298): the kinds, the steps and the questions as the report shows them. */
  function toolText(): ToolExportText {
    return {
      kinds: { jobs: t('results.kinds.jobs.title'), pains: t('results.kinds.pains.title'), gains: t('results.kinds.gains.title') },
      intensity: { mild: t('results.intensity.mild'), moderate: t('results.intensity.moderate'), strong: t('results.intensity.strong') },
      step: { investigate: t('results.opportunities.step.investigate'), quickFix: t('results.opportunities.step.quickFix'), roadmap: t('results.opportunities.step.roadmap') },
      question: { pains: t('results.opportunities.question.pains', { name: '{name}' }), gains: t('results.opportunities.question.gains', { name: '{name}' }) },
      row: t('results.export.row', { n: '{n}' }),
      basis: t('results.opportunities.basis', { n: '{n}', share: '{share}', intensity: '{intensity}' }),
      nextStep: t('results.opportunities.next'),
      jira: JIRA_COLUMNS,
      notion: {
        name: t('results.export.notionColumns.name'),
        kind: t('results.export.notionColumns.kind'),
        texts: t('results.export.notionColumns.texts'),
        share: t('results.export.notionColumns.share'),
        intensity: t('results.export.notionColumns.intensity'),
        nextStep: t('results.export.notionColumns.nextStep'),
        quotes: t('results.export.notionColumns.quotes'),
        question: t('results.export.notionColumns.question'),
      },
    }
  }

  /** The input the Jira and Notion files share: the themes, the rows of the quotes' texts, the number formats. */
  function toolInput() {
    const themes = tagging.themes.value
    if (!themes) return undefined
    const rowOf = new Map(items().map(item => [item.item, item.row]))
    return { themes, rowOf: (item: string) => rowOf.get(item), format: { number, percent, decimal: (value: number) => decimal(value, 1) } }
  }

  const toolNames = computed(() => toolFileNames(session.open.value ? cleanedFile.fileName.value : tagging.demo.value ? 'painfold-demo_cleaned.csv' : 'painfold_cleaned.csv'))

  function downloadJira() {
    const input = toolInput()
    if (input) saveTextFile(toolNames.value.jira, jiraCsv(input, toolText()))
  }

  function downloadNotion() {
    const input = toolInput()
    if (input) saveTextFile(toolNames.value.notion, notionCsv(input, toolText()))
  }

  function downloadReport() {
    const themes = tagging.themes.value
    const tagged = tagging.result.value?.tagged
    if (!themes || !tagged) return
    const strong: Theme[] = KINDS.flatMap(kind => [...themes[kind]].filter(theme => theme.count >= MIN_CELL).sort((a, b) => b.count - a.count))
    const themeItems: ThemeItems[] = strong.map(theme => ({ kind: theme.kind, name: theme.name, items: theme.items }))
    const list = contexts.value
    const segments = segmentColumns(list).map(column => segment(list, column, themeItems))
    const dated = dateColumn(list)
    const trendData = dated ? trend(list, dated.column, themeItems.slice(0, TREND_THEMES)) : undefined
    const grown = trendData ? growing(themeItems, trendData.periods) : []
    // The comparison as chosen in the report's Compare section, if two sides are set.
    const specA = decodeSide(sides.sideA.value)
    const specB = decodeSide(sides.sideB.value)
    const comparison = specA && specB ? compare(specA, specB, list, themeItems) : undefined
    const unit = compareOptions(list, themeItems).unit
    const compared = comparison ? { comparison, names: [sides.sideName(comparison.a, unit), sides.sideName(comparison.b, unit)] as [string, string] } : undefined
    const report = reportOf(themes)
    const exported = items()
    const rowOf = new Map(exported.map(item => [item.item, item.row]))
    const markdown = markdownReport({
      items: exported,
      tagged,
      themes,
      segments,
      trend: trendData,
      compare: compared,
      findings: summaryOf(report, grown),
      opportunities: opportunitiesOf(report),
      growing: grown,
      trendThemes: strong.slice(0, TREND_THEMES),
      rowOf: item => rowOf.get(item),
      format: { number, percent, decimal: value => decimal(value, 1), date },
    }, text())
    saveTextFile(fileNames.value.report, markdown, 'text/markdown;charset=utf-8')
  }

  return { fileNames, toolNames, downloadThemes, downloadReport, downloadJira, downloadNotion }
}
