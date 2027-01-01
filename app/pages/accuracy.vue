<script setup lang="ts">
// The Accuracy page, from the Accuracy board of Francis's design of 2026-12-19.
// Every number comes from the eval output (data/eval/accuracy.json, written by
// `npm run eval -- --write`, and data/eval/analysis/results.json, the published
// analysis test runs); both languages are added up, as the board shows one set
// of figures. The sentences about the method come from the same strings as
// docs/accuracy.md. Prerendered: nothing is loaded.
import { KINDS, type Kind } from '../../core/ai/merge'
import { ANTHROPIC_MODELS } from '../../core/ai/providers'
import accuracy from '~~/data/eval/accuracy.json'
import analysisResults from '~~/data/eval/analysis/results.json'
import type { Rate, Scores } from '~~/scripts/analysis-metrics'
import type { AnalysisResults } from '~~/scripts/analysis-results'
import type { AccuracyData } from '~~/scripts/eval'

definePageMeta({ public: true })
const data = accuracy as AccuracyData
const { t, tm } = useI18n()
const { number, percent, list } = useFormat()
useHead({ title: () => `${t('accuracy.title')}, ${t('app.name')}` })
const arrow = '↗'
/** The review's key for marking a missed value, and the issue of the independent test set; neither is translated. */
const markKey = 'M'
const issue = '#82'
const GITHUB = 'https://github.com/akojif/painfold/blob/main'

type Lang = 'de' | 'en'
type Counts = { labelled: number, found: number }
type Score = Counts & { detected: number, correct: number }
const both = (byLang: Record<Lang, Counts>): Counts => ({ labelled: byLang.de.labelled + byLang.en.labelled, found: byLang.de.found + byLang.en.found })
const bothScore = (byLang: Record<Lang, Score>): Score => ({ ...both(byLang), detected: byLang.de.detected + byLang.en.detected, correct: byLang.de.correct + byLang.en.correct })
const share = (counts: Counts) => (counts.labelled === 0 ? 0 : counts.found / counts.labelled)
const precision = (score: Score) => (score.detected === 0 ? undefined : score.correct / score.detected)
const sum = (all: Counts[]) => all.reduce((total, counts) => ({ labelled: total.labelled + counts.labelled, found: total.found + counts.found }), { labelled: 0, found: 0 })

// Names: removed overall and per group, against the Stage 2 target.
const { names } = data
const groupRows = names.groups.map(group => ({ group, share: share(both(names.removal[group]!)) }))
const removedOverall = share(sum(names.groups.map(group => both(names.removal[group]!))))
const weakest = Math.min(...groupRows.map(row => row.share))
const targetMet = weakest >= data.target
/** The bar's axis runs from 80% to 100%, as drawn; the target line sits at its share of that range. */
const AXIS_FROM = 0.8
const axis = (value: number) => Math.max(0, Math.min(1, (value - AXIS_FROM) / (1 - AXIS_FROM)))
const hardCases = share(both(data.sets['hard-cases'].any))

// The other kinds of personal data in the hard cases: found and correct per kind.
const kindRows = Object.entries(data.sets['hard-cases'].types)
  .map(([type, byLang]) => ({ type, score: bothScore(byLang as Record<Lang, Score>) }))
  .filter(row => row.score.labelled > 0)
// The same file in other formats (#87, #88): names in transcripts and documents, the speaker labels, the metadata kept out.
const formats = [
  { key: 'transcripts', share: share(both(data.sets.transcripts.types.NAME as Record<Lang, Score>)), params: { n: number(data.transcripts.count) } },
  { key: 'speakers', share: share(both(data.transcripts.speakers)), params: {} },
  { key: 'documents', share: share(both(data.sets.documents.types.NAME as Record<Lang, Score>)), params: { n: number(data.documents.count) } },
  { key: 'pdfs', share: share(both(data.sets.pdfs.types.NAME as Record<Lang, Score>)), params: { n: number(data.pdfs.count) } },
  { key: 'metadata', share: share(sum([both(data.documents.metadataKept), both(data.pdfs.metadataKept)])), params: {} },
]
const warningCount = Object.values(data.indirect).reduce((total, byLang) => total + both(byLang).labelled, 0)
const warningsFlagged = share(sum(Object.values(data.indirect).map(byLang => both(byLang))))

// The analysis evaluation (#129): the published test runs, both languages added up.
const analysis = publishedAnalysis(analysisResults as AnalysisResults)
const runs = ANALYSIS_LANGS.flatMap(lang => analysis.runs[lang] ?? [])
const rate = (value: Rate) => (value.of === 0 ? 0 : value.hits / value.of)
const added = (pick: (run: PublishedRun) => Rate) => addRates(runs.map(pick))
const painsRate = added(run => run.scores.tags.pains.recall)
const analysisTexts = runs.reduce((total, run) => total + run.texts, 0)
const models = list([...new Set(runs.map(run => ANTHROPIC_MODELS.find(model => model.id === run.model)?.name ?? run.model))])
type Measure = 'tags' | 'presence'
const measure = ref<Measure>('tags')
const kinds = computed(() => KINDS.map((kind) => {
  const pick = (run: PublishedRun) => (measure.value === 'tags' ? run.scores.tags : run.scores.presence) as Record<Kind, Scores>
  const recall = added(run => pick(run)[kind].recall)
  const precisionRate = added(run => pick(run)[kind].precision)
  return { kind, found: rate(recall), correct: rate(precisionRate), count: recall.of }
}))
const stable = runs.every(run => analysis.stability[run.lang] !== undefined) ? addRates(runs.map(run => analysis.stability[run.lang]!)) : undefined
const singles = [
  { key: 'sentiment', share: rate(added(run => run.scores.sentiment.correct)) },
  { key: 'type', share: rate(added(run => run.scores.type.correct)) },
  { key: 'quotes', share: rate(added(run => run.quotes)) },
  ...(stable ? [{ key: 'stability', share: rate(stable) }] : []),
]
const MARK: Record<Kind, string> = { jobs: 'bg-jobs', pains: 'bg-pains', gains: 'bg-gains' }

// The three figures at the top; the pains figure once a test run is published.
const figures = [
  { key: 'names', share: removedOverall, params: { min: percent(weakest), groups: number(names.groups.length) } },
  { key: 'hard', share: hardCases, params: {} },
  ...(painsRate.of > 0 ? [{ key: 'pains', share: rate(painsRate), params: {} }] : []),
]

// The tabs and the known gaps: three shown, the rest on request.
const tab = ref<'pii' | 'analysis'>('pii')
const PILL_OFFSETS = { pii: 'translate-x-0', analysis: 'translate-x-[100%]' } as const
const GAPS_SHOWN = 3
/** The board's order: the weakest area first, then who wrote the test texts (the last item in the strings, #190), then the rest. */
const boardOrder = (items: string[]) => (items.length < 2 ? items : [items[0]!, items.at(-1)!, ...items.slice(1, -1)])
const gapLists = [
  { key: 'pii', items: boardOrder(tm('accuracy.gaps.items') as string[]) },
  { key: 'analysis', items: boardOrder(tm('accuracy.analysis.weaknesses.items') as string[]) },
] as const
const openGaps = reactive({ pii: false, analysis: false })
</script>

<template>
  <div class="relative overflow-hidden">
    <div
      aria-hidden="true"
      class="glow pointer-events-none absolute top-[-260px] left-1/2 -ml-[480px] h-[640px] w-[960px] rounded-full"
    />

    <section
      id="accuracy-top"
      class="relative mx-auto max-w-[1180px] px-6 pt-[clamp(48px,7vw,88px)] pb-12"
    >
      <p class="mb-5 font-mono text-[13px] tracking-[0.06em] text-link">
        {{ $t('accuracy.eyebrow') }}
      </p>
      <div class="flex flex-wrap items-end gap-x-14 gap-y-7">
        <h1 class="min-w-0 flex-[2_1_560px] text-[clamp(44px,6vw,84px)] leading-[0.98] font-semibold tracking-[-0.045em]">
          {{ $t('accuracy.h1a') }}<br><span class="text-fg-muted">{{ $t('accuracy.h1b') }}</span>
        </h1>
        <p class="min-w-0 flex-[1_1_320px] text-[18px] leading-[1.55] text-fg-muted">
          {{ $t('accuracy.lead', { n: number(Math.round(removedOverall * 100)) }) }}
        </p>
      </div>
      <dl
        class="mt-11 grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4"
        :aria-label="$t('accuracy.findingsLabel')"
      >
        <div
          v-for="figure in figures"
          :key="figure.key"
          class="glass rounded-[20px] p-7"
        >
          <dd class="text-[64px] leading-none font-semibold tracking-[-0.05em] tabular-nums">
            {{ percent(figure.share) }}
          </dd>
          <dt class="mt-2.5 leading-[1.5] text-fg-muted">
            {{ $t(`accuracy.figures.${figure.key}`, figure.params) }}
          </dt>
        </div>
      </dl>
      <p
        class="mt-[18px] flex items-center gap-2 font-mono text-xs"
        :class="targetMet ? 'text-fg-muted' : 'text-danger'"
      >
        <span
          aria-hidden="true"
          class="size-[7px] rounded-full"
          :class="targetMet ? 'bg-brand' : 'bg-danger'"
        />{{ $t(targetMet ? 'accuracy.findings.targetMet' : 'accuracy.findings.targetMissed', { target: percent(data.target) }) }}
      </p>
    </section>

    <section
      id="results"
      class="relative mx-auto max-w-[1180px] px-6 pt-6 pb-24"
    >
      <div
        role="tablist"
        :aria-label="$t('accuracy.tabs.label')"
        class="glass relative mx-auto mb-6 grid max-w-[560px] grid-cols-2 rounded-[16px] p-1.5"
      >
        <div
          aria-hidden="true"
          class="pill absolute inset-y-1.5 left-1.5 w-[calc((100%-12px)/2)] rounded-[12px] bg-brand"
          :class="PILL_OFFSETS[tab]"
        />
        <button
          v-for="name in (['pii', 'analysis'] as const)"
          :key="name"
          role="tab"
          type="button"
          :aria-selected="tab === name"
          :aria-controls="`panel-${name}`"
          class="press-site focus-ring relative flex min-h-12 items-center justify-center rounded-[12px] border border-transparent px-[18px] text-[15px] transition-colors duration-300"
          :class="tab === name ? 'font-semibold text-on-brand' : 'font-medium text-fg-muted'"
          @click="tab = name"
        >
          {{ $t(`accuracy.tabs.${name}`) }}
        </button>
      </div>

      <div
        v-if="tab === 'pii'"
        id="panel-pii"
        role="tabpanel"
        class="enter flex flex-col gap-4"
      >
        <section
          class="glass flex flex-wrap overflow-hidden"
          aria-labelledby="groups"
        >
          <div class="min-w-0 flex-[1_1_300px] p-8">
            <h2
              id="groups"
              class="mb-2.5 text-[28px] leading-[1.1] font-semibold tracking-[-0.035em]"
            >
              {{ $t('accuracy.groups.heading') }}
            </h2>
            <p class="text-md leading-[1.6] text-fg-muted">
              {{ $t('accuracy.groups.note', { n: number(names.total), groups: number(names.groups.length) }) }}
            </p>
            <p class="mt-[18px] font-mono text-xs text-fg-muted">
              {{ $t('accuracy.groups.target', { target: percent(data.target) }) }}
            </p>
          </div>
          <div class="glass-line min-w-0 flex-[1.6_1_480px] border-l bg-surface px-8 py-7">
            <ul>
              <li
                v-for="row in groupRows"
                :key="row.group"
                class="grid grid-cols-[150px_minmax(0,1fr)_44px] items-center gap-3 py-[5px]"
              >
                <span class="truncate text-[14px] text-fg-muted">{{ $t(`accuracy.groups.names.${row.group}`) }}</span>
                <ChartBar
                  tone="brand"
                  thick
                  :value="axis(row.share)"
                  :target="axis(data.target)"
                />
                <span class="text-right font-mono text-[13px] tabular-nums">{{ percent(row.share) }}<span
                  v-if="row.share < data.target"
                  class="sr-only"
                >, {{ $t('accuracy.groups.below') }}</span></span>
              </li>
            </ul>
            <div class="mt-2 grid grid-cols-[150px_minmax(0,1fr)_44px] gap-3 font-mono text-[11px] text-fg-muted">
              <span /><span class="flex justify-between"><span>{{ percent(AXIS_FROM) }}</span><span>{{ $t('accuracy.groups.axisTarget', { target: percent(data.target) }) }}</span><span>{{ percent(1) }}</span></span><span />
            </div>
          </div>
        </section>

        <div class="grid grid-cols-[repeat(auto-fit,minmax(340px,1fr))] gap-4">
          <section
            class="glass overflow-hidden"
            aria-labelledby="rules"
          >
            <div class="px-[26px] pt-6 pb-2">
              <h3
                id="rules"
                class="mb-1.5 text-[21px] font-semibold"
              >
                {{ $t('accuracy.rules.heading') }}
              </h3>
              <p class="text-[15px] leading-[1.55] text-fg-muted">
                {{ $t('accuracy.rules.note') }}
              </p>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full border-collapse text-[15px]">
                <thead>
                  <tr>
                    <th
                      scope="col"
                      class="glass-line border-b px-[26px] py-3 text-left font-mono text-[11px] font-medium tracking-[0.06em] text-fg-muted uppercase"
                    >
                      {{ $t('accuracy.rules.type') }}
                    </th>
                    <th
                      scope="col"
                      class="glass-line w-[90px] border-b px-[26px] py-3 text-right font-mono text-[11px] font-medium tracking-[0.06em] text-fg-muted uppercase"
                    >
                      {{ $t('accuracy.rules.found') }}
                    </th>
                    <th
                      scope="col"
                      class="glass-line w-[90px] border-b px-[26px] py-3 text-right font-mono text-[11px] font-medium tracking-[0.06em] text-fg-muted uppercase"
                    >
                      {{ $t('accuracy.rules.correct') }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="row in kindRows"
                    :key="row.type"
                  >
                    <th
                      scope="row"
                      class="border-t border-line px-[26px] py-[9px] text-left font-normal"
                    >
                      {{ $t(`typeMany.${row.type}`) }}
                    </th>
                    <td
                      class="border-t border-line px-[26px] py-[9px] text-right font-mono tabular-nums"
                      :class="share(row.score) < 1 ? 'text-pains' : ''"
                    >
                      {{ percent(share(row.score)) }}
                    </td>
                    <td
                      class="border-t border-line px-[26px] py-[9px] text-right font-mono tabular-nums"
                      :class="(precision(row.score) ?? 1) < 1 ? 'text-pains' : ''"
                    >
                      {{ precision(row.score) === undefined ? '–' : percent(precision(row.score)!) }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="px-[26px] pt-3.5 pb-[22px] font-mono text-[11px] leading-[1.6] text-fg-muted">
              {{ $t('accuracy.rules.explain') }}
            </p>
          </section>

          <div class="flex flex-col gap-4">
            <section
              class="glass px-[26px] py-6"
              aria-labelledby="formats"
            >
              <h3
                id="formats"
                class="mb-3.5 text-[21px] font-semibold"
              >
                {{ $t('accuracy.formats.heading') }}
              </h3>
              <dl class="grid grid-cols-2 gap-3">
                <div
                  v-for="entry in formats"
                  :key="entry.key"
                  class="glass-line min-w-0 rounded-[12px] border p-3.5 last:odd:col-span-2"
                >
                  <dd class="text-[28px] font-semibold tracking-[-0.03em] tabular-nums">
                    {{ percent(entry.share) }}
                  </dd>
                  <dt class="mt-0.5 text-[13px] break-words hyphens-auto text-fg-muted">
                    {{ $t(`accuracy.formats.${entry.key}`, entry.params) }}
                  </dt>
                </div>
              </dl>
            </section>
            <section
              class="glass px-[26px] py-6"
              aria-labelledby="warnings"
            >
              <h3
                id="warnings"
                class="mb-1.5 text-[21px] font-semibold"
              >
                {{ $t('accuracy.warnings.heading') }}
              </h3>
              <p class="text-[15px] leading-[1.55] text-fg-muted">
                {{ $t('accuracy.warnings.text', { n: number(warningCount), flagged: percent(warningsFlagged) }) }}
              </p>
            </section>
            <section
              class="glass px-[26px] py-6"
              aria-labelledby="speed"
            >
              <h3
                id="speed"
                class="mb-1.5 text-[21px] font-semibold"
              >
                {{ $t('accuracy.speed.heading') }}
              </h3>
              <i18n-t
                keypath="accuracy.speed.text"
                tag="p"
                class="text-[15px] leading-[1.55] text-fg-muted"
              >
                <template #rules>
                  <b class="font-semibold text-fg">{{ $t('accuracy.speed.rules') }}</b>
                </template>
                <template #names>
                  <b class="font-semibold text-fg">{{ $t('accuracy.speed.names') }}</b>
                </template>
              </i18n-t>
            </section>
          </div>
        </div>
      </div>

      <div
        v-else
        id="panel-analysis"
        role="tabpanel"
        class="enter flex flex-col gap-4"
      >
        <section
          class="glass flex flex-wrap overflow-hidden"
          aria-labelledby="analysis"
        >
          <div class="min-w-0 flex-[1_1_300px] p-8">
            <h2
              id="analysis"
              class="mb-2.5 text-[28px] leading-[1.1] font-semibold tracking-[-0.035em]"
            >
              {{ $t('accuracy.analysis.heading') }}
            </h2>
            <p
              v-if="runs.length === 0"
              class="text-md leading-[1.6] text-fg-muted"
            >
              {{ $t('accuracy.analysis.notMeasured') }}
            </p>
            <template v-else>
              <p class="text-md leading-[1.6] text-fg-muted">
                {{ $t('accuracy.analysis.intro', { texts: number(analysisTexts), model: models }) }}
              </p>
              <div
                role="group"
                :aria-label="$t('accuracy.analysis.measure')"
                class="glass-line mt-[22px] inline-flex gap-1 rounded-[12px] border p-1"
              >
                <button
                  v-for="option in (['tags', 'presence'] as const)"
                  :key="option"
                  type="button"
                  :aria-pressed="measure === option"
                  class="press-site focus-ring min-h-[38px] rounded-[9px] px-3.5 text-[14px] font-medium"
                  :class="measure === option ? 'bg-brand text-on-brand' : 'text-fg-muted'"
                  @click="measure = option"
                >
                  {{ $t(`accuracy.analysis.${option}`) }}
                </button>
              </div>
              <p class="mt-3.5 text-[14px] leading-[1.55] text-fg-muted">
                {{ $t(`accuracy.analysis.notes.${measure}`) }}
              </p>
            </template>
          </div>
          <div
            v-if="runs.length > 0"
            class="glass-line flex min-w-0 flex-[1.6_1_480px] flex-col justify-center gap-[22px] border-l bg-surface p-8"
          >
            <div
              v-for="entry in kinds"
              :id="`kind-${entry.kind}`"
              :key="entry.kind"
            >
              <div class="mb-2 flex items-baseline justify-between">
                <b class="flex items-center gap-2 font-semibold"><span
                  aria-hidden="true"
                  class="size-2.5 rounded-[3px]"
                  :class="MARK[entry.kind]"
                />{{ $t(`accuracy.analysis.kinds.${entry.kind}`) }}</b>
                <span class="font-mono text-xs text-fg-muted">{{ $t(measure === 'tags' ? 'accuracy.analysis.mentions' : 'accuracy.analysis.texts', { n: number(entry.count) }) }}</span>
              </div>
              <div class="grid grid-cols-[64px_minmax(0,1fr)_44px] items-center gap-2.5 text-[13px]">
                <span class="font-mono text-fg-muted">{{ $t('accuracy.analysis.found') }}</span>
                <ChartBar
                  tone="brand"
                  thick
                  :value="entry.found"
                />
                <span class="text-right font-mono tabular-nums">{{ percent(entry.found) }}</span>
              </div>
              <div class="mt-1.5 grid grid-cols-[64px_minmax(0,1fr)_44px] items-center gap-2.5 text-[13px]">
                <span class="font-mono text-fg-muted">{{ $t('accuracy.analysis.correct') }}</span>
                <ChartBar
                  tone="muted"
                  thick
                  :value="entry.correct"
                />
                <span class="text-right font-mono tabular-nums">{{ percent(entry.correct) }}</span>
              </div>
            </div>
          </div>
        </section>
        <dl
          v-if="runs.length > 0"
          class="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4"
        >
          <div
            v-for="entry in singles"
            :key="entry.key"
            class="glass rounded-[18px] p-[22px]"
          >
            <dd class="text-[40px] font-semibold tracking-[-0.04em] tabular-nums">
              {{ percent(entry.share) }}
            </dd>
            <dt class="mt-0.5 text-[14px] text-fg-muted">
              {{ $t(`accuracy.analysis.single.${entry.key}`) }}
            </dt>
          </div>
        </dl>
      </div>
    </section>

    <section
      id="gaps"
      class="glass-line relative border-t"
      aria-labelledby="gaps-heading"
    >
      <div class="mx-auto max-w-[1180px] px-6 py-24">
        <div class="mb-9 flex flex-wrap items-end gap-x-14 gap-y-5">
          <h2
            id="gaps-heading"
            class="min-w-0 flex-[2_1_520px] text-[clamp(34px,4.2vw,52px)] leading-none font-semibold tracking-[-0.045em]"
          >
            {{ $t('accuracy.gaps.heading') }}
          </h2>
          <i18n-t
            keypath="accuracy.gaps.mark"
            tag="p"
            class="min-w-0 flex-[1_1_320px] text-md leading-[1.6] text-fg-muted"
          >
            <template #key>
              <kbd class="glass-line rounded-md border border-b-[3px] px-[7px] py-px font-mono text-fg">{{ markKey }}</kbd>
            </template>
          </i18n-t>
        </div>
        <div class="grid grid-cols-[repeat(auto-fit,minmax(340px,1fr))] gap-4">
          <div
            v-for="gaps in gapLists"
            :key="gaps.key"
            class="glass p-7"
          >
            <p class="mb-3.5 font-mono text-xs tracking-[0.08em] text-fg-muted">
              {{ $t(`accuracy.gaps.${gaps.key}`) }}
            </p>
            <ul
              :id="`gaps-${gaps.key}`"
              class="flex flex-col gap-3"
            >
              <li
                v-for="(item, index) in (openGaps[gaps.key] ? gaps.items : gaps.items.slice(0, GAPS_SHOWN))"
                :key="index"
                class="relative pl-[18px] text-[15px] leading-[1.55] text-fg-muted before:absolute before:top-[0.62em] before:left-0 before:size-[7px] before:rounded-[2px] before:bg-pains"
                :class="index >= GAPS_SHOWN ? 'enter' : ''"
              >
                {{ item }}
              </li>
            </ul>
            <button
              v-if="gaps.items.length > GAPS_SHOWN"
              type="button"
              class="glass-line press-site focus-ring mt-[18px] min-h-10 rounded-[10px] border px-3.5 text-[14px] font-medium text-fg"
              :aria-expanded="openGaps[gaps.key]"
              :aria-controls="`gaps-${gaps.key}`"
              @click="openGaps[gaps.key] = !openGaps[gaps.key]"
            >
              {{ openGaps[gaps.key] ? $t('accuracy.gaps.fewer') : $t('accuracy.gaps.all', { n: number(gaps.items.length) }) }}
            </button>
          </div>
        </div>
      </div>
    </section>

    <section
      id="method"
      class="relative mx-auto max-w-[1180px] px-6 pb-28"
      aria-labelledby="method-heading"
    >
      <div class="glass flex flex-wrap overflow-hidden">
        <div class="min-w-0 flex-[1.4_1_460px] p-[clamp(28px,4vw,44px)]">
          <p class="font-mono text-xs tracking-[0.06em] text-link">
            {{ $t('accuracy.method.eyebrow') }}
          </p>
          <h2
            id="method-heading"
            class="my-3 text-[clamp(28px,3.2vw,38px)] leading-[1.05] font-semibold tracking-[-0.04em]"
          >
            {{ $t('accuracy.method.heading') }}
          </h2>
          <i18n-t
            keypath="accuracy.method.text"
            tag="p"
            class="text-md leading-[1.65] text-fg-muted"
          >
            <template #issue>
              <a
                href="https://github.com/akojif/painfold/issues/82"
                target="_blank"
                rel="noopener"
                class="focus-ring rounded-sm text-link underline-offset-4 hover:underline"
              >{{ issue }}<span class="sr-only">{{ ` ${$t('nav.newTab')}` }}</span></a>
            </template>
            <template #model>
              <span class="font-mono text-[14px] text-fg">{{ data.model.original }}</span>
            </template>
            <template #license>
              <span>{{ data.model.license }}</span>
            </template>
          </i18n-t>
        </div>
        <div class="glass-line flex min-w-0 flex-[1_1_320px] flex-col justify-center gap-3 border-l bg-surface p-[clamp(28px,4vw,44px)]">
          <a
            :href="`${GITHUB}/docs/accuracy.md`"
            target="_blank"
            rel="noopener"
            class="lift focus-ring inline-flex min-h-[50px] items-center justify-between gap-2 rounded-[14px] bg-brand px-[22px] text-md font-semibold text-on-brand"
          >{{ $t('accuracy.method.docs') }} <span aria-hidden="true">{{ arrow }}</span><span class="sr-only">{{ ` ${$t('nav.newTab')}` }}</span></a>
          <a
            :href="`${GITHUB}/data/eval`"
            target="_blank"
            rel="noopener"
            class="glass-line lift focus-ring inline-flex min-h-[50px] items-center justify-between gap-2 rounded-[14px] border px-[22px] text-md font-semibold text-fg"
          >{{ $t('accuracy.method.data') }} <span aria-hidden="true">{{ arrow }}</span><span class="sr-only">{{ ` ${$t('nav.newTab')}` }}</span></a>
        </div>
      </div>
    </section>
  </div>
</template>
