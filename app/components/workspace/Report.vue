<script setup lang="ts">
// Report in the workspace (#141): jobs, pains and gains, each a table of its
// themes in the canvas order, with the numbers counted in code (themes.ts).
// A theme's quotes and texts open in the drawer. The sidebar holds the
// sections and the cleaned file. It reads the analysis of this visit from
// memory and sends nothing. It also shows the demo (#130), a stored run on the
// sample file, with a note saying so.
import { barLength, intensityLevel, reportOf } from '~~/core/ai/results'
import { dateColumn, growing, segment, segmentColumns, trend } from '~~/core/ai/segments'
import { opportunitiesOf, strongThemes, summaryOf, TREND_THEMES, type Finding } from '~~/core/ai/summary'
import type { Kind } from '~~/core/ai/merge'
import { LOW_CONFIDENCE_BELOW } from '~~/core/ai/themes'
import type { Theme } from '~~/core/ai/themes'
import { ANTHROPIC_MODELS } from '~~/core/ai/providers'

const { locale } = useI18n()
const localePath = useLocalePath()
const { number, percent, decimal, date } = useFormat()
const tagging = useTagging()
const session = useSession()
const cleanedFile = useCleanedFile()
// The report's own downloads (#204): the themes per text as CSV, the report as Markdown.
const reportExport = useReportExport()

const demo = computed(() => tagging.demo.value)
// The demo's theme names follow the interface language, like a live run's.
watch(locale, (now) => {
  if (demo.value && demo.value.language !== now) void tagging.loadDemo(now === 'de' ? 'de' : 'en', demo.value.which)
})
/** Leaves the demo: back to Analyze with the open file, or to the start page. */
async function leaveDemo() {
  tagging.reset()
  await navigateTo(localePath(session.review.value ? '/analyze' : '/'))
}

const report = computed(() => (tagging.themes.value ? reportOf(tagging.themes.value) : undefined))
// Segments and trends (#187): the texts with their rows' kept-as-is values, for the sidebar's entries and the sections.
const contexts = useReportContexts()
const hasSegments = computed(() => segmentColumns(contexts.value).length > 0)
const hasTrends = computed(() => dateColumn(contexts.value) !== undefined)
// All themes (#211): the explorer shows when at least one theme has a count.
const hasExplorer = computed(() => (report.value?.sections ?? []).some(section => section.main.length > 0))
// Compare (#293): two periods, or two groups of a segment column.
const hasCompare = computed(() => (hasTrends.value && trend(contexts.value, dateColumn(contexts.value)!.column, []).periods.filter(period => !period.tooFew).length >= 2) || segmentColumns(contexts.value).some(column => segment(contexts.value, column, []).groups.length >= 2))
// The summary and the opportunities (#215), chosen by the counts; what grew comes from the same trend as the Over time section.
const grown = computed(() => {
  const dated = dateColumn(contexts.value)
  if (!dated || !tagging.themes.value) return []
  const items = strongThemes(tagging.themes.value).map(theme => ({ kind: theme.kind, name: theme.name, items: theme.items }))
  return growing(items, trend(contexts.value, dated.column, items.slice(0, TREND_THEMES)).periods)
})
const findings = computed(() => (report.value ? summaryOf(report.value, grown.value) : []))
const opportunities = computed(() => (report.value ? opportunitiesOf(report.value) : []))
/** The theme a finding points at, for its Open button; a grown theme by its kind and name. */
function themeOfFinding(finding: Finding): { kind: Kind, theme: Theme } | undefined {
  if ('theme' in finding) return { kind: finding.theme.kind, theme: finding.theme }
  const theme = tagging.themes.value?.[finding.entry.kind as Kind]?.find(candidate => candidate.name === finding.entry.name)
  return theme ? { kind: finding.entry.kind as Kind, theme } : undefined
}
const findingParams = (finding: Finding) => ('entry' in finding
  ? { name: finding.entry.name, before: number(finding.entry.before), after: number(finding.entry.after) }
  : { name: finding.theme.name, n: number(finding.theme.count), total: number(analyzed.value), share: percent(finding.theme.share) })
const analyzed = computed(() => tagging.result.value?.tagged.size ?? 0)
const model = computed(() => {
  const id = tagging.sent.value?.model ?? ''
  return ANTHROPIC_MODELS.find(choice => choice.id === id)?.name ?? id
})
const total = (section: { main: unknown[], few: unknown[] }) => section.main.length + section.few.length
/** Every theme across the three kinds: the second figure of the hero card. */
const themeCount = computed(() => report.value?.sections.reduce((sum, section) => sum + total(section), 0) ?? 0)
/** The themes as a table or as cards with their strongest quote (the dashboard prototype, #235). */
const view = ref<'table' | 'cards'>('table')
const ICONS: Record<string, string> = {
  segments: 'M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z',
  trends: 'M2 11l4-4 3 3 5-6',
  compare: 'M2 3h5v10H2zM9 3h5v10H9z',
  explorer: 'M2 4h12M2 8h12M2 12h12',
  opportunities: 'M8 2v2M3.5 3.5l1.5 1.5M12.5 3.5 11 5M2 8h2M12 8h2M6 12h4v2H6zM5.5 8a2.5 2.5 0 1 1 5 0c0 1.5-1 2-1 3H6.5c0-1-1-1.5-1-3Z',
  csv: 'M4 2h5l4 4v8H4zM9 2v4h4M6 10h4',
  markdown: 'M2 12V4h2l2 3 2-3h2v8M12 4v8m0 0 2-2m-2 2-2-2',
  file: 'M4 2h5l4 4v8H4zM9 2v4h4',
}
const SOFT: Record<Kind, string> = { jobs: 'bg-jobs-soft', pains: 'bg-pains-soft', gains: 'bg-gains-soft' }
const DOT: Record<Kind, string> = { jobs: 'bg-jobs', pains: 'bg-pains', gains: 'bg-gains' }
const level = (theme: Theme) => intensityLevel(theme.intensity)
// The drawer's counts of sentiment and type, as text: the non-zero ones, the most texts first.
const typeKey = (type: string) => (type === 'feature request' ? 'featureRequest' : type)
const counted = (record: Readonly<Record<string, number>>) => Object.entries(record).filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1])

// The drawer: one theme at a time. Escape or Close returns focus to its row.
const keyOf = (kind: Kind, theme: Theme) => `${kind}:${theme.labels[0]}`
const openKey = ref<string>()
const openTheme = computed(() => {
  for (const section of report.value?.sections ?? []) {
    for (const theme of [...section.main, ...section.few]) {
      if (keyOf(section.kind, theme) === openKey.value) return { kind: section.kind, theme, few: section.few.includes(theme) }
    }
  }
  return undefined
})
function open(kind: Kind, theme: Theme) {
  openKey.value = keyOf(kind, theme)
}
function close() {
  const key = openKey.value
  openKey.value = undefined
  if (key) void nextTick(() => document.querySelector<HTMLElement>(`[data-theme-key="${CSS.escape(key)}"]`)?.focus())
}
</script>

<template>
  <WorkspaceBody
    v-if="report"
    :sidebar-label="$t('workspace.report.sidebar')"
  >
    <template #sidebar>
      <WorkspaceSidebar current="report">
        <nav
          :aria-label="$t('results.sections')"
          class="space-y-1"
        >
          <h2 class="px-2 text-[11px] font-medium tracking-wide text-fg-muted">
            {{ $t('workspace.report.onThisPage') }}
          </h2>
          <ul class="space-y-0.5">
            <li
              v-for="section in report.sections"
              :key="section.kind"
            >
              <a
                :href="`#${section.kind}`"
                class="focus-ring flex h-9 items-center gap-2.5 rounded-md px-2 text-sm text-fg-muted hover:bg-tint hover:text-fg"
              ><span
                aria-hidden="true"
                class="flex size-4 items-center justify-center"
              ><span
                class="size-2 rounded-full"
                :class="DOT[section.kind]"
              /></span><span class="flex-1 truncate">{{ $t(`results.kinds.${section.kind}.title`) }}</span> <span class="rounded-full bg-tint px-2 py-0.5 font-mono text-xs tabular-nums">{{ number(total(section)) }}</span></a>
            </li>
            <li v-if="opportunities.length > 0">
              <a
                href="#opportunities"
                class="focus-ring flex h-9 items-center gap-2.5 rounded-md px-2 text-sm text-fg-muted hover:bg-tint hover:text-fg"
              ><svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                class="size-4 shrink-0 fill-none stroke-current stroke-[1.5]"
                stroke-linecap="round"
                stroke-linejoin="round"
              ><path :d="ICONS.opportunities" /></svg>{{ $t('results.opportunities.title') }}</a>
            </li>
            <li v-if="hasSegments">
              <a
                href="#segments"
                class="focus-ring flex h-9 items-center gap-2.5 rounded-md px-2 text-sm text-fg-muted hover:bg-tint hover:text-fg"
              ><svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                class="size-4 shrink-0 fill-none stroke-current stroke-[1.5]"
              ><path :d="ICONS.segments" /></svg>{{ $t('results.segments.title') }}</a>
            </li>
            <li v-if="hasTrends">
              <a
                href="#trends"
                class="focus-ring flex h-9 items-center gap-2.5 rounded-md px-2 text-sm text-fg-muted hover:bg-tint hover:text-fg"
              ><svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                class="size-4 shrink-0 fill-none stroke-current stroke-[1.5]"
                stroke-linecap="round"
                stroke-linejoin="round"
              ><path :d="ICONS.trends" /></svg>{{ $t('results.trends.title') }}</a>
            </li>
            <li v-if="hasCompare">
              <a
                href="#compare"
                class="focus-ring flex h-9 items-center gap-2.5 rounded-md px-2 text-sm text-fg-muted hover:bg-tint hover:text-fg"
              ><svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                class="size-4 shrink-0 fill-none stroke-current stroke-[1.5]"
              ><path :d="ICONS.compare" /></svg>{{ $t('results.compare.title') }}</a>
            </li>
            <li v-if="hasExplorer">
              <a
                href="#explorer"
                class="focus-ring flex h-9 items-center gap-2.5 rounded-md px-2 text-sm text-fg-muted hover:bg-tint hover:text-fg"
              ><svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                class="size-4 shrink-0 fill-none stroke-current stroke-[1.5]"
                stroke-linecap="round"
              ><path :d="ICONS.explorer" /></svg>{{ $t('results.explorer.title') }}</a>
            </li>
          </ul>
        </nav>

        <section
          class="space-y-1"
          aria-labelledby="report-export"
        >
          <h2
            id="report-export"
            class="px-2 text-[11px] font-medium tracking-wide text-fg-muted"
          >
            {{ $t('workspace.sidebar.downloads') }}
          </h2>
          <ul class="space-y-0.5">
            <li>
              <button
                type="button"
                class="focus-ring press flex h-9 w-full items-center gap-2.5 rounded-md px-2 text-left text-sm text-fg-muted hover:bg-tint hover:text-fg"
                @click="reportExport.downloadThemes()"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  class="size-4 shrink-0 fill-none stroke-current stroke-[1.5]"
                  stroke-linejoin="round"
                ><path :d="ICONS.csv" /></svg>{{ $t('results.export.themes') }}
              </button>
            </li>
            <li>
              <button
                type="button"
                class="focus-ring press flex h-9 w-full items-center gap-2.5 rounded-md px-2 text-left text-sm text-fg-muted hover:bg-tint hover:text-fg"
                @click="reportExport.downloadReport()"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  class="size-4 shrink-0 fill-none stroke-current stroke-[1.5]"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                ><path :d="ICONS.markdown" /></svg>{{ $t('results.export.report') }}
              </button>
            </li>
            <li
              v-for="tool in (['jira', 'notion'] as const)"
              :key="tool"
            >
              <button
                type="button"
                class="focus-ring press flex h-9 w-full items-center gap-2.5 rounded-md px-2 text-left text-sm text-fg-muted hover:bg-tint hover:text-fg"
                @click="tool === 'jira' ? reportExport.downloadJira() : reportExport.downloadNotion()"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  class="size-4 shrink-0 fill-none stroke-current stroke-[1.5]"
                  stroke-linejoin="round"
                ><path :d="ICONS.csv" /></svg>{{ $t(`results.export.${tool}`) }}
              </button>
            </li>
            <li v-if="session.review.value">
              <button
                type="button"
                class="focus-ring press flex h-9 w-full items-center gap-2.5 rounded-md px-2 text-left text-sm text-fg-muted hover:bg-tint hover:text-fg"
                @click="cleanedFile.download()"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  class="size-4 shrink-0 fill-none stroke-current stroke-[1.5]"
                  stroke-linejoin="round"
                ><path :d="ICONS.file" /></svg>{{ $t('review.downloadFile') }}
              </button>
            </li>
          </ul>
        </section>
      </WorkspaceSidebar>
    </template>

    <div
      class="grid min-w-0 flex-1 items-start"
      :class="openTheme ? 'xl:grid-cols-[minmax(0,1fr)_24rem]' : ''"
    >
      <div class="min-w-0 px-4 pt-6 pb-16 sm:px-6 lg:pt-8">
        <h1 class="text-xl font-semibold text-balance">
          {{ $t('results.heading') }}
        </h1>
        <div
          v-if="demo"
          class="mt-4 max-w-measure rounded-md border border-line bg-surface px-4 py-3 text-sm"
          role="note"
        >
          <p>
            <span class="font-medium">{{ $t('results.demo.label') }}</span>
            {{ $t('results.demo.note', { date: date(demo.createdAt) }) }}
            <template v-if="!session.review.value">
              {{ $t('results.demo.noFile', { n: number(Object.keys(demo.items).length) }) }}
            </template>
          </p>
          <p
            v-if="demo.standIn"
            class="mt-1 text-danger"
          >
            {{ $t('results.demo.standIn') }}
          </p>
          <button
            type="button"
            class="focus-ring press mt-2 rounded-sm text-accent underline-offset-4 hover:underline"
            @click="leaveDemo"
          >
            {{ $t('results.demo.leave') }}
          </button>
        </div>
        <!-- The dashboard's top (#235): one pastel hero card with the two figures, then one tile per kind in its colour. -->
        <div class="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <div class="rounded-lg bg-accent-soft p-5 text-on-soft sm:col-span-2 xl:col-span-1 xl:row-span-1">
            <p class="font-display text-4xl leading-none font-semibold tabular-nums">
              {{ number(analyzed) }}
            </p>
            <p class="mt-2 text-sm">
              {{ $t('results.dashboard.analyzedWith', { model }, analyzed) }}
            </p>
            <p class="mt-4 max-w-[36ch] text-xs text-on-soft/80">
              {{ $t('results.lead', { n: number(analyzed), model }, analyzed).split('. ').slice(1).join('. ') }} {{ $t('results.several') }}
            </p>
          </div>
          <a
            v-for="section in report.sections"
            :key="section.kind"
            :href="`#${section.kind}`"
            class="focus-ring press flex flex-col rounded-lg p-5 text-on-soft"
            :class="SOFT[section.kind]"
          >
            <span class="text-sm font-medium">{{ $t(`results.kinds.${section.kind}.title`) }}</span>
            <span class="mt-3 font-display text-3xl leading-none font-semibold tabular-nums">{{ number(total(section)) }}</span>
            <span class="mt-2 text-xs text-on-soft/80">{{ $t('results.dashboard.ofThemes', { n: number(themeCount) }) }}</span>
            <ChartBar
              class="mt-4"
              :value="themeCount ? total(section) / themeCount : 0"
              :tone="section.kind"
            />
          </a>
        </div>

        <!-- Three findings (#215): chosen by the counts, the sentences are templates with the counted numbers. -->
        <section
          v-if="findings.length > 0"
          class="mt-6 rounded-lg border border-line bg-surface p-4 sm:p-5"
          aria-labelledby="summary-heading"
        >
          <h2
            id="summary-heading"
            class="text-lg font-semibold"
          >
            {{ $t('results.summary.title') }}
          </h2>
          <p class="mt-1 text-sm text-fg-muted">
            {{ $t('results.summary.lead') }}
          </p>
          <ol class="mt-4 space-y-3">
            <li
              v-for="(finding, index) in findings"
              :key="finding.key"
              class="flex gap-3"
            >
              <span class="mt-0.5 shrink-0 rounded-full bg-tint px-2 py-0.5 font-mono text-xs tabular-nums">{{ number(index + 1) }}</span>
              <span class="min-w-0">
                <span class="text-pretty">{{ $t(`results.summary.${finding.key}`, findingParams(finding)) }}</span>
                <button
                  v-if="themeOfFinding(finding)"
                  type="button"
                  class="focus-ring press ml-2 rounded-sm text-sm text-accent underline-offset-4 hover:underline"
                  @click="open(themeOfFinding(finding)!.kind, themeOfFinding(finding)!.theme)"
                >{{ $t('results.summary.open', { name: themeOfFinding(finding)!.theme.name }) }}</button>
              </span>
            </li>
          </ol>
        </section>

        <section
          v-for="section in report.sections"
          :id="section.kind"
          :key="section.kind"
          class="mt-6 scroll-mt-20 rounded-lg border border-line bg-surface p-4 sm:p-5"
          :aria-labelledby="`${section.kind}-heading`"
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2
                :id="`${section.kind}-heading`"
                class="flex items-center gap-2 text-lg font-semibold"
              >
                <span
                  aria-hidden="true"
                  class="size-2 rounded-full"
                  :class="DOT[section.kind]"
                />{{ $t(`results.kinds.${section.kind}.title`) }}
              </h2>
              <span class="rounded-full bg-tint px-2 py-0.5 font-mono text-xs text-fg-muted tabular-nums">{{ number(total(section)) }}</span>
              <p class="mt-1 text-sm text-fg-muted">
                {{ $t(`results.kinds.${section.kind}.lead`) }}
              </p>
            </div>
            <fieldset
              v-if="section.main.length > 0"
              class="inline-flex rounded-full border border-line bg-canvas p-0.5"
            >
              <legend class="sr-only">
                {{ $t('results.dashboard.view.label') }}
              </legend>
              <label
                v-for="option in ['table', 'cards'] as const"
                :key="option"
                class="press cursor-pointer rounded-full px-3 py-1 text-xs font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-accent"
                :class="view === option ? 'bg-fg text-canvas' : 'text-fg-muted hover:text-fg'"
              >
                <input
                  v-model="view"
                  type="radio"
                  :name="`view-${section.kind}`"
                  :value="option"
                  class="sr-only"
                >
                {{ $t(`results.dashboard.view.${option}`) }}
              </label>
            </fieldset>
          </div>

          <ul
            v-if="section.main.length > 0 && view === 'cards'"
            class="mt-4 grid gap-3 md:grid-cols-2 2xl:grid-cols-3"
          >
            <li
              v-for="theme in section.main"
              :key="theme.labels[0]"
            >
              <button
                type="button"
                :data-theme-key="keyOf(section.kind, theme)"
                :aria-expanded="openKey === keyOf(section.kind, theme)"
                class="focus-ring press flex h-full w-full flex-col rounded-md border p-4 text-left"
                :class="openKey === keyOf(section.kind, theme) ? 'border-accent bg-tint' : 'border-line bg-canvas hover:border-line-strong'"
                @click="open(section.kind, theme)"
              >
                <span class="flex w-full items-start justify-between gap-3">
                  <span class="font-medium text-pretty wrap-anywhere">{{ theme.name }}</span>
                  <span
                    class="shrink-0 rounded-full px-2 py-0.5 font-mono text-xs text-on-soft tabular-nums"
                    :class="SOFT[section.kind]"
                  >{{ number(theme.count) }}</span>
                </span>
                <span class="mt-3 flex w-full items-center gap-3 text-xs text-fg-muted">
                  <span class="w-9 shrink-0 font-mono tabular-nums">{{ percent(theme.share) }}</span>
                  <ChartBar
                    class="min-w-0 flex-1"
                    :value="barLength(theme.share, report.largestShare)"
                    :tone="section.kind"
                  />
                  <span class="shrink-0 rounded-full bg-tint px-2 py-0.5">{{ $t(`results.intensity.${level(theme)}`) }} <span class="font-mono tabular-nums">{{ decimal(theme.intensity, 1) }}</span></span>
                </span>
                <q
                  v-if="theme.quotes[0]"
                  class="mt-3 line-clamp-2 text-sm text-fg-muted"
                ><PlaceholderText :text="theme.quotes[0].quote" /></q>
                <span
                  v-else
                  class="mt-3 text-sm text-fg-muted"
                >{{ $t('results.dashboard.noQuote') }}</span>
              </button>
            </li>
          </ul>

          <p
            v-if="total(section) === 0"
            class="mt-4 text-fg-muted"
          >
            {{ $t(`results.kinds.${section.kind}.none`) }}
          </p>

          <table
            v-if="section.main.length > 0 && view === 'table'"
            class="mt-4 w-full table-fixed border-separate border-spacing-0 text-sm"
          >
            <caption class="sr-only">
              {{ $t('workspace.report.caption', { kind: $t(`results.kinds.${section.kind}.title`) }) }}
            </caption>
            <colgroup>
              <col>
              <col class="w-20">
              <col class="w-40 lg:w-48">
              <col class="w-36">
            </colgroup>
            <thead>
              <tr>
                <th
                  scope="col"
                  class="sticky top-14 z-10 h-9 border-b border-line bg-surface px-3 text-left text-xs font-medium text-fg-muted"
                >
                  {{ $t('workspace.report.theme') }}
                </th>
                <th
                  scope="col"
                  class="sticky top-14 z-10 border-b border-line bg-surface px-3 text-right text-xs font-medium text-fg-muted"
                >
                  {{ $t('results.column.texts') }}
                </th>
                <th
                  scope="col"
                  class="sticky top-14 z-10 border-b border-line bg-surface px-3 text-left text-xs font-medium text-fg-muted"
                >
                  {{ $t('results.column.share') }}
                </th>
                <th
                  scope="col"
                  class="sticky top-14 z-10 border-b border-line bg-surface px-3 text-left text-xs font-medium text-fg-muted"
                >
                  {{ $t('results.column.intensity') }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="theme in section.main"
                :key="theme.labels[0]"
                class="cursor-pointer"
                :class="openKey === keyOf(section.kind, theme) ? 'bg-tint' : 'hover:bg-tint/60'"
                @click="open(section.kind, theme)"
              >
                <td class="relative border-b border-line px-3 py-2.5">
                  <span
                    v-if="openKey === keyOf(section.kind, theme)"
                    aria-hidden="true"
                    class="absolute inset-y-2 left-0 w-0.5 rounded-full bg-accent"
                  />
                  <button
                    type="button"
                    :data-theme-key="keyOf(section.kind, theme)"
                    :aria-expanded="openKey === keyOf(section.kind, theme)"
                    class="focus-ring rounded-sm text-left font-medium text-pretty wrap-anywhere"
                    @click.stop="open(section.kind, theme)"
                  >
                    {{ theme.name }}
                  </button>
                </td>
                <td class="border-b border-line px-3 text-right font-mono tabular-nums">
                  {{ number(theme.count) }}
                </td>
                <td class="border-b border-line px-3">
                  <span class="flex items-center gap-3">
                    <span class="w-9 shrink-0 font-mono tabular-nums">{{ percent(theme.share) }}</span>
                    <ChartBar
                      class="min-w-0 flex-1"
                      :value="barLength(theme.share, report.largestShare)"
                      :tone="section.kind"
                    />
                  </span>
                </td>
                <td class="border-b border-line px-3">
                  {{ $t(`results.intensity.${level(theme)}`) }}
                  <span class="font-mono text-fg-muted tabular-nums">{{ decimal(theme.intensity, 1) }}</span><span class="sr-only">&nbsp;{{ $t('results.intensity.outOf') }}</span>
                </td>
              </tr>
            </tbody>
          </table>

          <div
            v-if="section.few.length > 0"
            class="mt-5"
          >
            <h3 class="text-sm text-fg-muted">
              {{ $t(`results.kinds.${section.kind}.few`, { n: number(section.few.length), min: LOW_CONFIDENCE_BELOW }, section.few.length) }}
            </h3>
            <ul class="mt-2 flex flex-wrap gap-2">
              <li
                v-for="theme in section.few"
                :key="theme.labels[0]"
              >
                <button
                  type="button"
                  :data-theme-key="keyOf(section.kind, theme)"
                  :aria-expanded="openKey === keyOf(section.kind, theme)"
                  class="focus-ring press flex items-baseline gap-2 rounded-full border px-3 py-1 text-left text-sm"
                  :class="openKey === keyOf(section.kind, theme) ? 'border-accent bg-tint' : 'border-line hover:bg-tint'"
                  @click="open(section.kind, theme)"
                >
                  <span class="wrap-anywhere">{{ theme.name }}</span>
                  <span class="font-mono text-xs text-fg-muted tabular-nums">{{ number(theme.count) }}<span class="sr-only">&nbsp;{{ $t('results.textsWord', theme.count) }}</span></span>
                </button>
              </li>
            </ul>
          </div>
        </section>

        <!-- Opportunities (#215): the strongest pains and gains as questions for the value map; suggestions from the counts, labelled as such. -->
        <section
          id="opportunities"
          class="mt-6 scroll-mt-20 rounded-lg border border-line bg-surface p-4 sm:p-5"
          aria-labelledby="opportunities-heading"
        >
          <h2
            id="opportunities-heading"
            class="text-lg font-semibold"
          >
            {{ $t('results.opportunities.title') }}
          </h2>
          <p class="mt-1 max-w-measure text-sm text-fg-muted">
            {{ $t('results.opportunities.lead') }}
          </p>
          <p
            v-if="opportunities.length === 0"
            class="mt-4 text-sm text-fg-muted"
          >
            {{ $t('results.opportunities.none') }}
          </p>
          <ul
            v-else
            class="mt-4 grid gap-3 lg:grid-cols-2"
          >
            <li
              v-for="entry in opportunities"
              :key="`${entry.kind}:${entry.theme.name}`"
              class="rounded-md border border-line bg-canvas p-4"
            >
              <p class="flex items-start gap-2 font-medium text-pretty">
                <span
                  aria-hidden="true"
                  class="mt-2 size-2 shrink-0 rounded-full"
                  :class="DOT[entry.kind]"
                /><span>{{ $t(`results.opportunities.question.${entry.kind}`, { name: entry.theme.name }) }}</span>
              </p>
              <p class="mt-2 text-sm text-fg-muted">
                {{ $t('results.opportunities.basis', { n: number(entry.theme.count), share: percent(entry.theme.share), intensity: `${$t(`results.intensity.${level(entry.theme)}`)} ${decimal(entry.theme.intensity, 1)}` }) }}
              </p>
              <p class="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <span class="text-fg-muted">{{ $t('results.opportunities.next') }}</span>
                <span class="rounded-full bg-tint px-2 py-0.5 text-xs font-medium">{{ $t(`results.opportunities.step.${entry.step}`) }}</span>
                <span class="text-fg-muted">{{ $t(`results.opportunities.why.${entry.step}`) }}</span>
              </p>
            </li>
          </ul>
        </section>

        <WorkspaceReportSegments
          :themes="tagging.themes.value!"
          :contexts="contexts"
        />
        <WorkspaceReportCompare
          :themes="tagging.themes.value!"
          :contexts="contexts"
        />
        <WorkspaceReportExplorer
          :themes="tagging.themes.value!"
          @open="open"
        />
      </div>

      <WorkspaceDrawer
        :open="Boolean(openTheme)"
        :title="openTheme?.theme.name ?? ''"
        :sub="openTheme ? $t(`results.kinds.${openTheme.kind}.title`) : undefined"
        focus-on-open
        @close="close"
      >
        <template v-if="openTheme">
          <dl class="grid grid-cols-3 gap-3 text-sm">
            <div>
              <dt class="text-xs text-fg-muted">
                {{ $t('results.column.texts') }}
              </dt>
              <dd class="font-mono tabular-nums">
                {{ number(openTheme.theme.count) }}
              </dd>
            </div>
            <template v-if="!openTheme.few">
              <div>
                <dt class="text-xs text-fg-muted">
                  {{ $t('results.column.share') }}
                </dt>
                <dd class="font-mono tabular-nums">
                  {{ percent(openTheme.theme.share) }}
                </dd>
              </div>
              <div>
                <dt class="text-xs text-fg-muted">
                  {{ $t('results.column.intensity') }}
                </dt>
                <dd>
                  {{ $t(`results.intensity.${level(openTheme.theme)}`) }}
                  <span class="font-mono text-fg-muted tabular-nums">{{ decimal(openTheme.theme.intensity, 1) }}</span><span class="sr-only">&nbsp;{{ $t('results.intensity.outOf') }}</span>
                </dd>
              </div>
            </template>
          </dl>
          <dl class="mt-4 space-y-1 text-sm">
            <div class="flex flex-wrap gap-x-2 gap-y-0.5">
              <dt class="text-fg-muted">
                {{ $t('results.sentiments.label') }}
              </dt>
              <dd
                v-for="[sentiment, count] in counted(openTheme.theme.sentiment)"
                :key="sentiment"
              >
                {{ $t(`results.sentiments.${sentiment}`) }} <span class="font-mono text-fg-muted tabular-nums">{{ number(count) }}</span>
              </dd>
            </div>
            <div class="flex flex-wrap gap-x-2 gap-y-0.5">
              <dt class="text-fg-muted">
                {{ $t('results.types.label') }}
              </dt>
              <dd
                v-for="[type, count] in counted(openTheme.theme.types)"
                :key="type"
              >
                {{ $t(`results.types.${typeKey(type)}`) }} <span class="font-mono text-fg-muted tabular-nums">{{ number(count) }}</span>
              </dd>
            </div>
          </dl>
          <h3 class="mt-6 border-b border-line pb-2 text-sm font-medium">
            {{ $t('workspace.report.quotes') }}
          </h3>
          <ThemeEvidence
            :key="openKey"
            class="mt-3"
            :theme="openTheme.theme"
          />
        </template>
      </WorkspaceDrawer>
    </div>
  </WorkspaceBody>

  <!-- No report yet: the same workspace, so the steps and the file stay in view, and one card with the next step. -->
  <WorkspaceBody
    v-else
    :sidebar-label="$t('workspace.report.sidebar')"
  >
    <template #sidebar>
      <WorkspaceSidebar current="report" />
    </template>
    <div class="min-w-0 px-4 pt-6 pb-16 sm:px-6 lg:pt-8">
      <div class="max-w-measure rounded-lg border border-line bg-surface p-5 sm:p-6">
        <h1 class="text-xl font-semibold">
          {{ $t('results.empty.heading') }}
        </h1>
        <p class="mt-2 text-md text-fg-muted">
          {{ $t('results.empty.body') }}
        </p>
        <NuxtLink
          :to="localePath('/analyze')"
          class="focus-ring press mt-5 inline-flex h-9 items-center rounded-md bg-fg px-3.5 font-medium text-canvas"
        >
          {{ $t('results.empty.analyze') }}
        </NuxtLink>
      </div>
    </div>
  </WorkspaceBody>
</template>
