<script setup lang="ts">
import accuracy from '~~/data/eval/accuracy.json'
import analysisResults from '~~/data/eval/analysis/results.json'
import type { AnalysisResults } from '~~/scripts/analysis-results'
import type { AccuracyData } from '~~/scripts/eval'

// The honest numbers on the start page (docs/design.md): three figures from
// the stored evaluation results, computed the way the Accuracy page computes
// them (both languages added up), never typed. Each links to the page that
// explains how it was measured.
const data = accuracy as AccuracyData
const both = (byLang: { de: { labelled: number, found: number }, en: { labelled: number, found: number } }) => ({ labelled: byLang.de.labelled + byLang.en.labelled, found: byLang.de.found + byLang.en.found })
const sum = (all: Array<{ labelled: number, found: number }>) => all.reduce((total, counts) => ({ labelled: total.labelled + counts.labelled, found: total.found + counts.found }), { labelled: 0, found: 0 })
const per100 = (counts: { labelled: number, found: number }) => (counts.labelled === 0 ? 0 : Math.round((counts.found / counts.labelled) * 100))

const names = per100(sum(data.names.groups.map(group => both(data.names.removal[group]!))))
const hard = per100(both(data.sets['hard-cases'].any))
const published = publishedAnalysis(analysisResults as AnalysisResults)
const painsRate = addRates(ANALYSIS_LANGS.flatMap(lang => (published.runs[lang] ? [published.runs[lang]!.scores.tags.pains.recall] : [])))
const pains = painsRate.of === 0 ? undefined : Math.round((painsRate.hits / painsRate.of) * 100)

const FIGURES = [
  { key: 'names', value: names, tone: 'text-fg' },
  { key: 'hard', value: hard, tone: 'text-fg' },
  { key: 'pains', value: pains, tone: 'text-pains' },
] as const
const { number } = useFormat()
const localePath = useLocalePath()
</script>

<template>
  <section aria-labelledby="landing-figures">
    <h2
      id="landing-figures"
      class="text-xl font-semibold"
    >
      {{ $t('landing.dir.figures.heading') }}
    </h2>
    <dl class="mt-6 grid gap-8 sm:grid-cols-3">
      <div
        v-for="figure in FIGURES.filter(entry => entry.value !== undefined)"
        :key="figure.key"
        class="border-t border-line pt-4"
      >
        <dd
          class="font-display text-3xl font-semibold tabular-nums"
          :class="figure.tone"
        >
          {{ number(figure.value!) }}
        </dd>
        <dt class="mt-1 text-base text-fg-muted">
          {{ $t(`landing.dir.figures.${figure.key}`) }}
        </dt>
      </div>
    </dl>
    <NuxtLink
      :to="localePath('/accuracy')"
      class="focus-ring mt-6 inline-block rounded-sm text-sm text-accent underline decoration-1 underline-offset-4 hover:decoration-2"
    >
      {{ $t('landing.dir.figures.link') }}
    </NuxtLink>
  </section>
</template>
