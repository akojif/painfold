<script setup lang="ts">
// The website's home page, built from the Home board of Francis's design of
// 2026-12-19 ("Painfold website — final design"), section by section. The app
// itself lives at /app. Every number here comes from the stored evaluation
// results or the demo's stored run; the tour's ticket is invented and says so.
import { reportOf } from '~~/core/ai/results'
import type { Theme } from '~~/core/ai/themes'

definePageMeta({ public: true })
const { t, locale } = useI18n()
const localePath = useLocalePath()
const { number, percent } = useFormat()
useHead({ title: () => t('home.title') })
const facts = useSiteFacts()

// The tour: five steps over one invented ticket. Entrances are the design's and off under reduced motion (main.css).
const STEPS = ['find', 'review', 'download', 'analyze', 'report'] as const
/** One class per step: the policy blocks inline styles, so the pill slides by class. */
const PILL_OFFSETS = ['translate-x-0', 'translate-x-[100%]', 'translate-x-[200%]', 'translate-x-[300%]', 'translate-x-[400%]'] as const
type Step = typeof STEPS[number]
const step = ref(0)
const current = computed<Step>(() => STEPS[step.value]!)
const sent = computed(() => step.value >= 3)
const note = computed(() => (current.value === 'download' ? 'download' : current.value === 'analyze' ? 'analyze' : current.value === 'report' ? 'report' : 'none'))
const nextLabel = computed(() => (step.value === 4 ? t('home.tour.startOver') : t('home.tour.next', { step: t(`home.tour.steps.${STEPS[step.value + 1]}`) })))
const raw = [
  { text: 'Hallo, hier ist ' }, { pii: 'Katrin Hofer', token: '[NAME_1]' }, { text: ' (' }, { pii: 'katrin.hofer@example.at', token: '[EMAIL_1]' }, { text: ', ' }, { pii: '+43 664 000 4471', token: '[PHONE_1]' },
  { text: '). Seit dem Update lädt der Export nicht mehr, und mein Vertrag ' }, { pii: 'KD-20418', token: '[CUSTOMER_NUMBER_1]' }, { text: ' läuft im März aus. Ich brauche die Daten für die Abrechnung.' },
]
const rows = ['import', 'find', 'review', 'download', 'analyze', 'report'] as const
/** The provider host the walkthrough shows for the analysis request; the real panel shows the host the person chose. */
const host = 'api.anthropic.com/v1/messages'
const arrow = '→'
const rowOn = (row: typeof rows[number]) => row === current.value

// The profile: the demo's stored run on the sample (200 invented tickets), replayed in the browser with no request, the strongest job, pain and gain.
const tagging = useTagging()
const profile = ref<{ kind: 'jobs' | 'pains' | 'gains', theme: Theme }[]>()
const analyzed = ref(0)
const quote = computed(() => profile.value?.find(entry => entry.kind === 'pains')?.theme.quotes[0]?.quote)
onMounted(async () => {
  if (!tagging.demo.value || tagging.demo.value.language !== (locale.value === 'de' ? 'de' : 'en')) await tagging.loadDemo(locale.value === 'de' ? 'de' : 'en', 'sample')
  const themes = tagging.themes.value
  if (!themes) return
  const report = reportOf(themes)
  profile.value = (['jobs', 'pains', 'gains'] as const).flatMap((kind) => {
    const theme = report.sections.find(section => section.kind === kind)?.main[0]
    return theme ? [{ kind, theme }] : []
  })
  analyzed.value = tagging.result.value?.tagged.size ?? 0
})
const largest = computed(() => Math.max(...(profile.value?.map(entry => entry.theme.share) ?? [1])))
const level = (mean: number) => (mean < 1.5 ? 'mild' : mean < 2.5 ? 'moderate' : 'strong')
const MARK = { jobs: 'bg-jobs', pains: 'bg-pains', gains: 'bg-gains' } as const
const LABEL = { jobs: 'home.profile.job', pains: 'home.profile.pain', gains: 'home.profile.gain' } as const
</script>

<template>
  <div class="relative overflow-hidden">
    <div
      aria-hidden="true"
      class="glow pointer-events-none absolute top-[-260px] left-1/2 -ml-[480px] h-[640px] w-[960px] rounded-full"
    />

    <section
      id="top"
      class="relative mx-auto max-w-[1240px] px-6 pt-[clamp(48px,7vw,96px)] pb-14 text-center"
    >
      <p class="mb-[22px] font-mono text-[13px] tracking-[0.06em] text-link">
        {{ $t('home.eyebrow') }}
      </p>
      <h1 class="mx-auto max-w-[980px] text-[clamp(46px,6.8vw,92px)] leading-[0.98] font-semibold tracking-[-0.045em]">
        {{ $t('home.h1a') }}<br><span class="text-fg-muted">{{ $t('home.h1b') }}</span>
      </h1>
      <i18n-t
        keypath="home.lead"
        tag="p"
        class="mx-auto mt-[26px] max-w-[680px] text-lg leading-[1.55] text-fg-muted"
      >
        <template #jobs>
          <span class="text-fg">{{ $t('home.jobs') }}</span>
        </template>
        <template #pains>
          <span class="text-fg">{{ $t('home.pains') }}</span>
        </template>
        <template #gains>
          <span class="text-fg">{{ $t('home.gains') }}</span>
        </template>
      </i18n-t>
      <div class="mt-[34px] flex flex-wrap justify-center gap-3">
        <NuxtLink
          :to="localePath('/demo')"
          class="lift focus-ring inline-flex min-h-[50px] items-center gap-2 rounded-[14px] bg-brand px-[22px] text-md font-semibold text-on-brand"
        >
          {{ $t('home.demo') }}
        </NuxtLink>
        <NuxtLink
          :to="localePath('/app')"
          class="glass lift focus-ring inline-flex min-h-[50px] items-center gap-2 rounded-[14px] px-[22px] text-md font-semibold text-fg"
        >
          {{ $t('home.clean') }}
        </NuxtLink>
      </div>
      <p class="mt-[22px] text-[14px] text-fg-muted">
        {{ $t('home.noAccount') }}
        <a
          href="#selfhost"
          class="focus-ring rounded-sm text-fg"
        >{{ $t('home.selfHostLink') }}</a>
      </p>
    </section>

    <section
      id="tour"
      class="relative mx-auto max-w-[1180px] scroll-mt-6 px-6 pb-28"
      :aria-label="$t('site.nav.tour')"
    >
      <div
        role="tablist"
        :aria-label="$t('home.tour.label')"
        class="glass relative mb-[18px] grid grid-cols-5 overflow-x-auto rounded-[16px] p-1.5"
      >
        <div
          aria-hidden="true"
          class="pill absolute inset-y-1.5 left-1.5 w-[calc((100%-12px)/5)] rounded-[12px] bg-brand"
          :class="PILL_OFFSETS[step]"
        />
        <button
          v-for="(name, index) in STEPS"
          :key="name"
          role="tab"
          type="button"
          :aria-selected="index === step"
          class="press-site focus-ring relative flex min-h-12 items-center justify-center gap-2.5 rounded-[12px] border border-transparent px-[18px] text-[15px] transition-colors duration-300"
          :class="index === step ? 'font-semibold text-on-brand' : 'font-medium text-fg-muted'"
          @click="step = index"
        >
          <span class="font-mono text-xs opacity-80">{{ String(index + 1).padStart(2, '0') }}</span>{{ $t(`home.tour.steps.${name}`) }}
        </button>
      </div>
      <div class="glass overflow-hidden">
        <div class="flex flex-wrap">
          <div class="glass-line min-w-0 flex-[3_1_560px] border-r p-8">
            <p class="mb-3.5 font-mono text-xs text-fg-muted">
              {{ $t('home.tour.panelHead') }}
            </p>
            <p
              :key="step === 0 ? 'raw' : 'clean'"
              class="text-[clamp(18px,1.8vw,22px)] leading-[1.7]"
              :class="step === 0 ? 'mark-in enter' : 'clean-pop'"
              lang="de"
            >
              <template
                v-for="(part, index) in raw"
                :key="index"
              >
                <template v-if="'text' in part">
                  {{ part.text }}
                </template>
                <span
                  v-else-if="step === 0"
                  class="pii rounded-[2px] bg-pending px-0.5 text-on-pending shadow-[inset_0_-2px_var(--color-pending-line)]"
                >{{ part.pii }}</span>
                <span
                  v-else
                  class="tok rounded-[5px] bg-token px-1.5 font-mono text-[0.84em] text-on-token"
                >{{ part.token }}</span>
              </template>
            </p>
            <div
              v-if="step >= 3"
              class="stagger mt-[18px] flex flex-wrap gap-2"
            >
              <span class="inline-flex items-center gap-1.5 rounded-[8px] border border-pains px-2.5 py-1.5 text-[13px] font-medium text-pains">{{ $t('home.tour.tags.pain') }}</span>
              <span class="inline-flex items-center gap-1.5 rounded-[8px] border border-jobs px-2.5 py-1.5 text-[13px] font-medium text-jobs">{{ $t('home.tour.tags.job') }}</span>
              <span class="glass-line inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1.5 text-[13px] font-medium text-fg-muted">{{ $t('home.tour.tags.type') }}</span>
              <span class="glass-line inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1.5 text-[13px] font-medium text-fg-muted">{{ $t('home.tour.tags.sentiment') }}</span>
            </div>
            <div class="glass-line mt-6 border-t pt-5">
              <div
                :key="current"
                class="enter"
              >
                <h2 class="mb-1.5 text-[22px] font-semibold tracking-[-0.02em]">
                  {{ $t(`home.tour.captions.${current}.h`) }}
                </h2>
                <p class="text-md leading-[1.6] text-fg-muted">
                  {{ $t(`home.tour.captions.${current}.p`) }}
                </p>
              </div>
              <button
                type="button"
                class="press-site focus-ring mt-[18px] min-h-[46px] rounded-[12px] bg-brand px-5 text-[15px] font-semibold text-on-brand"
                @click="step = (step + 1) % 5"
              >
                {{ nextLabel }}
              </button>
            </div>
          </div>
          <div class="flex min-w-0 flex-[2_1_360px] flex-col bg-surface">
            <div class="flex gap-[18px] border-b border-line px-4 py-2.5 font-mono text-xs text-fg-muted">
              <b class="border-b-2 border-brand pb-[5px] font-medium text-fg">{{ $t('home.tour.network') }}</b><span>{{ $t('home.tour.thirdParty') }}</span>
            </div>
            <div class="flex min-h-[200px] flex-1 flex-col justify-center px-[18px] py-7 text-center">
              <template v-if="sent">
                <div class="drop rounded-[10px] border border-brand p-3.5 text-left font-mono text-[13px] leading-[1.8] shadow-[0_10px_30px_-16px_var(--color-brand)]">
                  <div class="text-link">
                    {{ $t('home.tour.request') }}
                  </div>
                  <div>{{ host }}</div>
                  <div class="text-fg-muted">
                    {{ $t('home.tour.requestBody') }}
                  </div>
                </div>
                <p class="mt-3 text-left font-mono text-xs text-fg-muted">
                  {{ $t(`home.tour.notes.${note}`) }}
                </p>
              </template>
              <template v-else>
                <div class="enter text-3xl font-semibold tracking-[-0.04em]">
                  {{ $t('home.tour.noRequests') }}
                </div>
                <p class="mt-1.5 font-mono text-xs text-fg-muted">
                  {{ $t(`home.tour.notes.${note}`) }}
                </p>
              </template>
            </div>
            <div class="border-t border-line px-4 py-[9px] font-mono text-xs text-fg-muted">
              {{ sent ? $t('home.tour.counter.sent') : $t('home.tour.counter.none') }}
            </div>
          </div>
        </div>
      </div>
    </section>

    <section
      id="profile"
      class="glass-line relative scroll-mt-6 border-t"
      :aria-label="$t('site.nav.profile')"
    >
      <div class="mx-auto max-w-[1180px] px-6 py-[104px] text-center">
        <p class="font-mono text-xs tracking-[0.06em] text-link">
          {{ $t('home.profile.eyebrow') }}
        </p>
        <h2 class="mx-auto mt-3 max-w-[760px] text-[clamp(36px,4.6vw,58px)] leading-none font-semibold tracking-[-0.045em]">
          {{ $t('home.profile.h2') }}
        </h2>
        <p class="mx-auto mt-[18px] max-w-[560px] text-[18px] leading-[1.55] text-fg-muted">
          {{ $t('home.profile.lead') }}
        </p>
        <div class="glass mt-12 overflow-hidden text-left">
          <div
            v-if="profile"
            class="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))]"
          >
            <div
              v-for="(entry, index) in profile"
              :key="entry.kind"
              class="flex flex-col gap-3.5 px-7 py-8"
              :class="index < profile.length - 1 ? 'glass-line border-r' : ''"
            >
              <p class="flex items-center gap-2 font-mono text-xs tracking-[0.08em] text-fg-muted">
                <span
                  aria-hidden="true"
                  class="size-2.5 rounded-[3px]"
                  :class="MARK[entry.kind]"
                />{{ $t(LABEL[entry.kind]) }}
              </p>
              <div class="flex items-baseline justify-between gap-3">
                <b class="text-lg font-semibold tracking-[-0.02em]">{{ entry.theme.name }}</b>
                <span class="text-[34px] font-semibold tracking-[-0.04em] tabular-nums">{{ percent(entry.theme.share) }}</span>
              </div>
              <ChartBar
                :value="entry.theme.share / largest"
                :tone="entry.kind"
              />
              <p class="font-mono text-xs text-fg-muted">
                {{ $t('home.profile.texts', { n: number(entry.theme.count), intensity: $t(`home.profile.intensity.${level(entry.theme.intensity)}`) }) }}
              </p>
            </div>
          </div>
          <p
            v-else
            class="px-7 py-8 text-[14px] text-fg-muted"
          >
            {{ $t('home.profile.loading') }}
          </p>
          <div class="glass-line flex flex-wrap items-center gap-x-5 gap-y-3 border-t bg-surface px-7 py-5">
            <span
              v-if="quote"
              class="text-[17px]"
            ><q><PlaceholderText :text="quote" /></q></span>
            <span class="font-mono text-xs text-link">{{ $t('home.profile.verified') }}</span>
            <span class="flex-1" />
            <span class="font-mono text-xs text-fg-muted">{{ $t('home.profile.demoNote', { n: number(analyzed || 200) }) }}</span>
          </div>
        </div>
        <div class="mt-6 flex flex-wrap justify-center gap-2.5 font-mono text-[13px]">
          <span class="glass-line inline-flex items-center rounded-[8px] border px-2.5 py-1.5 font-medium">{{ $t('home.profile.tags.findings') }}</span>
          <span class="glass-line inline-flex items-center rounded-[8px] border px-2.5 py-1.5 font-medium">{{ $t('home.profile.tags.segments') }}</span>
          <span class="glass-line inline-flex items-center rounded-[8px] border px-2.5 py-1.5 font-medium">{{ $t('home.profile.tags.hmw') }}</span>
          <NuxtLink
            v-if="facts.painsFound !== undefined && facts.gainsFound !== undefined"
            :to="localePath('/accuracy')"
            class="glass-line focus-ring inline-flex items-center rounded-[8px] border px-2.5 py-1.5 font-medium text-fg"
          >
            {{ $t('home.profile.tags.measured', { pains: percent(facts.painsFound), gains: percent(facts.gainsFound) }) }}
          </NuxtLink>
        </div>
      </div>
    </section>

    <section
      id="privacy"
      class="relative mx-auto max-w-[1180px] scroll-mt-6 px-6 pt-2 pb-[104px]"
      :aria-label="$t('site.nav.privacy')"
    >
      <div class="mb-8 flex flex-wrap items-end gap-x-14 gap-y-6">
        <h2 class="min-w-0 flex-[2_1_520px] text-[clamp(34px,4vw,48px)] leading-[1.02] font-semibold tracking-[-0.045em]">
          {{ $t('home.privacy.h2') }}
        </h2>
        <p class="min-w-0 flex-[1_1_320px] text-md leading-[1.6] text-fg-muted">
          {{ $t('home.privacy.lead') }}
        </p>
      </div>
      <div class="glass overflow-x-auto rounded-[18px]">
        <table class="w-full min-w-[640px] border-collapse text-md">
          <thead>
            <tr class="text-left font-mono text-xs text-fg-muted">
              <th class="px-5 py-3.5 font-medium">
                {{ $t('home.privacy.columns.step') }}
              </th><th class="px-5 py-3.5 font-medium">
                {{ $t('home.privacy.columns.what') }}
              </th><th class="px-5 py-3.5 font-medium">
                {{ $t('home.privacy.columns.runs') }}
              </th><th class="px-5 py-3.5 font-medium">
                {{ $t('home.privacy.columns.bytes') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in rows"
              :key="row"
              class="glass-line border-t"
              :class="rowOn(row) ? 'row-on' : ''"
            >
              <td class="px-5 py-4 font-semibold">
                {{ $t(`home.privacy.rows.${row}.step`) }}
              </td>
              <td class="px-5 py-4 text-fg-muted">
                {{ $t(`home.privacy.rows.${row}.what`) }}
              </td>
              <td class="px-5 py-4 font-mono">
                {{ $t(`home.privacy.rows.${row}.runs`) }}
              </td>
              <td class="px-5 py-4 font-mono">
                {{ $t(`home.privacy.rows.${row}.bytes`) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="mt-4 grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
        <div class="glass rounded-[18px] p-6">
          <div class="text-3xl font-semibold tracking-[-0.05em] tabular-nums">
            {{ percent(facts.namesRemoved) }}
          </div>
          <p class="mt-1 text-fg-muted">
            {{ $t('home.privacy.figures.names') }}
          </p>
        </div>
        <div class="glass rounded-[18px] p-6">
          <div class="text-3xl font-semibold tracking-[-0.05em] tabular-nums">
            {{ $t('home.privacy.atLeast', { n: percent(facts.weakestGroup) }) }}
          </div>
          <p class="mt-1 text-fg-muted">
            {{ $t('home.privacy.figures.groups') }}
          </p>
        </div>
        <div class="glass rounded-[18px] p-6">
          <div class="text-3xl font-semibold tracking-[-0.05em] tabular-nums">
            {{ $t('home.privacy.zeroBytes') }}
          </div>
          <p class="mt-1 text-fg-muted">
            {{ $t('home.privacy.figures.zero') }}
          </p>
        </div>
      </div>
    </section>

    <section
      id="selfhost"
      class="relative mx-auto max-w-[1180px] scroll-mt-6 px-6 pb-28"
    >
      <NuxtLink
        :to="localePath('/self-host')"
        class="glass hint focus-ring flex flex-wrap items-center gap-[18px] rounded-[18px] px-6 py-5 text-fg"
      >
        <span
          aria-hidden="true"
          class="glass-line grid size-11 shrink-0 place-items-center rounded-[12px] border bg-surface"
        >
          <svg
            viewBox="0 0 24 24"
            class="size-[22px] fill-none stroke-current stroke-[1.7]"
            stroke-linecap="round"
            stroke-linejoin="round"
          ><path d="M21 8l-9-5-9 5 9 5 9-5z" /><path d="M3 8v8l9 5 9-5V8" /><path d="M12 13v8" /></svg>
        </span>
        <span class="min-w-0 flex-[1_1_360px]">
          <b class="block text-[17px] font-semibold">{{ $t('home.selfHost.h') }}</b>
          <span class="mt-0.5 block text-[15px] text-fg-muted">{{ $t('home.selfHost.p') }}</span>
        </span>
        <span class="glass-line rounded-[8px] border px-2.5 py-1.5 font-mono text-[13px] text-fg-muted">{{ $t('home.selfHost.command') }}</span>
        <span class="inline-flex items-center gap-1.5 text-[15px] font-semibold">{{ $t('home.selfHost.link') }} <span
          class="hint-arrow"
          aria-hidden="true"
        >{{ arrow }}</span></span>
      </NuxtLink>
    </section>
  </div>
</template>
