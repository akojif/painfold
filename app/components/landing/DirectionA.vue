<script setup lang="ts">
// Direction A, "Product first" (#225): text and actions left, the product
// working on the right inside the "This browser" boundary. Below: the three
// steps as a strip of product UI with one caption each, the figures, the
// privacy line, the questions.
const emit = defineEmits<{ choose: [], example: [] }>()
const cleaned = ref(true)
const STEPS = ['clean', 'find', 'read'] as const
</script>

<template>
  <div class="flex flex-col gap-16 sm:gap-20">
    <section
      :aria-label="$t('start.headline')"
      class="grid gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-x-12"
    >
      <div class="max-w-2xl self-center">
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
      <div
        role="group"
        :aria-label="$t('landing.dir.boundary.label')"
        class="rounded-md border border-dashed border-line-strong p-3 sm:p-4"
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
      <ol class="grid gap-6 lg:grid-cols-3">
        <li
          v-for="(step, index) in STEPS"
          :key="step"
          class="flex flex-col gap-4 rounded-md border border-line p-4"
        >
          <div class="flex items-baseline gap-2">
            <span class="font-mono text-sm text-fg-muted tabular-nums">{{ index + 1 }}</span>
            <h2 class="text-lg font-semibold">
              {{ $t(`landing.dir.steps.${step}.title`) }}
            </h2>
          </div>
          <div class="min-w-0 flex-1 overflow-hidden">
            <LandingStepClean
              v-if="step === 'clean'"
              :cleaned="cleaned"
            />
            <LandingStepFind v-else-if="step === 'find'" />
            <LandingStepRead v-else />
          </div>
          <p class="text-sm text-fg-muted">
            {{ $t(`landing.dir.steps.${step}.caption`) }}
          </p>
        </li>
      </ol>
    </section>

    <LandingFigures />
    <LandingPrivacy />
    <LandingFaq />
  </div>
</template>
