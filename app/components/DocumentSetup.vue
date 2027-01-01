<script setup lang="ts">
// The import step for a document (#88): the file, its pages and paragraphs,
// and what it carries besides its text, which is left out of the cleaned file
// and listed in the cleaning report. Nothing to choose: every paragraph is
// checked. The same card and sticky bar as the other import steps.
import type { ReadDocument } from '~~/core/import'

defineProps<{ detecting: boolean, failed: boolean, backToReview: boolean, progress?: { done: number, total: number } }>()
const emit = defineEmits<{ find: [], chooseAnother: [] }>()
const { t } = useI18n()
const { number, list } = useFormat()
const session = useSession()
const { document, unitCount } = session
const pages = computed(() => document.value?.document.pages ?? Math.max(1, ...(document.value?.document.paragraphs.map(paragraph => paragraph.page) ?? [1])))
const paragraphsText = computed(() => t('file.paragraphs', { n: number(unitCount.value) }, unitCount.value))
/** The metadata kinds with something in them, as sentences: never the values. */
const carried = computed(() => metadataLines(document.value?.document, t, number, list))
const heading = useTemplateRef<HTMLElement>('heading')
onMounted(() => heading.value?.focus())

export type MetadataLine = string
function metadataLines(read: ReadDocument | undefined, translate: typeof t, format: typeof number, join: typeof list): MetadataLine[] {
  if (!read) return []
  const { metadata } = read
  const lines: string[] = []
  if (metadata.properties.length > 0) lines.push(translate('document.carried.properties', { names: join(metadata.properties.map(name => translate(`document.properties.${name}`))) }))
  if (metadata.comments > 0) lines.push(translate('document.carried.comments', { n: format(metadata.comments) }, metadata.comments))
  const changes = metadata.trackedChanges.insertions + metadata.trackedChanges.deletions
  if (changes > 0) lines.push(translate('document.carried.changes', { n: format(changes), insertions: format(metadata.trackedChanges.insertions), deletions: format(metadata.trackedChanges.deletions) }, changes))
  if (metadata.headersFooters > 0) lines.push(translate('document.carried.headersFooters', { n: format(metadata.headersFooters) }, metadata.headersFooters))
  if (metadata.images > 0) lines.push(translate('document.carried.images', { n: format(metadata.images) }, metadata.images))
  if (metadata.formFields) lines.push(translate('document.carried.formFields', { n: format(metadata.formFields) }, metadata.formFields))
  if (metadata.attachments) lines.push(translate('document.carried.attachments', { n: format(metadata.attachments) }, metadata.attachments))
  if (metadata.emptyPages) lines.push(translate('document.carried.emptyPages', { n: format(metadata.emptyPages) }, metadata.emptyPages))
  if (read.format === 'pdf') lines.push(translate('document.carried.pdf'))
  return lines
}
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
            <MiddleTruncate :text="document?.name ?? ''" />
          </p>
          <dl class="mt-2 space-y-1 text-sm">
            <div class="flex justify-between gap-2">
              <dt class="text-fg-muted">
                {{ $t('file.paragraphsLabel') }}
              </dt>
              <dd class="font-mono tabular-nums">
                {{ number(unitCount) }}
              </dd>
            </div>
            <div class="flex justify-between gap-2">
              <dt class="text-fg-muted">
                {{ $t('file.pagesLabel') }}
              </dt>
              <dd class="font-mono tabular-nums">
                {{ number(pages) }}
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
          {{ $t('document.heading') }}
        </h1>
        <p class="mt-2 text-sm text-fg-muted">
          {{ $t('document.help', { paragraphs: paragraphsText, pages: number(pages) }, pages) }}
        </p>
      </div>

      <section
        class="mt-8 max-w-measure rounded-lg border border-line bg-surface p-5"
        aria-labelledby="carried-heading"
      >
        <h2
          id="carried-heading"
          class="text-sm font-medium"
        >
          {{ $t('document.carried.heading') }}
        </h2>
        <p
          v-if="carried.length === 0"
          class="mt-2 text-sm text-fg-muted"
        >
          {{ $t('document.carried.none') }}
        </p>
        <template v-else>
          <ul class="mt-2 space-y-1 text-sm">
            <li
              v-for="line in carried"
              :key="line"
            >
              {{ line }}
            </li>
          </ul>
          <p class="mt-3 text-sm text-fg-muted">
            {{ $t('document.carried.note') }}
          </p>
        </template>
        <p
          v-if="document?.document.format === 'pdf'"
          class="mt-3 text-sm text-fg-muted"
        >
          {{ $t('document.pdfHeaders') }}
        </p>
      </section>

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
            {{ $t('document.summary', { paragraphs: paragraphsText }) }}
          </p>
          <button
            type="button"
            class="press focus-ring h-10 rounded-md bg-fg px-4 font-medium text-canvas hover:opacity-90 disabled:opacity-50 max-sm:w-full"
            :disabled="detecting"
            @click="emit('find')"
          >
            {{ backToReview ? $t('find.continue') : $t('find.paragraphsButton', { n: number(unitCount) }, unitCount) }}
          </button>
        </div>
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
