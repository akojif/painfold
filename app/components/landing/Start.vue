<script setup lang="ts">
import facts from '~~/data/facts.json'
import { AI_ENDPOINTS } from '~~/deploy/headers'

// The start page in the product's own language (#235): the headline with the
// hurting word in amber and the safe words in teal, the product working in an
// app window (the live sandbox), the facts band generated from the code, the
// three steps as cards, the proof tiles, four questions, the actions again.
const emit = defineEmits<{ choose: [], example: [] }>()
const { number } = useFormat()
const { foreign } = useNetworkLog()
const cleaned = ref(true)
const REPO = 'https://github.com/akojif/painfold/blob/main'
const SITE = 'painfold.com'
const TEST_FILE = 'download.spec.ts'
const STEPS = ['clean', 'find', 'read'] as const
const FACTS = [
  { key: 'servers', value: facts.serversReceivingTheFile, plural: true },
  { key: 'kinds', value: facts.kinds, plural: false },
  { key: 'languages', value: facts.languages, plural: false },
  { key: 'tests', value: facts.e2eTests + facts.unitTests, plural: false },
] as const
const hosts = AI_ENDPOINTS.map(endpoint => endpoint.replace(/^https?:\/\//, ''))
const requests = computed(() => foreign.value.length)
</script>

<template>
  <div class="flex flex-col gap-20 sm:gap-24">
    <!-- Hero: the headline, one sentence, the two actions, then the product working. -->
    <section :aria-label="$t('start.headline')">
      <div class="max-w-3xl">
        <h1 class="text-display font-semibold text-balance">
          <i18n-t keypath="landing.app.headline">
            <template #hurts>
              <span class="text-pending-line">{{ $t('landing.app.hurts') }}</span>
            </template>
            <template #who>
              <span class="text-accent">{{ $t('landing.app.who') }}</span>
            </template>
          </i18n-t>
        </h1>
        <p class="mt-5 max-w-[52ch] text-md text-fg-muted">
          {{ $t('landing.app.sentence') }}
        </p>
        <div class="mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            class="press focus-ring h-11 rounded-full bg-accent px-5 font-medium text-on-accent hover:opacity-90"
            @click="emit('choose')"
          >
            {{ $t('start.choose') }}
          </button>
          <button
            type="button"
            class="press focus-ring h-11 rounded-full border border-line-strong px-5 font-medium hover:border-fg"
            @click="emit('example')"
          >
            {{ $t('start.example.button') }}
          </button>
        </div>
        <PrivacyNotice class="mt-6 max-w-[52ch]" />
      </div>

      <!-- The app window: the dashed boundary is the browser; inside, the sidebar and the sandbox, real code on invented data. -->
      <div
        role="group"
        :aria-label="$t('landing.app.window.label')"
        class="mt-12 rounded-lg border border-dashed border-line-strong p-2 sm:p-3"
      >
        <div class="overflow-hidden rounded-md border border-line bg-surface">
          <div class="flex items-center gap-3 border-b border-line px-4 py-2.5 text-xs text-fg-muted">
            <span
              aria-hidden="true"
              class="flex gap-1.5"
            ><span class="size-2.5 rounded-full bg-line-strong/60" /><span class="size-2.5 rounded-full bg-line-strong/60" /><span class="size-2.5 rounded-full bg-line-strong/60" /></span>
            <span class="rounded-full bg-tint px-2.5 py-0.5 font-mono">{{ $t('landing.app.window.title') }}</span>
            <LandingBoundaryMeter class="ml-auto" />
          </div>
          <div class="grid lg:grid-cols-[14rem_minmax(0,1fr)]">
            <div
              aria-hidden="true"
              class="hidden border-r border-line p-3 lg:block"
            >
              <p class="px-2 text-[11px] font-medium tracking-wide text-fg-muted">
                {{ $t('landing.app.window.steps') }}
              </p>
              <ol class="mt-1 space-y-0.5 text-sm">
                <li class="flex h-9 items-center gap-2.5 rounded-md px-2 text-fg-muted">
                  <span class="size-1.5 rounded-full bg-accent" />{{ $t('nav.steps.import') }}
                </li>
                <li class="flex h-9 items-center gap-2.5 rounded-md bg-raised px-2 font-medium shadow-raised">
                  <span class="size-1.5 rounded-full bg-pending-line" />{{ $t('nav.steps.review') }}
                </li>
                <li class="flex h-9 items-center gap-2.5 rounded-md px-2 text-fg-muted/60">
                  <span class="size-1.5 rounded-full border border-line-strong" />{{ $t('nav.steps.analyze') }}
                </li>
                <li class="flex h-9 items-center gap-2.5 rounded-md px-2 text-fg-muted/60">
                  <span class="size-1.5 rounded-full border border-line-strong" />{{ $t('nav.steps.report') }}
                </li>
              </ol>
            </div>
            <div class="p-4 sm:p-5">
              <LandingSandbox />
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- The facts band: every figure from data/facts.json, written by the code. -->
    <section
      :aria-label="$t('landing.app.facts.heading')"
      class="-mx-4 bg-band px-4 py-10 text-on-band sm:-mx-6 sm:px-6"
    >
      <dl class="mx-auto grid max-w-6xl gap-8 sm:grid-cols-2 lg:grid-cols-5">
        <div
          v-for="fact in FACTS"
          :key="fact.key"
        >
          <dd class="font-display text-4xl leading-none font-semibold tabular-nums">
            {{ number(fact.value) }}
          </dd>
          <dt class="mt-2 max-w-[20ch] text-sm text-band-muted">
            {{ fact.plural ? $t(`landing.app.facts.${fact.key}`, fact.value) : $t(`landing.app.facts.${fact.key}`) }}
          </dt>
        </div>
        <div>
          <dd class="font-display text-4xl leading-none font-semibold">
            {{ facts.license }}
          </dd>
          <dt class="mt-2 max-w-[20ch] text-sm text-band-muted">
            {{ $t('landing.app.facts.license') }}
          </dt>
        </div>
      </dl>
    </section>

    <!-- Clean, Find, Read: the product's own pieces on invented data, one caption each. -->
    <section :aria-label="$t('landing.app.steps.heading')">
      <h2 class="text-heading font-semibold">
        {{ $t('landing.app.steps.heading') }}
      </h2>
      <p class="mt-2 text-sm text-fg-muted">
        {{ $t('landing.app.steps.note') }}
      </p>
      <ol class="mt-8 grid gap-4 lg:grid-cols-3">
        <li
          v-for="(step, index) in STEPS"
          :key="step"
          class="flex flex-col rounded-lg border border-line bg-surface p-5"
        >
          <div class="flex items-center gap-3">
            <span class="rounded-full bg-tint px-2 py-0.5 font-mono text-xs text-fg-muted tabular-nums">{{ index + 1 }}</span>
            <h3 class="text-lg font-semibold">
              {{ $t(`landing.app.steps.${step}.title`) }}
            </h3>
          </div>
          <div class="mt-4 min-w-0 flex-1 overflow-hidden">
            <LandingStepClean
              v-if="step === 'clean'"
              :cleaned="cleaned"
            />
            <LandingStepFind v-else-if="step === 'find'" />
            <LandingStepRead v-else />
          </div>
          <p class="mt-4 text-sm text-fg-muted">
            {{ $t(`landing.app.steps.${step}.caption`) }}
          </p>
        </li>
      </ol>
    </section>

    <!-- The proof: real host list, real test names, the real request log, the licence; each tile links to its file. -->
    <section
      :aria-label="$t('landing.app.proof.heading')"
      class="-mx-4 bg-teal-band px-4 py-12 text-on-teal-band sm:-mx-6 sm:px-6"
    >
      <div class="mx-auto max-w-6xl">
        <h2 class="text-heading font-semibold">
          {{ $t('landing.app.proof.heading') }}
        </h2>
        <ul class="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <li class="rounded-lg bg-on-teal-band/10 p-5">
            <p class="text-sm text-teal-band-muted">
              {{ $t('landing.app.proof.hosts') }}
            </p>
            <p class="mt-2 font-mono text-sm leading-6">
              {{ SITE }}<br><span class="text-teal-band-muted">{{ hosts.join(', ') }}</span>
            </p>
            <a
              :href="`${REPO}/deploy/headers.ts`"
              target="_blank"
              rel="noopener"
              class="focus-ring mt-3 inline-block rounded-sm text-sm underline decoration-1 underline-offset-4 hover:decoration-2"
            >{{ $t('landing.app.proof.checked') }}<span class="sr-only"> {{ $t('nav.newTab') }}</span></a>
          </li>
          <li class="rounded-lg bg-on-teal-band/10 p-5">
            <p class="text-sm text-teal-band-muted">
              {{ $t('landing.app.proof.test') }}
            </p>
            <p class="mt-2 font-mono text-sm leading-6">
              {{ TEST_FILE }}
            </p>
            <a
              :href="`${REPO}/tests/e2e/download.spec.ts`"
              target="_blank"
              rel="noopener"
              class="focus-ring mt-3 inline-block rounded-sm text-sm underline decoration-1 underline-offset-4 hover:decoration-2"
            >{{ $t('landing.app.proof.checked') }}<span class="sr-only"> {{ $t('nav.newTab') }}</span></a>
          </li>
          <li class="rounded-lg bg-on-teal-band/10 p-5">
            <p class="text-sm text-teal-band-muted">
              {{ $t('landing.app.proof.network') }}
            </p>
            <ClientOnly>
              <p class="mt-2 font-display text-3xl leading-none font-semibold tabular-nums">
                {{ number(requests) }}
              </p>
              <template #fallback>
                <p class="mt-2 font-display text-3xl leading-none font-semibold tabular-nums">
                  {{ number(0) }}
                </p>
              </template>
            </ClientOnly>
          </li>
          <li class="rounded-lg bg-on-teal-band/10 p-5">
            <p class="text-sm text-teal-band-muted">
              {{ $t('landing.app.proof.open') }}
            </p>
            <p class="mt-2 font-display text-3xl leading-none font-semibold">
              {{ facts.license }}
            </p>
            <a
              :href="`${REPO}/docs/privacy.md`"
              target="_blank"
              rel="noopener"
              class="focus-ring mt-3 inline-block rounded-sm text-sm underline decoration-1 underline-offset-4 hover:decoration-2"
            >{{ $t('landing.app.proof.checked') }}<span class="sr-only"> {{ $t('nav.newTab') }}</span></a>
          </li>
        </ul>
      </div>
    </section>

    <LandingFaq />

    <section
      :aria-label="$t('start.headline')"
      class="pb-4"
    >
      <div class="flex flex-wrap items-center gap-3">
        <button
          type="button"
          class="press focus-ring h-11 rounded-full bg-accent px-5 font-medium text-on-accent hover:opacity-90"
          @click="emit('choose')"
        >
          {{ $t('landing.closing.choose') }}
        </button>
        <button
          type="button"
          class="press focus-ring h-11 rounded-full border border-line-strong px-5 font-medium hover:border-fg"
          @click="emit('example')"
        >
          {{ $t('landing.closing.example') }}
        </button>
      </div>
    </section>
  </div>
</template>
