<script setup lang="ts">
// The import step for a transcript (#87): the file, its turns and speakers,
// and one choice: whether the speaker labels become placeholders or stay.
// The same card and sticky bar as the column step, without columns.
import { speakersOf } from '~~/core/import'
import { formatTime } from '~~/core/export/transcript'

defineProps<{ detecting: boolean, failed: boolean, backToReview: boolean, changed: boolean, progress?: { done: number, total: number } }>()
const emit = defineEmits<{ find: [], chooseAnother: [] }>()
const { t } = useI18n()
const { number } = useFormat()
const session = useSession()
const { transcript, speakers, unitCount } = session
const speakerList = computed(() => (transcript.value ? speakersOf(transcript.value.transcript) : []))
const duration = computed(() => {
  const ends = transcript.value?.transcript.turns.flatMap(turn => (turn.end ?? turn.start) === undefined ? [] : [turn.end ?? turn.start!]) ?? []
  return ends.length > 0 ? formatTime(Math.max(...ends)) : undefined
})
const turnsText = computed(() => t('file.turns', { n: number(unitCount.value) }, unitCount.value))
const heading = useTemplateRef<HTMLElement>('heading')
onMounted(() => heading.value?.focus())
</script>

<template>
  <WorkspaceBody :sidebar-label="$t('workspace.importSidebar')">
    <template #sidebar>
      <WorkspaceSidebar current="import">
        <section aria-labelledby="sidebar-file">
          <h2
            id="sidebar-file"
            class="px-2 text-[11px] font-medium tracking-wide text-fg-muted"
          >
            {{ $t('file.heading') }}
          </h2>
          <p class="mt-1.5 flex min-w-0 text-sm">
            <MiddleTruncate :text="transcript?.name ?? ''" />
          </p>
          <dl class="mt-2 space-y-1 text-sm">
            <div class="flex justify-between gap-2">
              <dt class="text-fg-muted">
                {{ $t('file.turnsLabel') }}
              </dt>
              <dd class="font-mono tabular-nums">
                {{ number(unitCount) }}
              </dd>
            </div>
            <div class="flex justify-between gap-2">
              <dt class="text-fg-muted">
                {{ $t('file.speakersLabel') }}
              </dt>
              <dd class="font-mono tabular-nums">
                {{ number(speakerList.length) }}
              </dd>
            </div>
            <div
              v-if="duration"
              class="flex justify-between gap-2"
            >
              <dt class="text-fg-muted">
                {{ $t('file.durationLabel') }}
              </dt>
              <dd class="font-mono tabular-nums">
                {{ duration }}
              </dd>
            </div>
          </dl>
          <button
            type="button"
            class="press focus-ring mt-2 rounded-sm text-sm text-accent underline-offset-4 hover:underline"
            @click="emit('chooseAnother')"
          >
            {{ $t('file.chooseAnother') }}
          </button>
        </section>
      </WorkspaceSidebar>
    </template>

    <div class="flex flex-1 flex-col px-4 pt-6 sm:px-6 lg:pt-8">
      <div class="max-w-measure">
        <h1
          ref="heading"
          tabindex="-1"
          class="text-xl font-semibold outline-none"
        >
          {{ $t('transcript.heading') }}
        </h1>
        <p class="mt-2 text-sm text-fg-muted">
          {{ $t('transcript.help', { turns: turnsText }) }}
        </p>
      </div>

      <fieldset class="mt-8 max-w-measure rounded-lg border border-line bg-surface p-5">
        <legend class="px-1 text-sm font-medium">
          {{ $t('transcript.speakers.label') }}
        </legend>
        <p
          v-if="speakerList.length === 0"
          class="text-sm text-fg-muted"
        >
          {{ $t('transcript.speakers.none') }}
        </p>
        <template v-else>
          <p class="text-sm text-fg-muted">
            {{ $t('transcript.speakers.found', { n: number(speakerList.length) }, speakerList.length) }}
          </p>
          <div class="mt-3 space-y-3">
            <label
              v-for="option in (['replace', 'keep'] as const)"
              :key="option"
              class="flex cursor-pointer gap-3 rounded-md border p-3"
              :class="speakers === option ? 'border-accent bg-tint' : 'border-line hover:border-line-strong'"
            >
              <input
                v-model="speakers"
                type="radio"
                name="speakers"
                :value="option"
                class="focus-ring mt-0.5 size-4 shrink-0 accent-accent"
              >
              <span>
                <span class="block text-sm font-medium">{{ $t(`transcript.speakers.${option}`) }}</span>
                <span class="mt-0.5 block text-sm text-fg-muted">{{ $t(`transcript.speakers.${option}Note`) }}</span>
              </span>
            </label>
          </div>
        </template>
      </fieldset>

      <PatternsPanel class="mt-10" />
      <NameModelDownload class="mt-10" />

      <div
        class="sticky bottom-0 z-10 mt-8 border-t border-line bg-canvas py-4"
        data-toast-avoid
      >
        <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p
            class="text-sm text-fg-muted tabular-nums"
            aria-live="polite"
          >
            {{ $t('transcript.summary', { turns: turnsText, speakers: number(speakerList.length) }, speakerList.length) }}
          </p>
          <button
            type="button"
            class="press focus-ring h-10 rounded-md bg-fg px-4 font-medium text-canvas hover:opacity-90 disabled:opacity-50 max-sm:w-full"
            :disabled="detecting"
            @click="emit('find')"
          >
            {{ backToReview ? $t('find.continue') : $t('find.turnsButton', { n: number(unitCount) }, unitCount) }}
          </button>
        </div>
        <p
          v-if="changed"
          class="mt-3 text-sm text-fg-muted"
        >
          {{ $t('transcript.changed') }}
        </p>
        <DetectionProgress
          v-if="progress"
          class="mt-3"
          :done="progress.done"
          :total="progress.total"
        />
        <p
          v-if="failed"
          role="alert"
          class="mt-3 text-sm text-danger"
        >
          {{ $t('find.failed') }}
        </p>
      </div>
    </div>
  </WorkspaceBody>
</template>
