<script setup lang="ts">
// All themes (#211): one table of every theme with a count, sortable by any
// column and narrowed by filters, at the end of the report. The ranked sections
// above read top down; this answers "show me everything, sorted my way". Every
// number is one the report already counted (core/ai/explorer.ts). A row opens
// the same drawer as the sections.
import { DEFAULT_SORT, explorerRows, filterRows, NO_FILTERS, sortRows, toggleSort, type ExplorerColumn, type ExplorerFilters, type ExplorerSort } from '~~/core/ai/explorer'
import type { Kind } from '~~/core/ai/merge'
import { LOW_CONFIDENCE_BELOW, type Theme } from '~~/core/ai/themes'

const props = defineProps<{ themes: Readonly<Record<Kind, readonly Theme[]>> }>()
const emit = defineEmits<{ open: [kind: Kind, theme: Theme] }>()
const { t } = useI18n()
const { number, percent, decimal } = useFormat()

const rows = computed(() => explorerRows(props.themes))
const filters = reactive<ExplorerFilters>({ ...NO_FILTERS })
const sort = ref<ExplorerSort>({ ...DEFAULT_SORT })
const matching = computed(() => sortRows(filterRows(rows.value, filters), sort.value))
// The first rows by default; the rest on request, so a report with a hundred themes stays a page.
const FIRST = 25
const expanded = ref(false)
const shown = computed(() => (expanded.value ? matching.value : matching.value.slice(0, FIRST)))
const hidden = computed(() => matching.value.length - shown.value.length)
const onSort = (column: ExplorerColumn) => {
  sort.value = toggleSort(sort.value, column)
}
const MARK: Record<Kind, string> = { jobs: 'bg-jobs', pains: 'bg-pains', gains: 'bg-gains' }
const columns: Array<{ column: ExplorerColumn, label: string, numeric?: boolean }> = [
  { column: 'theme', label: t('workspace.report.theme') },
  { column: 'kind', label: t('results.explorer.kind') },
  { column: 'count', label: t('results.column.texts'), numeric: true },
  { column: 'share', label: t('results.column.share'), numeric: true },
  { column: 'intensity', label: t('results.column.intensity'), numeric: true },
  { column: 'negative', label: t('results.explorer.negative'), numeric: true },
]
</script>

<template>
  <section
    v-if="rows.length > 0"
    id="explorer"
    class="mt-10 scroll-mt-20"
    aria-labelledby="explorer-heading"
  >
    <h2
      id="explorer-heading"
      class="text-lg font-semibold"
    >
      {{ $t('results.explorer.title') }}
    </h2>
    <p class="mt-1 max-w-measure text-sm text-fg-muted">
      {{ $t('results.explorer.lead', { min: number(LOW_CONFIDENCE_BELOW) }) }}
    </p>

    <div class="mt-4 flex flex-wrap items-end gap-x-5 gap-y-3 text-sm">
      <div class="text-sm">
        <label
          for="explorer-kind"
          class="text-fg-muted"
        >{{ $t('results.explorer.kind') }}</label>
        <select
          id="explorer-kind"
          v-model="filters.kind"
          class="focus-ring mt-1 block h-9 rounded-md border border-line-strong bg-canvas px-2"
        >
          <option value="all">
            {{ $t('results.explorer.all') }}
          </option>
          <option
            v-for="kind in (['jobs', 'pains', 'gains'] as const)"
            :key="kind"
            :value="kind"
          >
            {{ $t(`results.kinds.${kind}.title`) }}
          </option>
        </select>
      </div>
      <div class="text-sm">
        <label
          for="explorer-level"
          class="text-fg-muted"
        >{{ $t('results.column.intensity') }}</label>
        <select
          id="explorer-level"
          v-model="filters.level"
          class="focus-ring mt-1 block h-9 rounded-md border border-line-strong bg-canvas px-2"
        >
          <option value="any">
            {{ $t('results.explorer.any') }}
          </option>
          <option
            v-for="level in (['strong', 'moderate', 'mild'] as const)"
            :key="level"
            :value="level"
          >
            {{ $t(`results.intensity.${level}`) }}
          </option>
        </select>
      </div>
      <div class="text-sm">
        <label
          for="explorer-confidence"
          class="text-fg-muted"
        >{{ $t('results.explorer.confidence') }}</label>
        <select
          id="explorer-confidence"
          v-model="filters.confidence"
          class="focus-ring mt-1 block h-9 rounded-md border border-line-strong bg-canvas px-2"
        >
          <option value="any">
            {{ $t('results.explorer.any') }}
          </option>
          <option value="enough">
            {{ $t('results.explorer.confidenceEnough') }}
          </option>
          <option value="low">
            {{ $t('results.explorer.confidenceLow') }}
          </option>
        </select>
      </div>
      <label class="flex h-9 items-center gap-2">
        <input
          v-model="filters.mostlyNegative"
          type="checkbox"
          class="focus-ring size-4 accent-fg"
        >
        {{ $t('results.explorer.mostlyNegative') }}
      </label>
      <p
        class="text-fg-muted tabular-nums"
        aria-live="polite"
      >
        {{ $t('results.explorer.count', { shown: number(matching.length), total: number(rows.length) }, rows.length) }}
      </p>
    </div>

    <div class="mt-4 overflow-x-auto">
      <table class="w-full min-w-[48rem] border-separate border-spacing-0 text-sm">
        <caption class="sr-only">
          {{ $t('results.explorer.caption') }}
        </caption>
        <thead>
          <tr>
            <th
              v-for="entry in columns"
              :key="entry.column"
              scope="col"
              :aria-sort="sort.column === entry.column ? sort.direction : undefined"
              class="h-9 border-b border-line px-3 py-0 text-xs font-medium whitespace-nowrap text-fg-muted"
              :class="entry.numeric ? 'text-right' : 'text-left'"
            >
              <button
                type="button"
                class="focus-ring press inline-flex h-9 items-center gap-1 rounded-sm hover:text-fg"
                :class="[entry.numeric ? 'flex-row-reverse' : '', sort.column === entry.column ? 'text-fg' : '']"
                @click="onSort(entry.column)"
              >
                {{ entry.label }}
                <svg
                  viewBox="0 0 12 12"
                  aria-hidden="true"
                  class="size-3 fill-none stroke-current stroke-[1.4]"
                  :class="sort.column === entry.column ? '' : 'opacity-0'"
                ><path :d="sort.column === entry.column && sort.direction === 'ascending' ? 'M3 7.5 6 4.5l3 3' : 'M3 4.5 6 7.5l3-3'" /></svg>
              </button>
            </th>
            <th
              scope="col"
              class="border-b border-line px-3 text-left text-xs font-medium text-fg-muted"
            >
              {{ $t('results.explorer.quote') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in shown"
            :key="row.key"
          >
            <th
              scope="row"
              class="border-b border-line px-3 py-2.5 text-left font-medium text-pretty wrap-anywhere"
            >
              <button
                type="button"
                class="focus-ring press rounded-sm text-left underline-offset-4 hover:underline"
                :data-explorer-key="row.key"
                @click="emit('open', row.kind, row.theme)"
              >
                {{ row.theme.name }}
              </button>
            </th>
            <td class="border-b border-line px-3 whitespace-nowrap">
              <span
                class="mr-1.5 inline-block size-2 rounded-full align-middle"
                :class="MARK[row.kind]"
                aria-hidden="true"
              /><span class="align-middle">{{ $t(`results.kinds.${row.kind}.title`) }}</span>
            </td>
            <td class="border-b border-line px-3 text-right font-mono tabular-nums">
              {{ number(row.theme.count) }}
            </td>
            <td class="border-b border-line px-3 text-right font-mono tabular-nums">
              {{ percent(row.theme.share) }}
            </td>
            <td class="border-b border-line px-3 text-right whitespace-nowrap">
              {{ $t(`results.intensity.${row.level}`) }} <span class="font-mono text-fg-muted tabular-nums">{{ decimal(row.theme.intensity, 1) }}</span>
            </td>
            <td class="border-b border-line px-3 text-right">
              <span class="font-mono tabular-nums">{{ percent(row.negative) }}</span>
              <ChartBar
                class="mt-1 ml-auto w-16"
                :value="row.negative"
              />
            </td>
            <td class="border-b border-line px-3 py-2.5 text-fg-muted">
              <q
                v-if="row.quote"
                class="line-clamp-2 text-pretty"
              ><PlaceholderText :text="row.quote" /></q>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p
      v-if="shown.length === 0"
      class="mt-3 text-sm text-fg-muted"
    >
      {{ $t('results.explorer.none') }}
    </p>
    <button
      v-else-if="hidden > 0"
      type="button"
      class="press focus-ring mt-3 h-9 rounded-md border border-line-strong px-3 text-sm font-medium hover:bg-surface"
      @click="expanded = true"
    >
      {{ $t('results.explorer.showAll', { n: number(matching.length) }) }}
    </button>
    <button
      v-else-if="expanded && matching.length > FIRST"
      type="button"
      class="press focus-ring mt-3 h-9 rounded-md border border-line-strong px-3 text-sm font-medium hover:bg-surface"
      @click="expanded = false"
    >
      {{ $t('results.explorer.showFewer', { n: number(FIRST) }) }}
    </button>
  </section>
</template>
