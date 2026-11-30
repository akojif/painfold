<script setup lang="ts">
// Direction B, "The boundary is the stage" (#225): the first screen is the
// dashed "This browser" boundary, with the headline at its top, the ticket
// cleaning itself inside, the meter on its edge and the actions at its foot.
// Below: the steps stacking while scrolling with captions only, the figures
// in one row, the privacy line, the questions.
const emit = defineEmits<{ choose: [], example: [] }>()
const cleaned = ref(true)
const STEPS = [
  { key: 'clean', stack: 'stack-step-1', dim: 'stack-dim-1' },
  { key: 'find', stack: 'stack-step-2', dim: 'stack-dim-2' },
  { key: 'read', stack: 'stack-step-3', dim: '' },
] as const
</script>

<template>
  <div class="flex flex-col gap-16 sm:gap-20">
    <section
      role="group"
      :aria-label="$t('landing.dir.boundary.label')"
      class="relative rounded-md border border-dashed border-line-strong bg-[radial-gradient(60%_60%_at_80%_0%,var(--color-hero-light),transparent_70%)] bg-no-repeat p-5 sm:p-8 lg:p-10"
    >
      <div class="absolute -top-3 left-5 flex items-center gap-2 bg-canvas px-2 text-sm font-medium sm:left-8 lg:left-12">
        <span
          aria-hidden="true"
          class="size-1.5 rounded-full bg-accent"
        />{{ $t('landing.dir.boundary.label') }}
      </div>
      <div class="absolute -top-4 right-5 sm:right-8 lg:right-12">
        <LandingBoundaryMeter />
      </div>
      <div class="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-center lg:gap-12">
        <div>
          <h1 class="max-w-[40ch] text-xl font-semibold text-balance sm:text-2xl">
            {{ $t('start.headline') }}
          </h1>
          <p class="mt-4 max-w-[48ch] text-md text-fg-muted">
            {{ $t('landing.dir.hero.sentence') }}
          </p>
          <div class="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              class="press focus-ring h-10 rounded-md bg-fg px-4 font-medium text-canvas hover:opacity-90"
              @click="emit('choose')"
            >
              {{ $t('start.choose') }}
            </button>
            <button
              type="button"
              class="press focus-ring h-10 rounded-md border border-line-strong px-4 font-medium hover:border-fg"
              @click="emit('example')"
            >
              {{ $t('start.example.button') }}
            </button>
          </div>
        </div>
        <ExamplePanel />
      </div>
    </section>

    <section :aria-label="$t('landing.how.heading')">
      <ol class="stack-scope flex flex-col gap-6">
        <li
          v-for="({ key: step, stack, dim }, index) in STEPS"
          :key="step"
          class="sticky top-14 rounded-md border border-line bg-canvas p-5 sm:p-6 lg:p-8"
          :class="stack"
          :data-step="step"
        >
          <div
            class="grid gap-6 lg:min-h-[20rem] lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] lg:gap-12"
            :class="dim"
          >
            <div>
              <p class="font-mono text-sm text-fg-muted tabular-nums">
                {{ index + 1 }}
              </p>
              <h2 class="mt-1 text-lg font-semibold">
                {{ $t(`landing.dir.steps.${step}.title`) }}
              </h2>
              <p class="mt-2 text-base text-fg-muted">
                {{ $t(`landing.dir.steps.${step}.caption`) }}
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

    <LandingFigures />
    <LandingPrivacy />
    <LandingFaq />
  </div>
</template>
