<script setup lang="ts">
// Stage 3, slice 3 (#125): exactly what will be sent, to whom, how many texts,
// the provider's terms and an estimated cost, before anything is sent. The
// preview and the download are the same payload object the analysis sends
// (core/ai/payload.ts), and the button sends exactly it (useTagging, #126).
// Afterwards only the labels found go back, to be merged into themes (#127);
// the step says so before anything is sent. When done, it leads to the
// report (#128).
import { estimate } from '~~/core/ai/cost'
import { buildPayload, payloadFileName, payloadJson } from '~~/core/ai/payload'
import { providerOf } from '~~/core/ai/providers'
import { leakedValues } from '~~/core/export/csv'

const PREVIEW = 20
const MORE = 100
const localePath = useLocalePath()
const { locale } = useI18n()
const { number } = useFormat()
const { table, review, items, revision } = useSession()
const settings = useAiSettings()
const nameScan = useNameScan()

const provider = computed(() => settings.provider.value)
const modelId = computed(() => settings.activeModel.value)
const modelName = computed(() => settings.activeModelName.value)
const providerName = computed(() => providerOf(provider.value).name)
const host = computed(() => new URL(settings.activeProvider.value?.endpoint ?? providerOf(provider.value).endpoint).host)
// Mistral may train on API data unless the account's setting is off (docs/ai-providers.md): the person confirms it before the first send.
const mistralConfirmed = ref(false)

// The payload, rebuilt whenever a decision in the review changes the cleaned texts.
const built = computed(() => {
  const current = (revision.value, review.value)
  if (!current || !items.value) return undefined
  // Only feedback and other free text: short values such as a channel or a plan
  // are not feedback, and stay in the browser for segments later.
  const texts = items.value.items.filter(item => item.display !== 'short')
  return buildPayload(texts.map(item => ({ item: item.id, text: current.cleanedItem(item.id) })), provider.value, modelId.value, locale.value === 'de' ? 'de' : 'en')
})
const payload = computed(() => built.value?.payload)
// Never expected: a value removed in the review inside the payload blocks sending.
const leaks = computed(() => (payload.value && review.value ? leakedValues(payloadJson(payload.value), review.value) : []))
const cost = computed(() => (payload.value ? estimate(payload.value) : undefined))
const money = (dollars: number) => new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: dollars < 1 ? 3 : 2 }).format(dollars)

const namesChecked = computed(() => nameScan.status.value === 'done')
const namesConfirmed = ref(false)

const tagging = useTagging()
// What is still needed before the button sends: in this order, the first one shown.
const missing = computed(() => {
  if (provider.value !== 'ollama' && !settings.key.value.trim()) return 'needKey'
  if (provider.value === 'ollama' && !settings.ollamaModel.value) return 'needOllama'
  if (provider.value === 'azure' && !settings.activeProvider.value) return 'needKey'
  if (provider.value === 'mistral' && !mistralConfirmed.value) return 'needMistral'
  if (!namesChecked.value && !namesConfirmed.value) return 'needNames'
  if (leaks.value.length > 0) return 'leak'
  return undefined
})
const busy = computed(() => ['running', 'merging', 'stopping'].includes(tagging.state.value))
const share = computed(() => (tagging.progress.value.total === 0 ? 0 : tagging.progress.value.done / tagging.progress.value.total))
const outcome = computed(() => tagging.result.value)
// Why the run stopped, and in which step: tagging the texts or merging the labels.
const stopped = computed(() => outcome.value?.stopped ?? tagging.merge.value?.stopped)
const stoppedMerging = computed(() => !outcome.value?.stopped && Boolean(tagging.merge.value?.stopped))
const themes = computed(() => tagging.themes.value)

function send() {
  if (!built.value || missing.value || busy.value) return
  void tagging.start(built.value.payload, built.value.itemOf)
}

// The texts sent, exactly as the payload holds them, in a panel on the right, opened on request (#141).
const listOpen = ref(false)
const listButton = useTemplateRef<HTMLButtonElement>('listButton')
function closeList() {
  listOpen.value = false
  nextTick(() => listButton.value?.focus())
}
const query = ref('')
const shown = ref(PREVIEW)
const matching = computed(() => {
  const texts = payload.value?.texts ?? []
  const wanted = query.value.trim().toLowerCase()
  return wanted ? texts.filter(({ text }) => text.toLowerCase().includes(wanted)) : texts
})
watch(query, () => (shown.value = PREVIEW))

function download() {
  if (!payload.value) return
  saveTextFile(payloadFileName(payload.value, new Date()), payloadJson(payload.value), 'application/json;charset=utf-8')
}
</script>

<template>
  <section
    class="mt-12 max-w-measure border-t border-line pt-8"
    aria-labelledby="consent-heading"
  >
    <h2
      id="consent-heading"
      class="text-lg font-semibold"
    >
      {{ $t('consent.heading') }}
    </h2>

    <p
      v-if="!review || !items"
      class="mt-3 text-fg-muted"
    >
      {{ $t('consent.noReview') }}
      <NuxtLink
        :to="localePath('/')"
        class="focus-ring rounded-sm text-accent underline-offset-4 hover:underline"
      >
        {{ $t('consent.openFile') }}
      </NuxtLink>
    </p>
    <p
      v-else-if="payload && payload.texts.length === 0"
      class="mt-3 text-fg-muted"
    >
      {{ $t('consent.nothing') }}
    </p>

    <template v-else-if="payload && cost">
      <p class="mt-3">
        {{ $t('consent.count', { n: number(payload.texts.length), file: table?.fileName ?? '' }, payload.texts.length) }}
      </p>
      <dl class="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[8rem_minmax(0,1fr)]">
        <dt class="text-fg-muted">
          {{ $t('consent.to') }}
        </dt>
        <dd>{{ provider === 'ollama' ? $t('consent.toValue.ollama', { model: modelName }) : $t('consent.toValue.key', { provider: providerName, model: modelName, host }) }}</dd>
        <dt class="text-fg-muted">
          {{ $t('consent.terms') }}
        </dt>
        <dd>
          {{ $t(`consent.termsValue.${provider}`) }}
          <label
            v-if="provider === 'mistral'"
            class="mt-2 flex items-start gap-2"
          >
            <input
              v-model="mistralConfirmed"
              type="checkbox"
              class="focus-ring mt-0.5 size-4 accent-fg"
            >
            <span>{{ $t('consent.mistralConfirm') }}</span>
          </label>
        </dd>
        <dt class="text-fg-muted">
          {{ $t('consent.notSent') }}
        </dt>
        <dd>{{ $t('consent.notSentValue') }}</dd>
        <dt class="text-fg-muted">
          {{ $t('consent.after') }}
        </dt>
        <dd>{{ $t('consent.afterValue') }}</dd>
        <dt class="text-fg-muted">
          {{ $t('consent.cost') }}
        </dt>
        <dd class="tabular-nums">
          <!-- Three cases: a stored price, Ollama on this computer, or a model Painfold has no price for (never "free"). -->
          {{ cost.cost
            ? $t('consent.costValue', { tokens: number(cost.inputTokens + cost.outputTokens), low: money(cost.cost.low), high: money(cost.cost.high) })
            : provider === 'ollama'
              ? $t('consent.costFree', { tokens: number(cost.inputTokens + cost.outputTokens) })
              : $t('consent.costUnknown', { tokens: number(cost.inputTokens + cost.outputTokens), provider: providerName }) }}
        </dd>
      </dl>

      <button
        ref="listButton"
        type="button"
        class="focus-ring press mt-6 rounded-sm text-sm text-accent underline-offset-4 hover:underline"
        :aria-expanded="listOpen"
        @click="listOpen = true"
      >
        {{ $t('workspace.analyze.reviewSent', { n: number(payload.texts.length) }, payload.texts.length) }}
      </button>
      <WorkspaceDrawer
        overlay
        :open="listOpen"
        focus-on-open
        :title="$t('workspace.analyze.sentTexts')"
        :sub="$t('consent.count', { n: number(payload.texts.length), file: table?.fileName ?? '' }, payload.texts.length)"
        @close="closeList"
      >
        <label
          for="consent-search"
          class="text-sm text-fg-muted"
        >{{ $t('consent.search') }}</label>
        <input
          id="consent-search"
          v-model="query"
          type="search"
          class="focus-ring mt-1 h-9 w-full rounded-md border border-line-strong bg-canvas px-2.5"
        >
        <ol
          class="mt-3 divide-y divide-line border-y border-line"
          :aria-label="$t('consent.heading')"
        >
          <li
            v-for="text in matching.slice(0, shown)"
            :key="text.id"
            class="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-3 py-2 text-sm"
          >
            <span class="font-mono text-xs text-fg-muted tabular-nums">{{ text.id }}</span>
            <span class="break-words whitespace-pre-wrap">{{ text.text }}</span>
          </li>
        </ol>
        <p
          v-if="matching.length === 0"
          class="mt-2 text-sm text-fg-muted"
        >
          {{ $t('consent.noMatch') }}
        </p>
        <div class="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <button
            v-if="shown < matching.length && shown === PREVIEW"
            type="button"
            class="focus-ring rounded-sm text-accent underline-offset-4 hover:underline"
            @click="shown = MORE"
          >
            {{ $t('consent.showAll', { n: number(matching.length) }) }}
          </button>
          <button
            v-else-if="shown < matching.length"
            type="button"
            class="focus-ring rounded-sm text-accent underline-offset-4 hover:underline"
            @click="shown += MORE"
          >
            {{ $t('consent.showMore', { n: number(Math.min(MORE, matching.length - shown)) }) }}
          </button>
          <button
            type="button"
            class="focus-ring rounded-sm text-accent underline-offset-4 hover:underline"
            @click="download"
          >
            {{ $t('consent.download') }}
          </button>
        </div>
      </WorkspaceDrawer>

      <details class="mt-6 text-sm">
        <summary class="focus-ring cursor-pointer rounded-sm text-fg-muted hover:text-fg">
          {{ $t('consent.instructions') }}
        </summary>
        <pre class="mt-2 overflow-x-auto rounded-sm bg-surface p-3 font-mono text-xs whitespace-pre-wrap">{{ payload.instructions }}</pre>
      </details>
      <details class="mt-2 text-sm">
        <summary class="focus-ring cursor-pointer rounded-sm text-fg-muted hover:text-fg">
          {{ $t('consent.mergeInstructions') }}
        </summary>
        <pre class="mt-2 overflow-x-auto rounded-sm bg-surface p-3 font-mono text-xs whitespace-pre-wrap">{{ payload.mergeInstructions }}</pre>
      </details>

      <p
        v-if="leaks.length > 0"
        role="alert"
        class="mt-6 text-sm text-danger"
      >
        {{ $t('consent.leak') }}
      </p>

      <div
        v-if="!namesChecked"
        class="mt-6 text-sm"
      >
        <p>
          {{ $t('consent.names') }}
          <NuxtLink
            :to="localePath('/review')"
            class="focus-ring rounded-sm text-accent underline-offset-4 hover:underline"
          >
            {{ $t('consent.namesCheck') }}
          </NuxtLink>
        </p>
        <label class="mt-2 flex items-start gap-2">
          <input
            v-model="namesConfirmed"
            type="checkbox"
            class="focus-ring mt-0.5 size-4 accent-fg"
          >
          {{ $t('consent.namesConfirm') }}
        </label>
      </div>

      <!-- The privacy notice next to the one button that sends (#147). -->
      <div class="mt-4">
        <button
          v-if="!busy"
          type="button"
          class="focus-ring press h-9 rounded-md bg-fg px-3.5 font-medium text-canvas disabled:opacity-50"
          :disabled="Boolean(missing)"
          :aria-describedby="missing ? 'send-note' : undefined"
          @click="send"
        >
          {{ provider !== 'ollama'
            ? $t('consent.send', { n: number(payload.texts.length), provider: providerName })
            : $t('consent.sendLocal', { n: number(payload.texts.length), model: modelName }) }}
        </button>
        <p
          v-if="missing && !busy"
          id="send-note"
          class="mt-2 text-sm text-fg-muted"
        >
          {{ $t(`analyze.run.${missing}`) }}
        </p>

        <div
          v-if="tagging.state.value !== 'idle' && !tagging.demo.value"
          class="mt-6"
          aria-labelledby="run-heading"
          role="region"
        >
          <p
            id="run-heading"
            class="font-medium"
          >
            {{ $t(tagging.state.value === 'done' ? 'analyze.run.headingDone' : 'analyze.run.heading', { n: number(tagging.progress.value.total), model: modelName }) }}
          </p>
          <div
            role="progressbar"
            :aria-label="$t('analyze.run.progressLabel')"
            aria-valuemin="0"
            :aria-valuemax="tagging.progress.value.total"
            :aria-valuenow="tagging.progress.value.done"
            class="mt-3 h-0.5 overflow-hidden rounded-full bg-line"
          >
            <div
              class="h-full origin-left bg-accent transition-transform duration-200 ease-out motion-reduce:transition-none"
              :style="{ transform: `scaleX(${share})` }"
            />
          </div>
          <p
            class="mt-2 text-sm text-fg-muted tabular-nums"
            role="status"
          >
            <template v-if="tagging.state.value === 'running'">
              {{ $t('analyze.run.count', { done: number(tagging.progress.value.done), total: number(tagging.progress.value.total) }) }}
            </template>
            <template v-else-if="tagging.state.value === 'merging'">
              {{ $t('analyze.run.merging') }}
            </template>
            <template v-else-if="tagging.state.value === 'stopping'">
              {{ $t('analyze.run.stopping') }}
            </template>
            <template v-else-if="tagging.state.value === 'stopped' && stopped === 'cancelled'">
              {{ stoppedMerging
                ? $t('analyze.run.mergeCancelled')
                : $t('analyze.run.cancelled', { done: number(tagging.progress.value.done), total: number(tagging.progress.value.total) }) }}
            </template>
            <template v-else-if="tagging.state.value === 'stopped' && stopped">
              <span class="text-danger">{{ provider !== 'ollama' ? $t(`analyze.problem.${stopped}`, { model: modelName, provider: providerName }) : $t('analyze.ollama.notFound') }}</span>
              {{ stoppedMerging
                ? $t('analyze.run.mergePaused')
                : $t('analyze.run.paused', { done: number(tagging.progress.value.done), total: number(tagging.progress.value.total) }) }}
            </template>
            <template v-else-if="tagging.state.value === 'done' && outcome">
              {{ $t('analyze.run.done', { n: number(outcome.tagged.size) }, outcome.tagged.size) }}
              <template v-if="themes">
                {{ $t('analyze.run.themes', {
                  jobs: $t('analyze.run.jobs', { n: number(themes.jobs.length) }, themes.jobs.length),
                  pains: $t('analyze.run.pains', { n: number(themes.pains.length) }, themes.pains.length),
                  gains: $t('analyze.run.gains', { n: number(themes.gains.length) }, themes.gains.length),
                }) }}
              </template>
            </template>
          </p>
          <ul
            v-if="tagging.state.value === 'done' && outcome && (outcome.droppedQuotes > 0 || outcome.failed.size > 0)"
            class="mt-1 space-y-1 text-sm text-fg-muted"
          >
            <li v-if="outcome.droppedQuotes > 0">
              {{ $t('analyze.run.droppedQuotes', { n: number(outcome.droppedQuotes) }, outcome.droppedQuotes) }}
            </li>
            <li v-if="outcome.failed.size > 0">
              {{ $t('analyze.run.notAnalysed', { n: number(outcome.failed.size) }, outcome.failed.size) }}
            </li>
          </ul>
          <div class="mt-3 flex gap-2">
            <button
              v-if="tagging.state.value === 'running' || tagging.state.value === 'merging'"
              type="button"
              class="focus-ring press h-9 rounded-md border border-line px-3.5 hover:border-line-strong"
              @click="tagging.cancel()"
            >
              {{ $t('analyze.run.cancel') }}
            </button>
            <button
              v-if="tagging.state.value === 'stopped'"
              type="button"
              class="focus-ring press h-9 rounded-md bg-fg px-3.5 font-medium text-canvas"
              @click="tagging.resume()"
            >
              {{ $t('analyze.run.resume') }}
            </button>
            <NuxtLink
              v-if="tagging.state.value === 'done' && themes"
              :to="localePath('/report')"
              class="focus-ring press inline-flex h-9 items-center rounded-md bg-fg px-3.5 font-medium text-canvas"
            >
              {{ $t('analyze.run.showReport') }}
            </NuxtLink>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>
