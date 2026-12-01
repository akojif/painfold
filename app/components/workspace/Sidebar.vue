<script setup lang="ts">
// The workspace sidebar (#235, after the dashboard reference): the brand block
// with what is open, the four steps as rows with icons and counts, the page's
// own groups (slot), and the one figure this product is about at the bottom:
// the bytes that left the browser, from the same log as the header's pill.
// Rows are 36 px, groups have a small sentence-case label, the current step
// sits on a raised row.
const props = defineProps<{ current: 'import' | 'review' | 'analyze' | 'report' }>()
const localePath = useLocalePath()
const { t } = useI18n()
const { number } = useFormat()
const session = useSession()
const tagging = useTagging()
const { sentBytes, foreign } = useNetworkLog()

const left = computed(() => (session.revision.value, session.review.value?.counts().left ?? 0))
const themes = computed(() => (tagging.themes.value ? Object.values(tagging.themes.value).reduce((sum, list) => sum + list.length, 0) : 0))
const fileLabel = computed(() => session.table.value?.fileName ?? (tagging.demo.value ? t('workspace.sidebar.demoFile', { n: number(Object.keys(tagging.demo.value.items).length) }) : ''))
const rows = computed(() => (session.table.value ? t('file.rows', { n: number(session.table.value.rows.length) }, session.table.value.rows.length) : ''))

type Step = { id: 'import' | 'review' | 'analyze' | 'report', to?: string, done: boolean, meta?: string }
const steps = computed<Step[]>(() => [
  { id: 'import', to: session.table.value ? localePath('/') : undefined, done: Boolean(session.table.value) && props.current !== 'import' },
  { id: 'review', to: session.review.value ? localePath('/review') : undefined, done: Boolean(session.review.value) && left.value === 0 && props.current !== 'review', meta: session.review.value && left.value > 0 ? number(left.value) : undefined },
  { id: 'analyze', to: session.review.value ? localePath('/analyze') : undefined, done: Boolean(tagging.themes.value) && props.current !== 'analyze', meta: tagging.state.value === 'running' ? t('nav.meta.running') : undefined },
  { id: 'report', to: tagging.themes.value ? localePath('/report') : undefined, done: false, meta: themes.value ? number(themes.value) : undefined },
])
const ICONS: Record<Step['id'], string> = {
  import: 'M8 2v8m0 0 3-3M8 10 5 7M3 11v2h10v-2',
  review: 'M3 4.5h3M3 8h3M3 11.5h3M8 4.5h5M8 8h5M8 11.5h5',
  analyze: 'M7 2.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9ZM10.5 10.5 14 14',
  report: 'M3 13V9M7 13V5M11 13V7M15 13H1',
}
</script>

<template>
  <div class="flex items-center gap-2.5 px-2 pt-1">
    <span
      aria-hidden="true"
      class="relative size-7 shrink-0 rounded-md bg-fg after:absolute after:inset-x-1.5 after:top-[11px] after:h-[3px] after:rounded-[1px] after:bg-canvas"
    />
    <span class="min-w-0">
      <span class="block text-sm font-semibold">{{ $t('app.name') }}</span>
      <MiddleTruncate
        class="block text-xs text-fg-muted"
        :text="rows ? `${fileLabel}, ${rows}` : fileLabel"
      />
    </span>
  </div>

  <nav
    :aria-label="$t('nav.label')"
    class="space-y-1"
  >
    <p class="px-2 text-[11px] font-medium tracking-wide text-fg-muted">
      {{ $t('workspace.sidebar.steps') }}
    </p>
    <ol class="space-y-0.5">
      <li
        v-for="step in steps"
        :key="step.id"
        :aria-current="step.id === current ? 'step' : undefined"
      >
        <component
          :is="step.to && step.id !== current ? 'a' : 'span'"
          :href="step.id !== current ? step.to : undefined"
          class="flex h-9 items-center gap-2.5 rounded-md px-2 text-sm"
          :class="step.id === current ? 'bg-raised font-medium text-fg shadow-raised' : step.to ? 'focus-ring text-fg-muted hover:bg-tint hover:text-fg' : 'text-fg-muted/60'"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            class="size-4 shrink-0 fill-none stroke-current stroke-[1.5]"
            stroke-linecap="round"
            stroke-linejoin="round"
          ><path :d="ICONS[step.id]" /></svg>
          <span class="flex-1 truncate">{{ $t(`nav.steps.${step.id}`) }}<span
            v-if="step.done"
            class="sr-only"
          >, {{ $t('nav.done') }}</span></span>
          <svg
            v-if="step.done"
            aria-hidden="true"
            viewBox="0 0 16 16"
            class="size-3.5 shrink-0 fill-none stroke-current stroke-2 text-accent"
          ><path d="M3.5 8.5 6.5 11.5 12.5 4.5" /></svg>
          <span
            v-else-if="step.meta"
            class="rounded-full bg-tint px-2 py-0.5 font-mono text-xs text-fg-muted tabular-nums"
          >{{ step.meta }}</span>
        </component>
      </li>
    </ol>
  </nav>

  <slot />

  <div class="rounded-md border border-line bg-canvas p-3 lg:mt-auto">
    <p class="flex items-center justify-between text-xs text-fg-muted">
      <span>{{ $t('header.outbound') }}</span>
      <span
        aria-hidden="true"
        class="size-1.5 rounded-full"
        :class="foreign.length > 0 ? 'bg-danger' : 'bg-accent'"
      />
    </p>
    <p
      class="mt-1.5 font-mono text-lg font-medium tabular-nums"
      :class="foreign.length > 0 ? 'text-danger' : ''"
    >
      {{ $t('header.bytes', { n: number(sentBytes) }, sentBytes) }}
    </p>
    <ChartBar
      class="mt-2"
      tone="accent"
      :value="sentBytes > 0 ? 1 : 0"
    />
    <p class="mt-2 text-xs text-fg-muted">
      {{ sentBytes === 0 ? $t('workspace.sidebar.nothingSent') : $t('workspace.sidebar.sent') }}
    </p>
  </div>
</template>
