import type { DemoItem } from '~~/core/ai/demo'
import type { AnalysisPayload, ThemeLanguage } from '~~/core/ai/payload'
import { apiOf, providerOf, type AiRequest, type Provider } from '~~/core/ai/providers'
import { runTagging, type BatchReply, type RunResult } from '~~/core/ai/run'
import { anthropicJsonRequest, anthropicTaggingRequest, ollamaJsonRequest, ollamaTaggingRequest, openAiJsonRequest, openAiTaggingRequest, type TaggedText } from '~~/core/ai/tagging'
import { MERGE_SCHEMA, runMerge, type MergeResult } from '~~/core/ai/merge'
import { countThemes } from '~~/core/ai/themes'

// The analysis run (Stage 3, slices 4 and 5, #126, #127): sends the consent
// step's payload in batches, then merges the labels found into themes, and
// keeps the results for this visit, in memory. The themes are counted in code
// (core/ai/themes.ts); the report (slice 6, #128) reads them here.
export type TaggingState = 'idle' | 'running' | 'merging' | 'stopping' | 'stopped' | 'done'

const state = ref<TaggingState>('idle')
const progress = ref({ done: 0, total: 0 })
const result = shallowRef<RunResult>()
const merge = shallowRef<MergeResult>()
// Which item each short id stands for, from the payload that was sent.
const itemOf = shallowRef<ReadonlyMap<string, string>>(new Map())
// Every count is made here, in code, from the tags and the merged themes.
const themes = computed(() => (result.value && merge.value && !merge.value.stopped ? countThemes(result.value.tagged, merge.value.themes, itemOf.value) : undefined))
let controller: AbortController | undefined
// The payload last sent: the report names its model and texts.
const sent = shallowRef<AnalysisPayload>()
// Each item's text exactly as sent: what its quotes were checked against, so
// the report shows this text even if the review changes afterwards.
const sentText = computed(() => new Map((sent.value?.texts ?? []).map(({ id, text }) => [itemOf.value.get(id) ?? id, text])))

// The demo (#130): a stored run on the sample file, replayed here without any
// request (core/ai/demo.ts). Set while the demo is shown; a real run ends it.
/** Which stored run: the sample people clean (offered on Analyze), or the larger sample behind the start page's demo (#205). */
export type DemoWhich = 'sample' | 'large'
export type DemoInfo = { model: string, createdAt: string, language: ThemeLanguage, standIn: boolean, which: DemoWhich, items: Readonly<Record<string, DemoItem>> }
const demo = shallowRef<DemoInfo>()

export function useTagging() {
  const settings = useAiSettings()

  async function run(payload: AnalysisPayload, items: ReadonlyMap<string, string>, done?: ReadonlyMap<string, TaggedText>) {
    controller = new AbortController()
    sent.value = payload
    itemOf.value = items
    state.value = 'running'
    const outcome = await runTagging({
      payload,
      done,
      signal: controller.signal,
      onProgress: (tagged, total) => (progress.value = { done: tagged, total }),
      send: async (batch) => {
        const target = providerFor(payload)
        const api = apiOf(payload.provider)
        const request = api === 'anthropic'
          ? anthropicTaggingRequest(keyFor(payload), payload, batch)
          : api === 'openai' ? openAiTaggingRequest(target, keyFor(payload), payload, batch) : ollamaTaggingRequest(payload, batch)
        return reply(target, request)
      },
    })
    result.value = outcome
    if (outcome.stopped) state.value = 'stopped'
    else await mergeThemes(payload)
  }

  /** Merges the labels found into themes; only labels are sent. */
  async function mergeThemes(payload: AnalysisPayload) {
    if (!result.value) return
    controller = new AbortController()
    state.value = 'merging'
    const outcome = await runMerge({
      tagged: result.value.tagged,
      provider: payload.provider,
      done: merge.value?.themes,
      signal: controller.signal,
      send: async (content) => {
        const target = providerFor(payload)
        const api = apiOf(payload.provider)
        const request = api === 'anthropic'
          ? anthropicJsonRequest(keyFor(payload), payload.model, payload.mergeInstructions, content, MERGE_SCHEMA)
          : api === 'openai'
            ? openAiJsonRequest(target, keyFor(payload), payload.model, payload.mergeInstructions, content, MERGE_SCHEMA, 'merge')
            : ollamaJsonRequest(payload.model, payload.mergeInstructions, content, MERGE_SCHEMA)
        return reply(target, request)
      },
    })
    merge.value = outcome
    state.value = outcome.stopped ? 'stopped' : 'done'
  }

  /** The provider a payload goes to: Azure's endpoint comes from the settings' resource; every other one is a preset. */
  function providerFor(payload: AnalysisPayload): Provider {
    const active = settings.activeProvider.value
    if (payload.provider === 'azure' && active?.id === 'azure') return active
    return providerOf(payload.provider)
  }
  const keyFor = (payload: AnalysisPayload) => settings.keys[payload.provider].trim()
  /** Where the last payload went: the report and its export name it. */
  const sentTo = computed(() => (sent.value ? providerFor(sent.value) : undefined))

  async function reply(target: Provider, request: AiRequest): Promise<BatchReply> {
    const answer = await sendAiRequest(target, request)
    return answer.ok ? { ok: true, body: answer.body } : { ok: false, problem: answer.problem, retryAfter: answer.retryAfter }
  }

  /**
   * Shows the demo: the stored run, loaded from Painfold's own site as a lazy
   * chunk and replayed through the same checks and counting as a live run,
   * with theme names in this language. Nothing is sent.
   */
  async function loadDemo(language: ThemeLanguage, which: DemoWhich = 'sample') {
    controller?.abort()
    const [{ replayDemo }, { default: stored }] = await Promise.all([import('~~/core/ai/demo'), which === 'large' ? import('~~/data/demo/analysis-large.json') : import('~~/data/demo/analysis.json')])
    const run = stored as unknown as import('~~/core/ai/demo').DemoRun
    const replay = await replayDemo(run, language)
    sent.value = replay.payload
    itemOf.value = replay.itemOf
    result.value = replay.result
    merge.value = replay.merge
    progress.value = { done: replay.result.tagged.size, total: replay.payload.texts.length }
    demo.value = { model: run.model, createdAt: run.createdAt, language, standIn: run.standIn, which, items: run.items }
    state.value = 'done'
  }

  /** Sends the payload, as the consent step showed it. */
  function start(payload: AnalysisPayload, items: ReadonlyMap<string, string>) {
    demo.value = undefined
    result.value = undefined
    merge.value = undefined
    progress.value = { done: 0, total: payload.texts.length }
    return run(payload, items)
  }

  /** Sends only the texts not tagged yet. */
  function resume() {
    if (!sent.value || !result.value) return
    if (result.value.stopped) return run(sent.value, itemOf.value, result.value.tagged)
    return mergeThemes(sent.value)
  }

  /** No new batch starts; the requests in flight finish and their answers are kept. */
  function cancel() {
    if (state.value !== 'running' && state.value !== 'merging') return
    state.value = 'stopping'
    controller?.abort()
  }

  /** Forgets the run, for a new file or a changed review. */
  function reset() {
    controller?.abort()
    state.value = 'idle'
    demo.value = undefined
    result.value = undefined
    merge.value = undefined
    progress.value = { done: 0, total: 0 }
  }

  return { state: readonly(state), progress: readonly(progress), result, merge, themes, itemOf, sent, sentTo, sentText, demo: readonly(demo), loadDemo, start, resume, cancel, reset }
}
