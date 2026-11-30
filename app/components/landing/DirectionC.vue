<script setup lang="ts">
// Direction C, "Brief" (#225): one column, editorial. Headline, sentence,
// actions; the ticket cleaning itself inline under them inside the boundary;
// the steps as a compact row; the figures as a list; the privacy line; the
// questions. The quietest of the three, and the strongest on a phone.
const emit = defineEmits<{ choose: [], example: [] }>()
const cleaned = ref(true)
const STEPS = ['clean', 'find', 'read'] as const
</script>

<template>
  <div class="mx-auto flex max-w-3xl flex-col gap-14 sm:gap-16">
    <section :aria-label="$t('start.headline')">
      <h1 class="max-w-[40ch] text-xl font-semibold text-balance sm:text-2xl">
        {{ $t('start.headline') }}
      </h1>
      <p class="mt-4 max-w-[52ch] text-md text-fg-muted">
        {{ $t('landing.dir.hero.sentence') }}
      </p>
      <div class="mt-6 flex flex-wrap items-center gap-3">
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
      <div
        role="group"
        :aria-label="$t('landing.dir.boundary.label')"
        class="mt-10 rounded-md border border-dashed border-line-strong p-3 sm:p-4"
      >
        <div class="mb-3 flex items-center justify-between gap-3 text-sm font-medium">
          <span class="flex items-center gap-2"><span
            aria-hidden="true"
            class="size-1.5 rounded-full bg-accent"
          />{{ $t('landing.dir.boundary.label') }}</span>
          <LandingBoundaryMeter />
        </div>
        <ExamplePanel />
      </div>
    </section>

    <section :aria-label="$t('landing.how.heading')">
      <ol class="divide-y divide-line border-y border-line">
        <li
          v-for="(step, index) in STEPS"
          :key="step"
          class="grid gap-4 py-6 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:gap-8"
        >
          <div>
            <p class="font-mono text-sm text-fg-muted tabular-nums">
              {{ index + 1 }}
            </p>
            <h2 class="mt-1 text-lg font-semibold">
              {{ $t(`landing.dir.steps.${step}.title`) }}
            </h2>
            <p class="mt-2 text-sm text-fg-muted">
              {{ $t(`landing.dir.steps.${step}.caption`) }}
            </p>
          </div>
          <div class="min-w-0 overflow-hidden">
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
