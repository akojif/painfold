<script setup lang="ts">
// The grouping visual of the start page: three invented quotes, three groups
// with invented counts out of 200, in the category colours.
const GROUPS = [
  { kind: 'jobs', count: 54 },
  { kind: 'pains', count: 38 },
  { kind: 'gains', count: 23 },
] as const
const { number } = useFormat()
</script>

<template>
  <div
    class="grid gap-5 self-center sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
  >
    <ul class="flex flex-col gap-3 text-base text-fg-muted">
      <li
        v-for="quote in ['a', 'b', 'c']"
        :key="quote"
        class="border-l border-line pl-3"
      >
        {{ $t(`landing.how.find.quotes.${quote}`) }}
      </li>
    </ul>
    <dl class="flex flex-col gap-4 text-base">
      <div
        v-for="group in GROUPS"
        :key="group.kind"
      >
        <dt class="text-xs text-fg-muted">
          {{ $t(`results.kinds.${group.kind}.title`) }}
        </dt>
        <dd class="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-3">
          <span>{{ $t(`landing.how.find.groups.${group.kind}`) }}</span>
          <span class="shrink-0 font-mono text-sm text-fg-muted tabular-nums">{{ $t('landing.how.find.texts', { n: number(group.count) }) }}</span>
        </dd>
        <ChartBar
          class="mt-1.5"
          :value="group.count / 200"
          :tone="group.kind"
        />
      </div>
    </dl>
    <p class="text-sm text-fg-muted sm:col-span-2">
      {{ $t('landing.how.example') }}
    </p>
  </div>
</template>
