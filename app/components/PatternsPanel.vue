<script setup lang="ts">
// Company identifiers (#287): patterns the user writes for customer numbers,
// contract IDs and the like, on the import step above the name model card.
// Each pattern shows how often it matches the first texts of the file, so a
// typo shows at once; the whole file is checked by the worker when the review starts.
import { compilePattern, type CustomPattern, MAX_PATTERN_LENGTH, MAX_PATTERN_NAME_LENGTH, type PatternProblem } from '~~/core/detect/custom'
import { textItems } from '~~/core/items/table'
import { detectableItems } from '~~/core/items/transcript'

const SAMPLE = 200
const EXAMPLES = 3

const { t } = useI18n()
const { number } = useFormat()
const session = useSession()
const { patterns, remember, problems, add, remove } = usePatterns()

/** The first texts of the file, as the detectors will see them. */
const texts = computed(() => {
  const set = session.itemsToCheck()
  return set ? textItems(detectableItems(set)).slice(0, SAMPLE).map(item => item.text) : []
})

/** How often a pattern matches the first texts, with a few of the values it found. */
function matches(pattern: CustomPattern): { count: number, examples: string[] } {
  const compiled = compilePattern(pattern)
  if (!compiled.ok) return { count: 0, examples: [] }
  let count = 0
  const examples = new Set<string>()
  for (const text of texts.value) {
    for (const match of text.matchAll(compiled.regex)) {
      if (match[0].length === 0) continue
      count++
      if (examples.size < EXAMPLES) examples.add(match[0])
    }
  }
  return { count, examples: [...examples] }
}

/** A problem is shown once the person has started writing the pattern; a fresh, empty line is not red. */
function shownProblem(pattern: CustomPattern, problem: PatternProblem | undefined): PatternProblem | undefined {
  if (!problem) return undefined
  if (problem === 'name-missing') return pattern.source.trim() ? problem : undefined
  if (problem === 'empty') return pattern.name.trim() ? problem : undefined
  return problem
}

function addPattern() {
  const pattern = add()
  nextTick(() => document.getElementById(`pattern-name-${pattern.id}`)?.focus())
}
</script>

<template>
  <details
    class="group"
    :open="patterns.length > 0 ? true : undefined"
  >
    <summary class="focus-ring inline-flex cursor-pointer list-none items-center gap-2 rounded-sm text-sm font-medium [&::-webkit-details-marker]:hidden">
      <svg
        viewBox="0 0 16 16"
        aria-hidden="true"
        class="size-3.5 fill-none stroke-current stroke-[1.6] text-fg-muted group-open:rotate-90"
      >
        <path d="M6 3.5 10.5 8 6 12.5" />
      </svg>
      {{ $t('patterns.heading') }}
      <span class="font-normal text-fg-muted tabular-nums">{{ $t('patterns.count', { n: number(patterns.length) }, patterns.length) }}</span>
    </summary>
    <p class="mt-2 max-w-prose text-sm text-fg-muted">
      {{ $t('patterns.intro') }}
    </p>

    <ul
      v-if="patterns.length > 0"
      class="mt-4 space-y-4"
    >
      <li
        v-for="(pattern, index) in patterns"
        :key="pattern.id"
      >
        <div class="grid gap-x-3 gap-y-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto_auto] sm:items-end">
          <label class="block text-sm">
            <span class="text-fg-muted">{{ $t('patterns.name') }}</span>
            <input
              :id="`pattern-name-${pattern.id}`"
              v-model="pattern.name"
              type="text"
              :maxlength="MAX_PATTERN_NAME_LENGTH"
              :placeholder="$t('patterns.namePlaceholder')"
              autocomplete="off"
              class="focus-ring mt-1 h-9 w-full rounded-md border border-line-strong bg-canvas px-2.5"
            >
          </label>
          <label class="block text-sm">
            <span class="text-fg-muted">{{ $t('patterns.pattern') }}</span>
            <input
              v-model="pattern.source"
              type="text"
              :maxlength="MAX_PATTERN_LENGTH + 1"
              :placeholder="$t('patterns.patternPlaceholder')"
              autocomplete="off"
              spellcheck="false"
              class="focus-ring mt-1 h-9 w-full rounded-md border border-line-strong bg-canvas px-2.5 font-mono"
            >
          </label>
          <div class="text-sm">
            <label
              :for="`pattern-kind-${pattern.id}`"
              class="text-fg-muted"
            >{{ $t('patterns.form') }}</label>
            <select
              :id="`pattern-kind-${pattern.id}`"
              v-model="pattern.kind"
              class="focus-ring mt-1 block h-9 rounded-md border border-line-strong bg-canvas px-2"
            >
              <option value="simple">
                {{ $t('patterns.forms.simple') }}
              </option>
              <option value="regex">
                {{ $t('patterns.forms.regex') }}
              </option>
            </select>
          </div>
          <button
            type="button"
            class="press focus-ring h-9 rounded-md px-2 text-sm text-fg-muted hover:text-fg"
            :aria-label="$t('patterns.removeNamed', { name: pattern.name.trim() || t('patterns.namePlaceholder') })"
            @click="remove(pattern.id)"
          >
            {{ $t('patterns.remove') }}
          </button>
        </div>
        <p
          v-if="shownProblem(pattern, problems[index])"
          class="mt-1.5 text-sm text-danger"
        >
          {{ $t(`patterns.problems.${shownProblem(pattern, problems[index])}`) }}
        </p>
        <p
          v-else-if="problems[index] === undefined"
          class="mt-1.5 text-sm tabular-nums"
          :class="matches(pattern).count > 0 ? 'text-pending' : 'text-fg-muted'"
          aria-live="polite"
        >
          {{ $t('patterns.found', { n: number(texts.length), count: number(matches(pattern).count) }, matches(pattern).count) }}
          <span
            v-if="matches(pattern).examples.length > 0"
            class="font-mono text-fg-muted"
          >{{ matches(pattern).examples.join(', ') }}</span>
        </p>
      </li>
    </ul>

    <p class="mt-3 max-w-prose text-sm text-fg-muted">
      {{ $t('patterns.hint') }}
    </p>
    <div class="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
      <button
        type="button"
        class="press focus-ring h-9 rounded-md border border-line-strong px-3 text-sm font-medium hover:bg-surface"
        @click="addPattern"
      >
        {{ $t('patterns.add') }}
      </button>
      <div
        v-if="patterns.length > 0"
        class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm"
      >
        <input
          id="patterns-remember"
          v-model="remember"
          type="checkbox"
          class="focus-ring size-4 accent-fg"
        >
        <label for="patterns-remember">{{ $t('patterns.remember') }}</label>
        <span class="text-fg-muted">{{ $t('patterns.rememberNote') }}</span>
      </div>
    </div>
  </details>
</template>
