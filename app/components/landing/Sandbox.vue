<script setup lang="ts">
import { detect, type Detection } from '~~/core/detect'

// The live redaction sandbox (docs/design/redesign-brief.md): an invented
// ticket the visitor can edit. The real rule-based detectors run on every
// change, here in the browser, with no request: each value found is marked
// amber, then wiped to its teal placeholder. The counts sit in a live region.
// Names and places need the model, which the full tool loads on request;
// the sandbox says so instead of pretending.
const { t, locale } = useI18n()
const { number } = useFormat()
const { sentBytes } = useNetworkLog()

const text = ref('')
const reset = () => (text.value = t('landing.app.sandbox.sample'))
watch(locale, reset, { immediate: true })

const detections = computed<Detection[]>(() => detect(text.value))
/** One placeholder per distinct value, in order of first appearance, as the review does. */
const placeholders = computed(() => {
  const byValue = new Map<string, string>()
  const perType = new Map<string, number>()
  for (const found of detections.value) {
    if (byValue.has(found.value)) continue
    const n = (perType.get(found.type) ?? 0) + 1
    perType.set(found.type, n)
    byValue.set(found.value, `[${found.type}_${n}]`)
  }
  return byValue
})
/** The text as segments: plain runs and found values. */
const segments = computed(() => {
  const parts: Array<{ text: string, found?: Detection }> = []
  let at = 0
  for (const found of detections.value) {
    if (found.start > at) parts.push({ text: text.value.slice(at, found.start) })
    parts.push({ text: found.value, found })
    at = found.end
  }
  if (at < text.value.length) parts.push({ text: text.value.slice(at) })
  return parts
})
// Each value is amber for a moment after it appears, then a placeholder; the
// change is the review's wipe. With reduced motion it is a placeholder at
// once. The first pass runs after mount, never during hydration: the server
// rendered the values amber, and the client must start from the same markup.
const cleaned = ref(new Set<string>())
let timer: ReturnType<typeof setTimeout> | undefined
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
function clean(now: Detection[]) {
  clearTimeout(timer)
  const pending = now.map(found => found.value).filter(value => !cleaned.value.has(value))
  if (pending.length === 0) return
  if (reduced()) {
    cleaned.value = new Set([...cleaned.value, ...pending])
    return
  }
  timer = setTimeout(() => (cleaned.value = new Set([...cleaned.value, ...pending])), 700)
}
watch(detections, clean)
onMounted(() => clean(detections.value))
onBeforeUnmount(() => clearTimeout(timer))
const allCleaned = computed(() => detections.value.every(found => cleaned.value.has(found.value)))
const editor = useTemplateRef<HTMLTextAreaElement>('editor')
const id = useId()
const status = computed(() => t('landing.app.sandbox.status', { values: number(placeholders.value.size), bytes: number(sentBytes.value) }, placeholders.value.size))
</script>

<template>
  <div
    role="group"
    :aria-label="$t('landing.app.sandbox.label')"
    class="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]"
  >
    <div class="min-w-0">
      <label
        :for="id"
        class="flex items-center justify-between gap-3 text-xs text-fg-muted"
      >
        <span>{{ $t('landing.app.sandbox.hint') }}</span>
        <button
          type="button"
          class="focus-ring press rounded-full border border-line px-2.5 py-0.5 text-xs hover:border-line-strong"
          @click="reset"
        >
          {{ $t('landing.app.sandbox.reset') }}
        </button>
      </label>
      <textarea
        :id="id"
        ref="editor"
        v-model="text"
        rows="4"
        spellcheck="false"
        class="focus-ring mt-2 w-full resize-y rounded-md border border-line bg-canvas px-3 py-2.5 text-base leading-7 text-fg"
      />
      <!-- The same text as the cleaned file will hold it: values found become placeholders, each revealing what it replaced. -->
      <figure
        class="mt-3 rounded-md bg-surface px-3 py-2.5 text-base leading-7"
        :data-cleaned="allCleaned ? '' : undefined"
      >
        <figcaption class="sr-only">
          {{ $t('landing.app.sandbox.cleanedLabel') }}
        </figcaption>
        <template
          v-for="(part, index) in segments"
          :key="index"
        >
          <RevealToken
            v-if="part.found && cleaned.has(part.found.value)"
            :placeholder="placeholders.get(part.found.value) ?? ''"
            :type="part.found.type"
            :original="part.found.value"
          />
          <mark
            v-else-if="part.found"
            class="rounded-sm bg-pending px-0.5 text-on-pending underline decoration-pending-line decoration-1 underline-offset-4"
          >{{ part.text }}</mark>
          <template v-else>
            {{ part.text }}
          </template>
        </template>
      </figure>
    </div>

    <div class="flex min-w-0 flex-col gap-3">
      <div class="grid grid-cols-2 gap-3">
        <div class="rounded-lg bg-pending p-4 text-on-pending">
          <p class="font-display text-3xl leading-none font-semibold tabular-nums">
            {{ number(placeholders.size) }}
          </p>
          <p class="mt-1.5 text-xs">
            {{ $t('landing.app.sandbox.found', placeholders.size) }}
          </p>
        </div>
        <div class="rounded-lg bg-accent-soft p-4 text-on-soft">
          <ClientOnly>
            <p class="font-display text-3xl leading-none font-semibold tabular-nums">
              {{ number(sentBytes) }}
            </p>
            <template #fallback>
              <p class="font-display text-3xl leading-none font-semibold tabular-nums">
                {{ number(0) }}
              </p>
            </template>
          </ClientOnly>
          <p class="mt-1.5 text-xs">
            {{ $t('landing.app.sandbox.sent', sentBytes) }}
          </p>
        </div>
      </div>
      <p
        class="sr-only"
        aria-live="polite"
      >
        {{ status }}
      </p>
      <p class="text-xs text-fg-muted">
        {{ $t('landing.app.sandbox.namesNote') }}
      </p>
    </div>
  </div>
</template>
