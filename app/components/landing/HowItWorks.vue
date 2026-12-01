<script setup lang="ts">
// "How it works" on the start page (#97): the three steps of the released
// product, each with its own visual, built from the same pieces the tool uses.
// The steps stick and stack while scrolling (main.css, stack-step-*); with
// reduced motion they scroll normally. Every value shown is invented and says so.
/** The steps in order, each with its literal stacking class (main.css), which Tailwind only emits when it sees the name. */
const STEPS = [
  { key: 'clean', stack: 'stack-step-1', dim: 'stack-dim-1' },
  { key: 'find', stack: 'stack-step-2', dim: 'stack-dim-2' },
  { key: 'read', stack: 'stack-step-3', dim: '' },
] as const
// The cleaning visual: the three values turn into placeholders once, when the
// step comes into view; with reduced motion it starts cleaned (as ExamplePanel.vue).
const cleaned = ref(false)
const steps = useTemplateRef<HTMLElement>('steps')
let observer: IntersectionObserver | undefined
onMounted(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
    cleaned.value = true
    return
  }
  observer = new IntersectionObserver((entries) => {
    if (!entries.some(entry => entry.isIntersecting)) return
    setTimeout(() => (cleaned.value = true), 500)
    observer?.disconnect()
  }, { threshold: 0.6 })
  const clean = steps.value?.querySelector('[data-step="clean"]')
  if (clean) observer.observe(clean)
})
onBeforeUnmount(() => observer?.disconnect())
const VALUES = [
  { key: 'name', type: 'NAME', token: '[NAME_1]' },
  { key: 'phone', type: 'PHONE', token: '[PHONE_1]' },
  { key: 'email', type: 'EMAIL', token: '[EMAIL_1]' },
] as const
// The grouping visual: three quotes, three groups with invented counts out of 200.
const GROUPS = [
  { kind: 'jobs', count: 54 },
  { kind: 'pains', count: 38 },
  { kind: 'gains', count: 23 },
] as const
// The report visual: three themes by channel, invented counts out of the channel's texts.
const COLUMNS = ['email', 'chat', 'phone'] as const
const ROWS = [
  { key: 'a', cells: { email: [21, 90], chat: [9, 60], phone: [8, 50] } },
  { key: 'b', cells: { email: [6, 90], chat: [16, 60], phone: [5, 50] } },
  { key: 'c', cells: { email: [12, 90], chat: [7, 60], phone: [4, 50] } },
] as const
const { number, percent } = useFormat()
</script>

<template>
  <section aria-labelledby="landing-how">
    <h2
      id="landing-how"
      class="text-xl font-semibold"
    >
      {{ $t('landing.how.heading') }}
    </h2>
    <p class="mt-2 max-w-[60ch] text-md text-fg-muted">
      {{ $t('landing.how.lead') }}
    </p>
    <ol
      ref="steps"
      class="stack-scope mt-8 flex flex-col gap-6"
    >
      <li
        v-for="({ key: step, stack, dim }, index) in STEPS"
        :key="step"
        class="sticky top-14 rounded-md border border-line bg-canvas p-5 sm:p-6 lg:p-8"
        :class="stack"
        :data-step="step"
      >
        <div
          class="grid gap-8 lg:min-h-[24rem] lg:grid-cols-2 lg:gap-12"
          :class="dim"
        >
          <div class="max-w-[48ch]">
            <p class="font-mono text-sm text-fg-muted tabular-nums">
              {{ index + 1 }}
            </p>
            <h3 class="mt-2 text-lg font-semibold">
              {{ $t(`landing.how.steps.${step}.title`) }}
            </h3>
            <p class="mt-3 text-md text-fg-muted">
              {{ $t(`landing.how.steps.${step}.body`) }}
            </p>
          </div>

          <!-- 1. Clean: a ticket whose three values become placeholders. -->
          <div
            v-if="step === 'clean'"
            class="self-center rounded-md border border-line bg-surface p-5 text-md leading-7"
          >
            <i18n-t
              keypath="landing.how.clean.ticket"
              tag="p"
            >
              <template
                v-for="item in VALUES"
                :key="item.key"
                #[item.key]
              >
                <RedactionToken
                  v-if="cleaned"
                  :placeholder="item.token"
                  motion="wipe"
                />
                <span
                  v-else
                  class="rounded-sm bg-pending px-0.5 text-on-pending underline decoration-pending-line decoration-1 underline-offset-4"
                >{{ $t(`example.values.${item.key}`) }}</span>
              </template>
            </i18n-t>
            <p class="mt-4 text-sm text-fg-muted">
              {{ $t('landing.how.clean.found') }}. {{ $t('landing.how.example') }}
            </p>
          </div>

          <!-- 2. Find: three quotes, three groups with counts and bars. -->
          <div
            v-else-if="step === 'find'"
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
                <dd class="mt-0.5 flex items-center justify-between gap-3">
                  <span>{{ $t(`landing.how.find.groups.${group.kind}`) }}</span>
                  <span class="shrink-0 font-mono text-sm text-fg-muted tabular-nums">{{ $t('landing.how.find.texts', { n: number(group.count) }) }}</span>
                </dd>
                <ChartBar
                  class="mt-1.5"
                  :value="group.count / 200"
                />
              </div>
            </dl>
            <p class="text-sm text-fg-muted sm:col-span-2">
              {{ $t('landing.how.example') }}
            </p>
          </div>

          <!-- 3. Read: three themes by channel, counts, shares and bars. -->
          <div
            v-else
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
                    {{ $t(`landing.how.read.rows.${row.key}`) }}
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
                    />
                  </td>
                </tr>
              </tbody>
            </table>
            <p class="mt-3 text-sm text-fg-muted">
              {{ $t('landing.how.example') }}
            </p>
          </div>
        </div>
      </li>
    </ol>
  </section>
</template>
