<script setup lang="ts">
// The Self-host page, from the Self-host board of Francis's design of
// 2026-12-19. Where the board had placeholders the facts are filled in: there
// is no published image yet, so the first command builds it from the
// repository; the image listens on 8080; the Ollama model is an example.
definePageMeta({ public: true })
const { t } = useI18n()
const localePath = useLocalePath()
// The name model's download size comes from the served files (nuxt.config.ts), so a new runtime cannot make it wrong.
const { number } = useFormat()
const { downloadBytes } = useRuntimeConfig().public
const modelSize = computed(() => number(Math.round(downloadBytes / 1_000_000)))
useHead({ title: () => `${t('selfhost.title')}, ${t('app.name')}` })
const prompt = '$'

type Tone = 'fg' | 'muted' | 'link'
type Line = { key: string, tone: Tone, indent: boolean }
const line = (key: string, tone: Tone, indent = true): Line => ({ key, tone, indent })
/** The three quick-start steps: the command the Copy button copies and the terminal's lines, with their tone and indent as designed. */
const STEPS = [
  { key: 'run', cmd: 'docker build -t painfold . && docker run -d --name painfold -p 8080:8080 painfold', lines: [line('l1', 'fg', false), line('l2', 'fg', false), line('l3', 'muted'), line('l4', 'muted'), line('l5', 'muted')] },
  { key: 'open', cmd: 'open http://localhost:8080', lines: [line('l1', 'fg', false), line('l2', 'muted'), line('l3', 'muted'), line('l4', 'link')] },
  { key: 'ai', cmd: 'ollama pull llama3.2:3b', lines: [line('l1', 'fg', false), line('l2', 'muted'), line('l3', 'fg', false), line('l4', 'link')] },
] as const
const PILL_OFFSETS = ['translate-x-0', 'translate-x-[100%]', 'translate-x-[200%]'] as const
const TONE: Record<Tone, string> = { fg: 'text-fg', muted: 'text-fg-muted', link: 'text-link' }
const step = ref(0)
const current = computed(() => STEPS[step.value]!)
const nextLabel = computed(() => (step.value === STEPS.length - 1 ? t('selfhost.quick.back') : t('selfhost.quick.next', { step: t(`selfhost.quick.steps.${STEPS[step.value + 1]!.key}.label`) })))

const copied = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
async function copy() {
  try {
    await navigator.clipboard.writeText(current.value.cmd)
  }
  catch {
    // Without clipboard access (an insecure context, a denied permission) the command is still on the screen to select.
  }
  copied.value = true
  clearTimeout(timer)
  timer = setTimeout(() => {
    copied.value = false
  }, 1800)
}
watch(step, () => {
  copied.value = false
})

const FAQ = ['license', 'backend', 'sso', 'people', 'gdpr'] as const
const CARDS = ['local', 'hosted', 'none'] as const
</script>

<template>
  <div class="relative overflow-hidden">
    <div
      aria-hidden="true"
      class="glow pointer-events-none absolute top-[-260px] left-1/2 -ml-[480px] h-[640px] w-[960px] rounded-full"
    />

    <section
      id="top"
      class="relative mx-auto flex max-w-[1180px] flex-wrap items-center gap-14 px-6 pt-[clamp(48px,7vw,88px)] pb-[72px]"
    >
      <div class="min-w-0 flex-[1_1_460px]">
        <p class="mb-5 font-mono text-[13px] tracking-[0.06em] text-link">
          {{ $t('selfhost.eyebrow') }}
        </p>
        <h1 class="text-[clamp(44px,5.8vw,78px)] leading-[0.98] font-semibold tracking-[-0.045em]">
          {{ $t('selfhost.h1a') }}<br><span class="text-fg-muted">{{ $t('selfhost.h1b') }}</span>
        </h1>
        <p class="mt-[26px] max-w-[540px] text-[19px] leading-[1.55] text-fg-muted">
          {{ $t('selfhost.lead') }}
        </p>
        <div class="mt-8 flex flex-wrap gap-3">
          <a
            href="#quickstart"
            class="lift focus-ring inline-flex min-h-[50px] items-center gap-2 rounded-[14px] bg-brand px-[22px] text-md font-semibold text-on-brand"
          >{{ $t('selfhost.start') }}</a>
          <a
            href="https://github.com/akojif/painfold"
            target="_blank"
            rel="noopener"
            class="glass lift focus-ring inline-flex min-h-[50px] items-center gap-2 rounded-[14px] px-[22px] text-md font-semibold text-fg"
          >{{ $t('selfhost.github') }}<span class="sr-only">{{ ` ${$t('nav.newTab')}` }}</span></a>
        </div>
        <div class="mt-7 flex flex-wrap gap-2 font-mono">
          <span class="glass-line inline-flex items-center rounded-[8px] border px-2.5 py-1.5 text-xs font-medium">{{ $t('selfhost.tags.mit') }}</span>
          <span class="glass-line inline-flex items-center rounded-[8px] border px-2.5 py-1.5 text-xs font-medium">{{ $t('selfhost.tags.noBackend') }}</span>
          <span class="glass-line inline-flex items-center rounded-[8px] border px-2.5 py-1.5 text-xs font-medium">{{ $t('selfhost.tags.offline') }}</span>
        </div>
      </div>

      <figure
        class="min-w-0 flex-[1_1_440px]"
        :aria-label="$t('selfhost.figure.label')"
      >
        <div class="glass rounded-[24px] border-[1.5px] border-dashed p-[22px]">
          <p class="mb-4 flex justify-between font-mono text-xs text-fg-muted">
            <span>{{ $t('selfhost.figure.network') }}</span>
            <span class="inline-flex items-center gap-1.5"><span
              aria-hidden="true"
              class="size-[7px] rounded-full bg-brand"
            />{{ $t('selfhost.figure.outbound') }}</span>
          </p>
          <div class="flex flex-col">
            <div class="glass-line rounded-[14px] border bg-surface px-[18px] py-4">
              <b class="font-semibold">{{ $t('selfhost.figure.browser') }}</b>
              <span class="mt-0.5 block text-[14px] text-fg-muted">{{ $t('selfhost.figure.browserText') }}</span>
            </div>
            <div
              aria-hidden="true"
              class="flex items-center gap-2.5 px-[22px] py-1.5 font-mono text-[11px] text-fg-muted"
            >
              <span class="glass-line h-[26px] w-px border-l" />{{ $t('selfhost.figure.loads') }}
            </div>
            <div class="rounded-[14px] border border-brand bg-surface px-[18px] py-4 shadow-[0_12px_30px_-18px_var(--color-brand)]">
              <b class="font-semibold">{{ $t('selfhost.figure.container') }}</b>
              <span class="mt-0.5 block text-[14px] text-fg-muted">{{ $t('selfhost.figure.containerText') }}</span>
            </div>
            <div
              aria-hidden="true"
              class="flex items-center gap-2.5 px-[22px] py-1.5 font-mono text-[11px] text-fg-muted"
            >
              <span class="glass-line h-[26px] w-px border-l border-dashed" />{{ $t('selfhost.figure.optional') }}
            </div>
            <div class="glass-line rounded-[14px] border border-dashed px-[18px] py-4">
              <b class="font-semibold">{{ $t('selfhost.figure.ollama') }}</b>
              <span class="mt-0.5 block text-[14px] text-fg-muted">{{ $t('selfhost.figure.ollamaText') }}</span>
            </div>
          </div>
        </div>
        <figcaption class="mt-3.5 flex items-center gap-2.5 font-mono text-xs text-fg-muted">
          <span
            aria-hidden="true"
            class="relative inline-block h-px w-7 bg-fg-muted"
          ><span class="absolute top-[-5px] left-2.5 h-[11px] w-0.5 rotate-[35deg] bg-pending-line" /></span>{{ $t('selfhost.figure.caption') }}
        </figcaption>
      </figure>
    </section>

    <section
      id="quickstart"
      class="glass-line relative scroll-mt-6 border-t"
    >
      <div class="mx-auto max-w-[1180px] px-6 py-24">
        <div class="mb-9 flex flex-wrap items-end gap-x-14 gap-y-5">
          <h2 class="min-w-0 flex-[2_1_520px] text-[clamp(34px,4.2vw,52px)] leading-none font-semibold tracking-[-0.045em]">
            {{ $t('selfhost.quick.h2') }}
          </h2>
          <p class="min-w-0 flex-[1_1_320px] text-md leading-[1.6] text-fg-muted">
            {{ $t('selfhost.quick.lead') }}
          </p>
        </div>
        <div
          role="tablist"
          :aria-label="$t('selfhost.quick.label')"
          class="glass relative mb-[18px] grid grid-cols-3 rounded-[16px] p-1.5"
        >
          <div
            aria-hidden="true"
            class="pill absolute inset-y-1.5 left-1.5 w-[calc((100%-12px)/3)] rounded-[12px] bg-brand"
            :class="PILL_OFFSETS[step]"
          />
          <button
            v-for="(entry, index) in STEPS"
            :key="entry.key"
            role="tab"
            type="button"
            :aria-selected="index === step"
            class="press-site focus-ring relative flex min-h-12 items-center justify-center gap-2.5 rounded-[12px] border border-transparent px-[18px] text-[15px] transition-colors duration-300"
            :class="index === step ? 'font-semibold text-on-brand' : 'font-medium text-fg-muted'"
            @click="step = index"
          >
            <span class="font-mono text-xs opacity-80">{{ String(index + 1).padStart(2, '0') }}</span>{{ $t(`selfhost.quick.steps.${entry.key}.label`) }}
          </button>
        </div>
        <div
          :key="current.key"
          class="glass enter flex flex-wrap overflow-hidden"
        >
          <div class="min-w-0 flex-[1_1_380px] p-[clamp(24px,3vw,40px)]">
            <h3 class="mb-2.5 text-[26px] font-semibold tracking-[-0.03em]">
              {{ $t(`selfhost.quick.steps.${current.key}.h`) }}
            </h3>
            <p class="text-md leading-[1.6] text-fg-muted">
              {{ $t(`selfhost.quick.steps.${current.key}.p`) }}
            </p>
            <p class="mt-[18px] font-mono text-xs text-fg-muted">
              {{ $t(`selfhost.quick.steps.${current.key}.note`) }}
            </p>
          </div>
          <div class="glass-line flex min-w-0 flex-[1.3_1_460px] flex-col border-l bg-surface">
            <div class="flex items-center gap-3 border-b border-line px-4 py-3">
              <span
                aria-hidden="true"
                class="flex gap-1.5"
              ><i class="glass-line size-2.5 rounded-full border bg-tint" /><i class="glass-line size-2.5 rounded-full border bg-tint" /><i class="glass-line size-2.5 rounded-full border bg-tint" /></span>
              <span class="flex-1 text-center font-mono text-xs text-fg-muted">{{ $t('selfhost.quick.terminal') }}</span>
              <button
                type="button"
                class="glass-line press-site focus-ring min-h-8 rounded-[8px] border px-3 font-mono text-xs font-medium text-fg"
                @click="copy"
              >
                <span
                  v-if="copied"
                  class="enter inline-block"
                >{{ $t('selfhost.quick.copied') }}</span>
                <span v-else>{{ $t('selfhost.quick.copy') }}</span>
              </button>
            </div>
            <div class="stagger flex-1 p-[26px] font-mono text-[14px] leading-[2]">
              <div
                v-for="entry in current.lines"
                :key="entry.key"
                class="wrap-anywhere"
                :class="[TONE[entry.tone], entry.indent ? 'pl-4' : '']"
              >
                {{ $t(`selfhost.quick.steps.${current.key}.${entry.key}`, { size: modelSize }) }}
              </div>
            </div>
          </div>
        </div>
        <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p class="font-mono text-xs text-fg-muted">
            {{ $t('selfhost.quick.note') }}
          </p>
          <button
            type="button"
            class="press-site focus-ring min-h-[46px] rounded-[12px] bg-brand px-5 text-[15px] font-semibold text-on-brand"
            @click="step = (step + 1) % STEPS.length"
          >
            {{ nextLabel }}
          </button>
        </div>
      </div>
    </section>

    <section
      id="ai"
      class="relative mx-auto max-w-[1180px] px-6 pt-2 pb-24"
    >
      <h2 class="mb-3 text-[clamp(32px,3.8vw,46px)] leading-[1.02] font-semibold tracking-[-0.045em]">
        {{ $t('selfhost.ai.h2') }}
      </h2>
      <p class="mb-8 max-w-[640px] text-[17px] leading-[1.6] text-fg-muted">
        {{ $t('selfhost.ai.lead') }}
      </p>
      <div class="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-4">
        <div
          v-for="card in CARDS"
          :key="card"
          class="glass p-7"
          :class="card === 'local' ? 'border-brand' : ''"
        >
          <p class="flex items-center gap-2 font-mono text-xs text-fg-muted">
            <span
              v-if="card === 'local'"
              aria-hidden="true"
              class="size-2.5 rounded-[3px] bg-brand"
            />{{ $t(`selfhost.ai.${card}.eyebrow`) }}
          </p>
          <h3 class="mt-3.5 mb-2 text-[22px] font-semibold">
            {{ $t(`selfhost.ai.${card}.h`) }}
          </h3>
          <p class="text-md leading-[1.55] text-fg-muted">
            {{ $t(`selfhost.ai.${card}.p`) }}
          </p>
          <p class="mt-[18px] font-mono text-[13px]">
            {{ $t('selfhost.ai.outbound') }} <b class="font-medium">{{ $t(`selfhost.ai.${card}.out`) }}</b>
          </p>
        </div>
      </div>
    </section>

    <section
      id="offline"
      class="relative mx-auto max-w-[1180px] px-6 pb-24"
    >
      <div class="glass flex flex-wrap overflow-hidden">
        <div class="min-w-0 flex-[1_1_380px] p-[clamp(24px,3vw,40px)]">
          <p class="font-mono text-xs tracking-[0.06em] text-link">
            {{ $t('selfhost.offline.eyebrow') }}
          </p>
          <h2 class="mt-3 mb-2.5 text-[32px] leading-[1.05] font-semibold tracking-[-0.04em]">
            {{ $t('selfhost.offline.h2') }}
          </h2>
          <p class="text-md leading-[1.6] text-fg-muted">
            {{ $t('selfhost.offline.p') }}
          </p>
        </div>
        <div class="glass-line min-w-0 flex-[1.3_1_460px] border-l bg-surface px-[26px] py-7 font-mono text-[14px] leading-[2]">
          <div class="text-fg-muted">
            {{ $t('selfhost.offline.c1') }}
          </div>
          <div class="wrap-anywhere">
            <span class="text-link">{{ prompt }}</span> {{ $t('selfhost.offline.l1') }}
          </div>
          <div class="mt-3 text-fg-muted">
            {{ $t('selfhost.offline.c2') }}
          </div>
          <div class="wrap-anywhere">
            <span class="text-link">{{ prompt }}</span> {{ $t('selfhost.offline.l2') }}
          </div>
          <div class="wrap-anywhere">
            <span class="text-link">{{ prompt }}</span> {{ $t('selfhost.offline.l3') }}
          </div>
        </div>
      </div>
    </section>

    <section
      id="faq"
      class="relative mx-auto max-w-[860px] px-6 pb-[104px]"
    >
      <h2 class="mb-6 text-[clamp(30px,3.6vw,42px)] font-semibold tracking-[-0.045em]">
        {{ $t('selfhost.faq.h2') }}
      </h2>
      <details
        v-for="(question, index) in FAQ"
        :key="question"
        class="glass-line group border-t last:border-b"
        :open="index === 0"
      >
        <summary class="focus-ring flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 rounded-sm text-[19px] font-semibold after:font-mono after:text-fg-muted after:transition-transform after:duration-300 after:content-['+'] group-open:after:rotate-45 [&::-webkit-details-marker]:hidden">
          {{ $t(`selfhost.faq.${question}.q`) }}
        </summary>
        <p class="enter mb-5 max-w-[680px] text-md leading-[1.6] text-fg-muted">
          {{ $t(`selfhost.faq.${question}.a`) }}
        </p>
      </details>
    </section>

    <section class="relative mx-auto max-w-[1180px] px-6 pb-28">
      <div class="glass p-[clamp(32px,5vw,64px)] text-center">
        <h2 class="mx-auto max-w-[720px] text-[clamp(32px,4vw,52px)] leading-[1.02] font-semibold tracking-[-0.045em]">
          {{ $t('selfhost.closing.h2') }}
        </h2>
        <div class="mt-7 flex flex-wrap justify-center gap-3">
          <NuxtLink
            :to="localePath('/demo')"
            class="lift focus-ring inline-flex min-h-[50px] items-center gap-2 rounded-[14px] bg-brand px-[22px] text-md font-semibold text-on-brand"
          >
            {{ $t('selfhost.closing.demo') }}
          </NuxtLink>
          <a
            href="#quickstart"
            class="glass-line lift focus-ring inline-flex min-h-[50px] items-center gap-2 rounded-[14px] border px-[22px] text-md font-semibold text-fg"
          >{{ $t('selfhost.closing.back') }}</a>
        </div>
      </div>
    </section>
  </div>
</template>
