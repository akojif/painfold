<script setup lang="ts">
// Segments and trends in the report (v0.4, #187, #203): the strongest themes
// by one kept-as-is column at a time (channel, plan, country), and over time
// when a date column exists. Every number comes from core/ai/segments.ts, with
// one rule stated here: groups and periods show from 10 texts, a theme's cell
// from 5. The tables are the text alternative; the bars are decoration.
import { KINDS, type Kind } from '~~/core/ai/merge'
import { dateColumn, growing, MIN_CELL, MIN_GROUP, OTHER, segment, segmentColumns, themeKey, trend, type ItemContext, type ThemeItems } from '~~/core/ai/segments'
import type { Theme } from '~~/core/ai/themes'

const props = defineProps<{ themes: Readonly<Record<Kind, readonly Theme[]>>, contexts: readonly ItemContext[] }>()
const { number, percent, date, month } = useFormat()
const localePath = useLocalePath()

/** The themes worth a row: at least MIN_CELL texts overall, the most texts first, up to this many per kind. */
const ROWS_PER_KIND = 4
const TREND_THEMES = 6
const strong = computed<Array<Theme & ThemeItems>>(() => KINDS.flatMap(kind => [...props.themes[kind]].filter(theme => theme.count >= MIN_CELL).sort((a, b) => b.count - a.count).slice(0, ROWS_PER_KIND)))
const themeItems = computed<ThemeItems[]>(() => strong.value.map(theme => ({ kind: theme.kind, name: theme.name, items: theme.items })))

// Segments: one column at a time.
const columns = computed(() => segmentColumns(props.contexts))
const column = ref<string>()
watch(columns, (list) => {
  if (!column.value || !list.includes(column.value)) column.value = list[0]
}, { immediate: true })
const segmentation = computed(() => (column.value ? segment(props.contexts, column.value, themeItems.value) : undefined))
const groupLabel = (key: string, label: string, values: number) => (key === OTHER ? t('results.segments.other', { n: number(values) }, values) : label)
const { t } = useI18n()

// Trends: by period, when a kept column is a date.
const dated = computed(() => dateColumn(props.contexts))
const trendData = computed(() => (dated.value ? trend(props.contexts, dated.value.column, themeItems.value.slice(0, TREND_THEMES)) : undefined))
const trendThemes = computed(() => strong.value.slice(0, TREND_THEMES))
const growingList = computed(() => (trendData.value ? growing(themeItems.value, trendData.value.periods) : []))
const shownPeriods = computed(() => trendData.value?.periods.filter(period => !period.tooFew) ?? [])
// A whole calendar month reads as its name; a week, a merged span or a single day as its dates.
const periodLabel = (period: { start: string, end: string }) => {
  if (trendData.value?.unit === 'month' && period.start.slice(0, 7) === period.end.slice(0, 7)) return month(period.start)
  return period.start === period.end ? date(period.start) : t('results.trends.period', { start: date(period.start), end: date(period.end) })
}
const cell = (cells: Map<string, { count: number | undefined, share: number | undefined }>, theme: ThemeItems) => cells.get(themeKey(theme))
</script>

<template>
  <section
    v-if="segmentation"
    id="segments"
    class="mt-10 scroll-mt-20"
    aria-labelledby="segments-heading"
  >
    <h2
      id="segments-heading"
      class="text-lg font-semibold"
    >
      {{ $t('results.segments.title') }}
    </h2>
    <p class="mt-1 max-w-measure text-sm text-fg-muted">
      {{ $t('results.segments.lead', { n: number(segmentation.total), group: number(MIN_GROUP), cell: number(MIN_CELL) }) }}
    </p>
    <p class="sr-only">
      {{ $t('results.segments.summary', { column: segmentation.column, groups: number(segmentation.groups.length), themes: number(strong.length) }) }}
    </p>

    <fieldset
      v-if="columns.length > 1"
      class="mt-4 inline-flex flex-wrap items-center gap-x-3 gap-y-2 text-sm"
    >
      <legend class="float-left mr-1 text-fg-muted">
        {{ $t('results.segments.by') }}
      </legend>
      <span class="inline-flex rounded-md border border-line bg-surface p-0.5">
        <label
          v-for="option in columns"
          :key="option"
          class="press cursor-pointer rounded-sm px-2.5 py-1 has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-accent"
          :class="column === option ? 'bg-canvas font-medium text-fg shadow-raised' : 'text-fg-muted hover:text-fg'"
        >
          <input
            v-model="column"
            type="radio"
            name="segment-column"
            :value="option"
            class="sr-only"
          >
          {{ option }}
        </label>
      </span>
    </fieldset>

    <div class="mt-4 overflow-x-auto">
      <table class="w-full min-w-[40rem] border-separate border-spacing-0 text-sm">
        <caption class="sr-only">
          {{ $t('results.segments.caption', { column: segmentation.column }) }}
        </caption>
        <thead>
          <tr>
            <th
              scope="col"
              class="h-9 border-b border-line px-3 text-left text-xs font-medium text-fg-muted"
            >
              {{ $t('workspace.report.theme') }}
            </th>
            <th
              scope="col"
              class="border-b border-line px-3 text-left text-xs font-medium text-fg-muted"
            >
              {{ $t('results.segments.overall') }}
              <span class="block font-mono font-normal tabular-nums">{{ number(segmentation.total) }}</span>
            </th>
            <th
              v-for="group in segmentation.groups"
              :key="group.key"
              scope="col"
              class="border-b border-line px-3 text-left text-xs font-medium text-fg-muted"
            >
              {{ groupLabel(group.key, group.label, segmentation.other.values) }}
              <span class="block font-mono font-normal tabular-nums">{{ number(group.count) }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="theme in strong"
            :key="themeKey(theme)"
          >
            <th
              scope="row"
              class="border-b border-line px-3 py-2.5 text-left font-medium text-pretty wrap-anywhere"
            >
              {{ theme.name }}
              <span class="block text-xs font-normal text-fg-muted">{{ $t(`results.kinds.${theme.kind}.title`) }}</span>
            </th>
            <td class="border-b border-line px-3 font-mono tabular-nums">
              {{ number(theme.count) }} <span class="text-fg-muted">{{ percent(theme.share) }}</span>
            </td>
            <td
              v-for="group in segmentation.groups"
              :key="group.key"
              class="border-b border-line px-3"
            >
              <template v-if="cell(group.cells, theme)?.count !== undefined">
                <span class="font-mono tabular-nums">{{ number(cell(group.cells, theme)!.count!) }} <span class="text-fg-muted">{{ percent(cell(group.cells, theme)!.share!) }}</span></span>
                <ChartBar
                  class="mt-1 w-20"
                  :value="cell(group.cells, theme)!.share!"
                />
              </template>
              <span
                v-else
                class="text-fg-muted whitespace-nowrap"
              >{{ $t('results.segments.fewer', { n: number(MIN_CELL) }) }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="mt-3 max-w-measure space-y-1 text-sm text-fg-muted">
      <p v-if="segmentation.withoutValue > 0">
        {{ $t('results.segments.withoutValue', { n: number(segmentation.withoutValue) }, segmentation.withoutValue) }}
      </p>
      <p v-if="segmentation.hidden > 0">
        {{ $t('results.segments.hidden', { n: number(segmentation.hidden), group: number(MIN_GROUP) }, segmentation.hidden) }}
      </p>
      <p>{{ $t('results.segments.disclosure', { cell: number(MIN_CELL) }) }}</p>
      <i18n-t
        keypath="results.segments.accuracy"
        tag="p"
      >
        <template #link>
          <NuxtLink
            :to="localePath('/accuracy')"
            class="focus-ring rounded-sm text-accent underline-offset-4 hover:underline"
          >
            {{ $t('results.segments.accuracyLink') }}
          </NuxtLink>
        </template>
      </i18n-t>
    </div>
  </section>

  <section
    v-if="trendData && dated"
    id="trends"
    class="mt-10 scroll-mt-20"
    aria-labelledby="trends-heading"
  >
    <h2
      id="trends-heading"
      class="text-lg font-semibold"
    >
      {{ $t('results.trends.title') }}
    </h2>
    <p class="mt-1 max-w-measure text-sm text-fg-muted">
      {{ $t(trendData.unit === 'month' ? 'results.trends.leadMonth' : 'results.trends.leadWeek', { column: dated.column, group: number(MIN_GROUP) }) }}
      <template v-if="trendData.withoutDate > 0">
        {{ $t('results.trends.withoutDate', { n: number(trendData.withoutDate) }, trendData.withoutDate) }}
      </template>
    </p>
    <p class="sr-only">
      {{ $t('results.trends.summary', { periods: number(shownPeriods.length), themes: number(trendThemes.length) }) }}
    </p>

    <div class="mt-4 overflow-x-auto">
      <table class="w-full min-w-[40rem] border-separate border-spacing-0 text-sm">
        <caption class="sr-only">
          {{ $t('results.trends.caption') }}
        </caption>
        <thead>
          <tr>
            <th
              scope="col"
              class="h-9 border-b border-line px-3 text-left text-xs font-medium text-fg-muted"
            >
              {{ $t('results.trends.periodColumn') }}
            </th>
            <th
              scope="col"
              class="border-b border-line px-3 text-right text-xs font-medium text-fg-muted"
            >
              {{ $t('results.column.texts') }}
            </th>
            <th
              v-for="theme in trendThemes"
              :key="themeKey(theme)"
              scope="col"
              class="border-b border-line px-3 text-left text-xs font-medium text-fg-muted"
            >
              {{ theme.name }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="period in trendData.periods"
            :key="period.key"
          >
            <th
              scope="row"
              class="border-b border-line px-3 py-2.5 text-left font-medium whitespace-nowrap"
            >
              {{ periodLabel(period) }}
            </th>
            <td class="border-b border-line px-3 text-right font-mono tabular-nums">
              {{ number(period.count) }}
            </td>
            <template v-if="period.tooFew">
              <td
                class="border-b border-line px-3 text-fg-muted"
                :colspan="trendThemes.length"
              >
                {{ $t('results.trends.tooFew', { n: number(MIN_GROUP) }) }}
              </td>
            </template>
            <template v-else>
              <td
                v-for="theme in trendThemes"
                :key="themeKey(theme)"
                class="border-b border-line px-3"
              >
                <template v-if="cell(period.cells, theme)?.count !== undefined">
                  <span class="font-mono tabular-nums">{{ number(cell(period.cells, theme)!.count!) }} <span class="text-fg-muted">{{ percent(cell(period.cells, theme)!.share!) }}</span></span>
                  <ChartBar
                    class="mt-1 w-20"
                    :value="cell(period.cells, theme)!.share!"
                  />
                </template>
                <span
                  v-else
                  class="text-fg-muted whitespace-nowrap"
                >{{ $t('results.segments.fewer', { n: number(MIN_CELL) }) }}</span>
              </td>
            </template>
          </tr>
        </tbody>
      </table>
    </div>

    <h3 class="mt-6 text-sm font-medium">
      {{ shownPeriods.length >= 2 ? $t('results.trends.growingTitle', { period: periodLabel(shownPeriods[shownPeriods.length - 2]!) }) : $t('results.trends.growingTitleNone') }}
    </h3>
    <p
      v-if="growingList.length === 0"
      class="mt-1 max-w-measure text-sm text-fg-muted"
    >
      {{ shownPeriods.length >= 2 ? $t('results.trends.growingNone', { cell: number(MIN_CELL) }) : $t('results.trends.growingNeeds', { group: number(MIN_GROUP) }) }}
    </p>
    <ul
      v-else
      class="mt-2 space-y-1 text-sm"
    >
      <li
        v-for="entry in growingList"
        :key="entry.theme"
        class="flex flex-wrap items-baseline gap-x-2"
      >
        <span class="font-medium">{{ entry.name }}</span>
        <span class="text-xs text-fg-muted">{{ $t(`results.kinds.${entry.kind}.title`) }}</span>
        <span class="font-mono text-fg-muted tabular-nums">{{ $t('results.trends.change', { before: number(entry.before), after: number(entry.after) }) }}</span>
        <span
          v-if="entry.isNew"
          class="text-fg-muted"
        >{{ $t('results.trends.new') }}</span>
      </li>
    </ul>
    <p class="mt-2 max-w-measure text-sm text-fg-muted">
      {{ $t('results.trends.noForecast') }}
    </p>
  </section>
</template>
