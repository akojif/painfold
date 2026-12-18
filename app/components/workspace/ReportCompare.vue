<script setup lang="ts">
// Compare (#293): any two groups of the analysed texts side by side, a period
// of the trend or a value of a segment column, with each theme's count and
// share in both and the difference in share. Every number comes from
// core/ai/compare.ts under the report's rules (groups from 10 texts, a cell
// from 5). The table is the text alternative; the bars are decoration.
import { compare, compareOptions, defaultSides, type Side } from '~~/core/ai/compare'
import { decodeSide, encodeSide } from '~/composables/useCompareSides'
import type { Kind } from '~~/core/ai/merge'
import { MIN_CELL, MIN_GROUP, type ItemContext, type ThemeItems } from '~~/core/ai/segments'
import { strongThemes } from '~~/core/ai/summary'
import type { Theme } from '~~/core/ai/themes'

const props = defineProps<{ themes: Readonly<Record<Kind, readonly Theme[]>>, contexts: readonly ItemContext[] }>()
const { number, percent } = useFormat()

const themeItems = computed<ThemeItems[]>(() => strongThemes(props.themes).map(theme => ({ kind: theme.kind, name: theme.name, items: theme.items })))
const options = computed(() => compareOptions(props.contexts, themeItems.value))

// The two sides, shared with the Markdown export (useCompareSides).
const { sideA, sideB, periodLabel: periodName, groupLabel, sideName: nameOf } = useCompareSides()
watch(options, (current) => {
  const defaults = defaultSides(current)
  const known = new Set([...current.periods.map(period => `period:${period.key}`), ...current.segments.flatMap(entry => entry.groups.map(group => `segment:${entry.column}:${group.key}`))])
  if (!known.has(sideA.value) || !known.has(sideB.value)) {
    sideA.value = defaults ? encodeSide(defaults[0]) : ''
    sideB.value = defaults ? encodeSide(defaults[1]) : ''
  }
}, { immediate: true })

const result = computed(() => {
  const a = decodeSide(sideA.value)
  const b = decodeSide(sideB.value)
  return a && b ? compare(a, b, props.contexts, themeItems.value) : undefined
})
const periodLabel = (period: { start: string, end: string }) => periodName(period, options.value.unit)
const sideName = (side: Pick<Side, 'spec' | 'start' | 'end' | 'label'>) => nameOf(side, options.value.unit)
const toneOf = (kind: string): 'jobs' | 'pains' | 'gains' | 'neutral' => (kind === 'jobs' || kind === 'pains' || kind === 'gains' ? kind : 'neutral')
const setSide = (index: number, event: Event) => {
  const value = (event.target as HTMLSelectElement).value
  if (index === 0) sideA.value = value
  else sideB.value = value
}
const signed = (difference: number) => `${difference > 0 ? '+' : difference < 0 ? '−' : '±'}${percent(Math.abs(difference))}`
</script>

<template>
  <section
    v-if="options.periods.length >= 2 || options.segments.length > 0"
    id="compare"
    class="mt-10 scroll-mt-20"
    aria-labelledby="compare-heading"
  >
    <h2
      id="compare-heading"
      class="text-lg font-semibold"
    >
      {{ $t('results.compare.title') }}
    </h2>
    <p class="mt-1 max-w-measure text-sm text-fg-muted">
      {{ $t('results.compare.lead', { group: number(MIN_GROUP), cell: number(MIN_CELL) }) }}
    </p>

    <div class="mt-4 flex flex-wrap items-end gap-x-6 gap-y-3 text-sm">
      <label
        v-for="(side, index) in [sideA, sideB]"
        :key="index"
        class="block"
      >
        <span class="text-fg-muted">{{ $t(index === 0 ? 'results.compare.sideA' : 'results.compare.sideB') }}</span>
        <select
          :value="side"
          class="focus-ring mt-1 block h-9 max-w-xs rounded-md border border-line-strong bg-canvas px-2"
          @change="setSide(index, $event)"
        >
          <optgroup
            v-if="options.periods.length > 0"
            :label="$t('results.compare.periods')"
          >
            <option
              v-for="period in options.periods"
              :key="period.key"
              :value="`period:${period.key}`"
            >
              {{ periodLabel(period) }} ({{ number(period.count) }})
            </option>
          </optgroup>
          <optgroup
            v-for="entry in options.segments"
            :key="entry.column"
            :label="entry.column"
          >
            <option
              v-for="group in entry.groups"
              :key="group.key"
              :value="`segment:${entry.column}:${group.key}`"
            >
              {{ groupLabel(entry.column, group.key) }} ({{ number(group.count) }})
            </option>
          </optgroup>
        </select>
      </label>
    </div>

    <template v-if="result">
      <p
        class="mt-3 max-w-measure text-sm text-fg-muted"
        aria-live="polite"
      >
        {{ $t('results.compare.sides', { a: sideName(result.a), na: number(result.a.count), b: sideName(result.b), nb: number(result.b.count) }) }}
      </p>
      <div class="mt-4 overflow-x-auto">
        <table class="w-full min-w-[40rem] border-separate border-spacing-0 text-sm">
          <caption class="sr-only">
            {{ $t('results.compare.caption', { a: sideName(result.a), b: sideName(result.b) }) }}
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
                {{ sideName(result.a) }}
                <span class="block font-mono font-normal tabular-nums">{{ number(result.a.count) }}</span>
              </th>
              <th
                scope="col"
                class="border-b border-line px-3 text-left text-xs font-medium text-fg-muted"
              >
                {{ sideName(result.b) }}
                <span class="block font-mono font-normal tabular-nums">{{ number(result.b.count) }}</span>
              </th>
              <th
                scope="col"
                class="border-b border-line px-3 text-left text-xs font-medium text-fg-muted"
              >
                {{ $t('results.compare.difference') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="entry in result.themes"
              :key="entry.theme"
            >
              <th
                scope="row"
                class="border-b border-line px-3 py-2.5 text-left font-medium text-pretty wrap-anywhere"
              >
                {{ entry.name }}
                <span class="block text-xs font-normal text-fg-muted">{{ $t(`results.kinds.${entry.kind}.title`) }}</span>
              </th>
              <td
                v-for="(cell, side) in [entry.a, entry.b]"
                :key="side"
                class="border-b border-line px-3"
              >
                <template v-if="cell.count !== undefined">
                  <span class="font-mono tabular-nums">{{ number(cell.count) }} <span class="text-fg-muted">{{ percent(cell.share!) }}</span></span>
                  <ChartBar
                    class="mt-1 w-20"
                    :value="cell.share!"
                    :tone="toneOf(entry.kind)"
                  />
                </template>
                <span
                  v-else
                  class="text-fg-muted whitespace-nowrap"
                >{{ $t('results.segments.fewer', { n: number(MIN_CELL) }) }}</span>
              </td>
              <td class="border-b border-line px-3">
                <span
                  v-if="entry.difference !== undefined"
                  class="font-mono tabular-nums"
                >{{ signed(entry.difference) }}</span>
                <span
                  v-else
                  class="text-fg-muted"
                >{{ $t('results.compare.noDifference') }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="mt-3 max-w-measure space-y-1 text-sm text-fg-muted">
        <p v-if="result.hiddenThemes > 0">
          {{ $t('results.compare.hiddenThemes', { n: number(result.hiddenThemes), cell: number(MIN_CELL) }, result.hiddenThemes) }}
        </p>
        <p>{{ $t('results.compare.note', { cell: number(MIN_CELL) }) }}</p>
      </div>
    </template>
    <p
      v-else
      class="mt-3 max-w-measure text-sm text-fg-muted"
    >
      {{ $t('results.compare.same') }}
    </p>
  </section>
</template>
