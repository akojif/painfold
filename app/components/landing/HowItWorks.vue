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

          <LandingStepClean
            v-if="step === 'clean'"
            :cleaned="cleaned"
          />
          <LandingStepFind v-else-if="step === 'find'" />
          <LandingStepRead v-else />
        </div>
      </li>
    </ol>
  </section>
</template>
