<script setup lang="ts">
// How well Painfold finds personal data, from the same eval output as
// docs/accuracy.md (data/eval/accuracy.json, written by `npm run eval --
// --write` and checked by a unit test). Findings first, then the evidence,
// with plain numbers and simple bars. Prerendered: nothing is loaded.
import accuracy from '~~/data/eval/accuracy.json'
import analysisResults from '~~/data/eval/analysis/results.json'
import type { AnalysisResults } from '~~/scripts/analysis-results'
import type { AccuracyData } from '~~/scripts/eval'

const data = accuracy as AccuracyData
const { t, tm } = useI18n()
const { number, percent } = useFormat()
useHead({ title: () => `${t('accuracy.title')}, ${t('app.name')}` })

type Lang = 'de' | 'en'
type Counts = { labelled: number, found: number }
type Score = Counts & { detected: number, correct: number }
const language = ref<'both' | Lang>('both')
const languages = ['both', 'de', 'en'] as const

/** Counts for the chosen language, or both added up. */
function pick<T extends Counts>(byLang: Record<Lang, T>): T {
  if (language.value !== 'both') return byLang[language.value]
  const keys = Object.keys(byLang.de) as Array<keyof T>
  return Object.fromEntries(keys.map(key => [key, (byLang.de[key] as number) + (byLang.en[key] as number)])) as T
}
const share = (counts: Counts) => (counts.labelled === 0 ? 0 : counts.found / counts.labelled)
const both = (byLang: Record<Lang, Counts>) => ({ labelled: byLang.de.labelled + byLang.en.labelled, found: byLang.de.found + byLang.en.found })
const sum = (all: Counts[]) => all.reduce((total, counts) => ({ labelled: total.labelled + counts.labelled, found: total.found + counts.found }), { labelled: 0, found: 0 })

const { names } = data
// The headline numbers are always for both languages.
const removedOverall = share(sum(names.groups.map(group => both(names.removal[group]!))))
const weakest = Math.min(...names.groups.map(group => share(both(names.removal[group]!))))
const targetMet = weakest >= data.target
const hardCases = share(both(data.sets['hard-cases'].any))
// The analysis evaluation (#129): only fully scored test runs are published.
const analysis = publishedAnalysis(analysisResults as AnalysisResults)
const painsRate = addRates(ANALYSIS_LANGS.flatMap(lang => (analysis.runs[lang] ? [analysis.runs[lang]!.scores.tags.pains.recall] : [])))
/** The three figures at the top, both languages added up; pains only once a test run is published. */
// Each figure is a tile in the dashboard's style (#235): cleaning on the accent fill, the analysis on the pains fill, ink text on both.
type Figure = { key: 'names' | 'hard' | 'pains', share: number, fill: string, tone: 'accent' | 'pains', params: Record<string, string> }
const figures: Figure[] = [
  { key: 'names', share: removedOverall, fill: 'bg-accent-soft', tone: 'accent', params: { min: percent(weakest), groups: number(names.groups.length) } },
  { key: 'hard', share: hardCases, fill: 'bg-accent-soft', tone: 'accent', params: {} },
  ...(painsRate.of > 0 ? [{ key: 'pains' as const, share: painsRate.hits / painsRate.of, fill: 'bg-pains-soft', tone: 'pains' as const, params: {} }] : []),
]

const namesTotal = computed(() => ({
  removal: sum(names.groups.map(group => pick(names.removal[group]!))),
  typeCorrect: sum(names.groups.map(group => pick(names.typeCorrect[group]!))),
  withoutList: sum(names.groups.map(group => pick(names.withoutList[group]!))),
}))
const nameRows = computed(() => [
  { key: 'removal', counts: namesTotal.value.removal },
  { key: 'typeCorrect', counts: namesTotal.value.typeCorrect },
  { key: 'withoutList', counts: namesTotal.value.withoutList },
] as const)
const groupRows = computed(() => names.groups.map(group => ({
  group,
  removal: pick(names.removal[group]!),
  typeCorrect: pick(names.typeCorrect[group]!),
  withoutList: pick(names.withoutList[group]!),
})))

/** Rows for a set's table: every kind of data it has values for, names and places included. */
function typeRows(set: 'hard-cases' | 'generated' | 'transcripts' | 'documents') {
  return Object.entries(data.sets[set].types)
    .map(([type, byLang]) => ({ type, score: pick(byLang as Record<Lang, Score>) }))
    .filter(row => row.score.labelled > 0)
}
// Warnings for text that could identify someone, per kind, on their test split.
const warningRows = computed(() => Object.entries(data.indirect).map(([type, byLang]) => ({ type, score: pick(byLang) })))
const warningCount = computed(() => warningRows.value.reduce((total, row) => total + row.score.labelled, 0))
const precision = (score: Score) => (score.detected === 0 ? undefined : score.correct / score.detected)
// Transcripts (#87): the speaker labels and the turns read intact, for the chosen language.
const speakerShare = computed(() => share(pick(data.transcripts.speakers)))
const intactShare = computed(() => ({ vtt: share(pick(data.transcripts.intact.vtt)), text: share(pick(data.transcripts.intact.text)) }))
// Word documents (#88): the paragraphs read intact and the metadata values kept out of the export, for the chosen language.
const documentShare = computed(() => ({ intact: share(pick(data.documents.intact)), metadata: share(pick(data.documents.metadataKept)) }))

const gapCount = computed(() => (tm('accuracy.gaps.items') as unknown[]).length)

const GITHUB = 'https://github.com/akojif/painfold/blob/main'
</script>

<template>
  <article class="max-w-3xl">
    <div id="accuracy-top">
      <h1 class="text-xl font-semibold text-balance sm:text-2xl">
        {{ $t('accuracy.heading') }}
      </h1>
      <p class="mt-4 max-w-measure text-md">
        {{ $t('accuracy.lead', { n: number(Math.round(removedOverall * 100)) }) }}
      </p>

      <!-- The figures first (docs/design.md): the numbers people come for, as large type with their bars; the sentences live in the sections below. -->
      <section
        class="mt-8 border-t border-line pt-6"
        :aria-label="$t('accuracy.findingsLabel')"
      >
        <dl class="grid gap-3 sm:grid-cols-3">
          <div
            v-for="figure in figures"
            :key="figure.key"
            class="flex min-w-0 flex-col rounded-lg p-5 text-on-soft"
            :class="figure.fill"
          >
            <dd class="font-display text-3xl leading-none font-semibold tabular-nums">
              {{ percent(figure.share) }}
            </dd>
            <dt class="mt-2 max-w-[28ch] flex-1 text-sm">
              {{ $t(`accuracy.figures.${figure.key}`, figure.params) }}
            </dt>
            <ChartBar
              class="mt-4"
              :tone="figure.tone"
              :value="figure.share"
              :target="figure.key === 'names' ? data.target : undefined"
            />
          </div>
        </dl>
        <p
          class="mt-5 text-sm"
          :class="targetMet ? 'text-fg-muted' : 'text-danger'"
        >
          {{ $t(targetMet ? 'accuracy.findings.targetMet' : 'accuracy.findings.targetMissed', { target: percent(data.target) }) }}
        </p>
      </section>

      <section
        class="mt-10"
        aria-labelledby="measured"
      >
        <h2
          id="measured"
          class="text-md font-semibold"
        >
          {{ $t('accuracy.measured.heading') }}
        </h2>
        <p class="mt-2 max-w-measure text-fg-muted">
          {{ $t('accuracy.measured.source') }}
        </p>
        <details class="group mt-3 max-w-measure">
          <summary class="focus-ring flex cursor-pointer list-none items-center gap-2 rounded-sm text-sm font-medium [&::-webkit-details-marker]:hidden">
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              class="size-3.5 fill-none stroke-current stroke-[1.6] transition-transform duration-150 ease-out group-open:rotate-90 motion-reduce:transition-none"
            ><path d="m6 3.5 4.5 4.5L6 12.5" /></svg>
            {{ $t('accuracy.measured.more') }}
          </summary>
          <div class="mt-2 space-y-2 text-sm text-fg-muted">
            <p>{{ $t('accuracy.measured.sets') }}</p>
            <p>{{ $t('accuracy.measured.browser') }}</p>
            <p>{{ $t('accuracy.measured.terms') }}</p>
          </div>
        </details>
      </section>
    </div>

    <div class="sticky top-14 z-10 mt-10 -mx-4 border-b border-line bg-canvas px-4 py-3 sm:mx-0 sm:px-0">
      <fieldset class="inline-flex rounded-md border border-line bg-surface p-0.5">
        <legend class="sr-only">
          {{ $t('accuracy.language') }}
        </legend>
        <label
          v-for="option in languages"
          :key="option"
          class="press cursor-pointer rounded-sm px-2.5 py-1 text-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-accent"
          :class="language === option ? 'bg-canvas font-medium text-fg shadow-raised' : 'text-fg-muted hover:text-fg'"
        >
          <input
            v-model="language"
            type="radio"
            name="accuracy-language"
            :value="option"
            class="sr-only"
          >
          {{ $t(`accuracy.languages.${option}`) }}
        </label>
      </fieldset>
    </div>

    <section
      class="mt-6 rounded-lg border border-line bg-surface p-4 sm:p-5"
      aria-labelledby="names"
    >
      <h2
        id="names"
        class="text-md font-semibold"
      >
        {{ $t('accuracy.names.heading') }}
      </h2>
      <p class="mt-1 text-sm text-fg-muted">
        {{ $t('accuracy.names.count', { n: number(namesTotal.removal.labelled) }) }}
      </p>
      <dl class="mt-4 space-y-3">
        <div
          v-for="row in nameRows"
          :key="row.key"
          class="grid grid-cols-[minmax(0,1fr)_3.5rem] items-center gap-x-4 gap-y-1 sm:grid-cols-[16rem_minmax(0,1fr)_3.5rem]"
        >
          <dt class="text-sm max-sm:col-span-2">
            {{ $t(`accuracy.names.${row.key}`) }}<span
              v-if="row.key === 'removal' && share(row.counts) < data.target"
              class="text-danger"
            >, {{ $t('accuracy.groups.below') }}</span>
          </dt>
          <ChartBar
            tone="accent"
            :value="share(row.counts)"
            :target="row.key === 'removal' ? data.target : undefined"
          />
          <dd class="text-right font-mono text-sm tabular-nums">
            {{ percent(share(row.counts)) }}
          </dd>
        </div>
      </dl>
      <p class="mt-4 max-w-measure text-sm text-fg-muted">
        {{ $t('accuracy.names.list', { onList: number(names.onList), total: number(names.total) }) }}
      </p>
    </section>

    <section
      class="mt-6 rounded-lg border border-line bg-surface p-4 sm:p-5"
      aria-labelledby="groups"
    >
      <div class="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2
          id="groups"
          class="text-md font-semibold"
        >
          {{ $t('accuracy.groups.heading') }}
        </h2>
        <p class="text-xs text-fg-muted">
          {{ $t('accuracy.groups.target', { target: percent(data.target) }) }}
        </p>
      </div>
      <p class="mt-1 max-w-measure text-sm text-fg-muted">
        {{ $t('accuracy.groups.note') }}
      </p>
      <p
        v-if="language !== 'both'"
        class="mt-1 max-w-measure text-sm text-fg-muted"
      >
        {{ $t('accuracy.groups.perLanguage') }}
      </p>
      <ul class="mt-4 divide-y divide-line border-y border-line">
        <li
          v-for="row in groupRows"
          :key="row.group"
          class="grid grid-cols-[minmax(0,1fr)_3.5rem] items-center gap-x-4 gap-y-1 py-2.5 sm:grid-cols-[16rem_minmax(0,1fr)_3.5rem]"
        >
          <!-- The target applies to each group across both languages, so it is only marked there. -->
          <span class="text-sm max-sm:col-span-2">{{ $t(`accuracy.groups.names.${row.group}`) }}<span
            v-if="language === 'both' && share(row.removal) < data.target"
            class="text-danger"
          >, {{ $t('accuracy.groups.below') }}</span></span>
          <ChartBar
            tone="accent"
            :value="share(row.removal)"
            :target="language === 'both' ? data.target : undefined"
          />
          <span class="text-right font-mono text-sm tabular-nums">{{ percent(share(row.removal)) }}</span>
          <span class="col-span-full text-xs text-fg-muted tabular-nums sm:col-start-2">
            {{ $t('accuracy.groups.detail', { typeCorrect: percent(share(row.typeCorrect)), withoutList: percent(share(row.withoutList)) }) }}
          </span>
        </li>
      </ul>
    </section>

    <section
      class="mt-6 rounded-lg border border-line bg-surface p-4 sm:p-5"
      aria-labelledby="long"
    >
      <h2
        id="long"
        class="text-md font-semibold"
      >
        {{ $t('accuracy.long.heading') }}
      </h2>
      <p class="mt-1 max-w-measure text-sm text-fg-muted">
        {{ $t('accuracy.long.note') }}
      </p>
      <dl class="mt-4 space-y-3">
        <div
          v-for="(position, index) in data.positions"
          :key="index"
          class="grid grid-cols-[minmax(0,1fr)_3.5rem] items-center gap-x-4 gap-y-1 sm:grid-cols-[16rem_minmax(0,1fr)_3.5rem]"
        >
          <dt class="text-sm max-sm:col-span-2">
            {{ $t(`accuracy.long.positions[${index}]`) }}
          </dt>
          <ChartBar
            tone="accent"
            :value="share(pick(position))"
          />
          <dd class="text-right font-mono text-sm tabular-nums">
            {{ percent(share(pick(position))) }}
          </dd>
        </div>
      </dl>
    </section>

    <section
      class="mt-6 rounded-lg border border-line bg-surface p-4 sm:p-5"
      aria-labelledby="rules"
    >
      <h2
        id="rules"
        class="text-md font-semibold"
      >
        {{ $t('accuracy.rules.heading') }}
      </h2>
      <p class="mt-1 max-w-measure text-sm text-fg-muted">
        {{ $t('accuracy.rules.note') }}
      </p>
      <AccuracyTypeTable
        class="mt-4"
        :rows="typeRows('hard-cases')"
        :precision="precision"
        :share="share"
      />
      <p class="mt-3 max-w-measure text-xs text-fg-muted">
        {{ $t('accuracy.rules.explain') }}
      </p>
      <p class="mt-2 max-w-measure text-xs text-fg-muted">
        {{ $t('accuracy.rules.custom') }}
      </p>

      <details class="group mt-6 border-t border-line pt-4">
        <summary class="focus-ring flex cursor-pointer list-none items-center gap-2 rounded-sm text-sm font-medium [&::-webkit-details-marker]:hidden">
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            class="size-3.5 fill-none stroke-current stroke-[1.6] transition-transform duration-150 ease-out group-open:rotate-90 motion-reduce:transition-none"
          ><path d="m6 3.5 4.5 4.5L6 12.5" /></svg>
          {{ $t('accuracy.rules.generated') }}
        </summary>
        <p class="mt-2 max-w-measure text-sm text-fg-muted">
          {{ $t('accuracy.rules.generatedNote') }}
        </p>
        <AccuracyTypeTable
          class="mt-4"
          :rows="typeRows('generated')"
          :precision="precision"
          :share="share"
        />
      </details>
    </section>

    <section
      class="mt-6 rounded-lg border border-line bg-surface p-4 sm:p-5"
      aria-labelledby="transcripts"
    >
      <h2
        id="transcripts"
        class="text-md font-semibold"
      >
        {{ $t('accuracy.transcripts.heading') }}
      </h2>
      <p class="mt-1 max-w-measure text-sm text-fg-muted">
        {{ $t('accuracy.transcripts.note', { transcripts: number(data.transcripts.count), turns: number(data.transcripts.turns) }) }}
      </p>
      <AccuracyTypeTable
        class="mt-4"
        :rows="typeRows('transcripts')"
        :precision="precision"
        :share="share"
      />
      <dl class="mt-4 space-y-2 text-sm">
        <div class="flex justify-between gap-4">
          <dt>{{ $t('accuracy.transcripts.speakers') }}</dt>
          <dd class="font-mono tabular-nums">
            {{ percent(speakerShare) }}
          </dd>
        </div>
        <div class="flex justify-between gap-4">
          <dt>{{ $t('accuracy.transcripts.intactVtt') }}</dt>
          <dd class="font-mono tabular-nums">
            {{ percent(intactShare.vtt) }}
          </dd>
        </div>
        <div class="flex justify-between gap-4">
          <dt>{{ $t('accuracy.transcripts.intactText') }}</dt>
          <dd class="font-mono tabular-nums">
            {{ percent(intactShare.text) }}
          </dd>
        </div>
      </dl>
      <p class="mt-3 max-w-measure text-xs text-fg-muted">
        {{ $t('accuracy.transcripts.explain') }}
      </p>
    </section>

    <section
      class="mt-6 rounded-lg border border-line bg-surface p-4 sm:p-5"
      aria-labelledby="documents"
    >
      <h2
        id="documents"
        class="text-md font-semibold"
      >
        {{ $t('accuracy.documents.heading') }}
      </h2>
      <p class="mt-1 max-w-measure text-sm text-fg-muted">
        {{ $t('accuracy.documents.note', { documents: number(data.documents.count), paragraphs: number(data.documents.paragraphs) }) }}
      </p>
      <AccuracyTypeTable
        class="mt-4"
        :rows="typeRows('documents')"
        :precision="precision"
        :share="share"
      />
      <dl class="mt-4 space-y-2 text-sm">
        <div class="flex justify-between gap-4">
          <dt>{{ $t('accuracy.documents.intact') }}</dt>
          <dd class="font-mono tabular-nums">
            {{ percent(documentShare.intact) }}
          </dd>
        </div>
        <div class="flex justify-between gap-4">
          <dt>{{ $t('accuracy.documents.metadata') }}</dt>
          <dd class="font-mono tabular-nums">
            {{ percent(documentShare.metadata) }}
          </dd>
        </div>
      </dl>
      <p class="mt-3 max-w-measure text-xs text-fg-muted">
        {{ $t('accuracy.documents.explain') }}
      </p>
    </section>

    <section
      class="mt-6 rounded-lg border border-line bg-surface p-4 sm:p-5"
      aria-labelledby="warnings"
    >
      <h2
        id="warnings"
        class="text-md font-semibold"
      >
        {{ $t('accuracy.warnings.heading') }}
      </h2>
      <p class="mt-2 max-w-measure text-fg-muted">
        {{ $t('accuracy.warnings.text', { n: number(warningCount) }) }}
      </p>
      <AccuracyTypeTable
        class="mt-4"
        labels="warning.kind"
        :rows="warningRows"
        :precision="precision"
        :share="share"
      />
    </section>

    <section
      class="mt-6 rounded-lg border border-line bg-surface p-4 sm:p-5"
      aria-labelledby="gaps"
    >
      <h2
        id="gaps"
        class="text-md font-semibold"
      >
        {{ $t('accuracy.gaps.heading') }}
      </h2>
      <!-- The first gap and the last (who wrote the texts, #190) stay in view; the rest open on request. -->
      <ul class="mt-2 max-w-measure list-disc space-y-1 pl-4 text-fg-muted marker:text-line-strong">
        <li>{{ $t('accuracy.gaps.items[0]') }}</li>
        <li v-if="gapCount > 1">
          {{ $t(`accuracy.gaps.items[${gapCount - 1}]`) }}
        </li>
      </ul>
      <details
        v-if="gapCount > 2"
        class="group mt-2 max-w-measure"
      >
        <summary class="focus-ring flex cursor-pointer list-none items-center gap-2 rounded-sm text-sm font-medium [&::-webkit-details-marker]:hidden">
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            class="size-3.5 fill-none stroke-current stroke-[1.6] transition-transform duration-150 ease-out group-open:rotate-90 motion-reduce:transition-none"
          ><path d="m6 3.5 4.5 4.5L6 12.5" /></svg>
          {{ $t('accuracy.gaps.more', { n: number(gapCount - 2) }) }}
        </summary>
        <ul class="mt-2 list-disc space-y-1 pl-4 text-fg-muted marker:text-line-strong">
          <li
            v-for="index in gapCount - 2"
            :key="index"
          >
            {{ $t(`accuracy.gaps.items[${index}]`) }}
          </li>
        </ul>
      </details>
      <p class="mt-2 text-sm text-fg-muted">
        {{ $t('accuracy.gaps.mark') }}
      </p>
    </section>

    <section
      class="mt-6 rounded-lg border border-line bg-surface p-4 sm:p-5"
      aria-labelledby="speed"
    >
      <h2
        id="speed"
        class="text-md font-semibold"
      >
        {{ $t('accuracy.speed.heading') }}
      </h2>
      <p class="mt-2 max-w-measure text-fg-muted">
        {{ $t('accuracy.speed.text') }}
      </p>
    </section>

    <section
      class="mt-6 rounded-lg border border-line bg-surface p-4 sm:p-5"
      aria-labelledby="model"
    >
      <h2
        id="model"
        class="text-md font-semibold"
      >
        {{ $t('accuracy.model.heading') }}
      </h2>
      <p class="mt-2 max-w-measure text-fg-muted">
        {{ $t('accuracy.model.text', { model: data.model.original, license: data.model.license }) }}
      </p>
    </section>

    <AccuracyAnalysis
      class="mt-6 rounded-lg border border-line bg-surface p-4 sm:p-5"
      :published="analysis"
      :language="language"
    />

    <section
      class="mt-10 border-t border-line pt-6"
      aria-labelledby="method"
    >
      <h2
        id="method"
        class="text-md font-semibold"
      >
        {{ $t('accuracy.method.heading') }}
      </h2>
      <ul class="mt-2 space-y-1 text-sm">
        <li>
          <a
            :href="`${GITHUB}/docs/accuracy.md`"
            class="focus-ring rounded-sm text-accent underline-offset-4 hover:underline"
          >{{ $t('accuracy.method.docs') }}</a>
        </li>
        <li>
          <a
            :href="`${GITHUB}/data/eval`"
            class="focus-ring rounded-sm text-accent underline-offset-4 hover:underline"
          >{{ $t('accuracy.method.data') }}</a>
        </li>
      </ul>
    </section>
  </article>
</template>
