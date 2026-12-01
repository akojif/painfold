<script setup lang="ts">
// The report visual of the start page: three themes by channel, invented
// counts out of the channel's texts, with shares and bars.
const COLUMNS = ['email', 'chat', 'phone'] as const
const ROWS = [
  { key: 'a', kind: 'pains', cells: { email: [21, 90], chat: [9, 60], phone: [8, 50] } },
  { key: 'b', kind: 'pains', cells: { email: [6, 90], chat: [16, 60], phone: [5, 50] } },
  { key: 'c', kind: 'gains', cells: { email: [12, 90], chat: [7, 60], phone: [4, 50] } },
] as const
const { number, percent } = useFormat()
</script>

<template>
  <div
    class="self-center overflow-x-auto"
  >
    <table class="w-full text-base">
      <thead>
        <tr class="text-left text-xs text-fg-muted">
          <th
            scope="col"
            class="pb-2 font-normal"
          >
            {{ $t('landing.how.read.theme') }}
          </th>
          <th
            v-for="column in COLUMNS"
            :key="column"
            scope="col"
            class="pb-2 pl-4 font-normal"
          >
            {{ $t(`landing.how.read.columns.${column}`) }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="row in ROWS"
          :key="row.key"
          class="border-t border-line"
        >
          <th
            scope="row"
            class="py-3 pr-2 text-left font-normal"
          >
            <span

              aria-hidden="true"

              class="mr-2 inline-block size-1.5 rounded-full align-middle"

              :class="row.kind === 'pains' ? 'bg-pains' : 'bg-gains'"
            /><span class="sr-only">{{ $t(`results.kinds.${row.kind}.title`) }}: </span>{{ $t(`landing.how.read.rows.${row.key}`) }}
          </th>
          <td
            v-for="column in COLUMNS"
            :key="column"
            class="py-3 pl-4 align-top"
          >
            <span class="font-mono text-sm tabular-nums">{{ number(row.cells[column][0]) }}</span>
            <span class="ml-1 text-xs text-fg-muted tabular-nums">{{ percent(row.cells[column][0] / row.cells[column][1]) }}</span>
            <ChartBar
              class="mt-1.5"
              :value="row.cells[column][0] / row.cells[column][1]"
              :tone="row.kind"
            />
          </td>
        </tr>
      </tbody>
    </table>
    <p class="mt-3 text-sm text-fg-muted">
      {{ $t('landing.how.example') }}
    </p>
  </div>
</template>
