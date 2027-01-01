<script setup lang="ts">
import { removedByKind, reportFileName } from '~~/core/export/csv'
import type { PiiType } from '~~/core/pii-types'
import { cleaningReport, reportTimestamp } from '~~/core/export/report'
import { NAME_MODEL } from '~~/deploy/model'

definePageMeta({
  // Downloading the cleaned file is part of the Review step (#142), in the workspace (#141).
  step: 2,
  workspace: true,
  // Below 768 px the layout shows SmallScreenNotice instead, also from a direct link (#139).
  working: true,
  needsReview: true,
  middleware: () => {
    // While the app takes over a served page, the layout decides once it is mounted.
    if (import.meta.client && !useNuxtApp().isHydrating && !useSession().review.value && !useSmallScreen().narrow.value) return navigateTo(useLocalePath()('/'))
  },
})

const { t } = useI18n()
const localePath = useLocalePath()
const { number } = useFormat()
const session = useSession()
const { table, transcript, document, speakers, open, fileName: originalName, unitCount, unitKind, roles, review, revision } = session
const { list } = useFormat()
// A document's metadata (#88), left out of the cleaned file: the kinds and counts for the summary and the report, never the values.
const metadataLines = computed(() => {
  const metadata = document.value?.document.metadata
  if (!metadata) return []
  const lines: string[] = []
  if (metadata.properties.length > 0) lines.push(t('download.metadata.properties', { names: list(metadata.properties.map(name => t(`document.properties.${name}`))) }))
  if (metadata.comments > 0) lines.push(t('download.metadata.comments', { n: number(metadata.comments) }, metadata.comments))
  const changes = metadata.trackedChanges.insertions + metadata.trackedChanges.deletions
  if (changes > 0) lines.push(t('download.metadata.changes', { n: number(changes), insertions: number(metadata.trackedChanges.insertions), deletions: number(metadata.trackedChanges.deletions) }, changes))
  if (metadata.headersFooters > 0) lines.push(t('download.metadata.headersFooters', { n: number(metadata.headersFooters) }, metadata.headersFooters))
  if (metadata.images > 0) lines.push(t('download.metadata.images', { n: number(metadata.images) }, metadata.images))
  if (metadata.formFields) lines.push(t('download.metadata.formFields', { n: number(metadata.formFields) }, metadata.formFields))
  if (metadata.attachments) lines.push(t('download.metadata.attachments', { n: number(metadata.attachments) }, metadata.attachments))
  if (metadata.emptyPages) lines.push(t('download.metadata.emptyPages', { n: number(metadata.emptyPages) }, metadata.emptyPages))
  if (document.value?.document.format === 'pdf') lines.push(t('download.metadata.pdf'))
  return lines
})

const { fileName, documentFormat, download } = useCleanedFile()
// A transcript's replaced speaker labels, by distinct label, for the summary and the report (#87).
const speakersReplaced = computed(() => (revision.value, transcript.value && speakers.value === 'replace' && review.value ? new Set(review.value.findings.filter(finding => finding.item.startsWith('speaker:') && review.value!.decisionFor(finding.key) !== 'keep').map(finding => finding.value)).size : 0))
// Largest first, in the summary and in the cleaning report.
const removed = computed(() => (revision.value, review.value ? removedByKind(review.value) : []))
/** A kind's name: a custom pattern's own name, else the type's word. */
const kindName = (kind: { type: PiiType, label?: string }) => kind.label ?? t(`typeMany.${kind.type}`)
const notReviewed = computed(() => (revision.value, review.value?.counts().left ?? 0))
const kept = computed(() => (revision.value, review.value?.findings.filter(finding => review.value?.decisionFor(finding.key) === 'keep').length ?? 0))
// Warnings for text that could identify someone: kept unless the reviewer removed them.
const warnings = computed(() => (revision.value, review.value?.warningCounts() ?? { total: 0, removed: 0, dismissed: 0, open: 0 }))
const warningsNote = computed(() => warnings.value.total > 0
  ? t('warning.summary', { removed: number(warnings.value.removed), kept: number(warnings.value.total - warnings.value.removed) })
  : undefined)
const dropped = computed(() => table.value?.columns.filter((_, index) => roles.value[index] === 'drop') ?? [])
const unchecked = computed(() => table.value?.columns.filter((_, index) => roles.value[index] === 'keep') ?? [])

const { version } = useRuntimeConfig().public

// Whether names and places were checked, for the summary and the cleaning report.
// The download waits while they are still being checked (see the review).
const nameScan = useNameScan()
const checkingNames = nameScan.busy
const namesChecked = computed(() => nameScan.status.value === 'done' || (nameScan.status.value === 'skipped' && nameScan.done.value > 0))
const namesNote = computed(() => {
  const { status, done, total } = nameScan
  if (status.value === 'done') return t('download.names.checked')
  if (status.value === 'skipped') return done.value > 0 ? t('download.names.partly', { done: number(done.value), total: number(total.value) }) : t('download.names.skipped')
  if (status.value === 'failed') return t('download.names.failed')
  return t('download.names.notChecked')
})

function downloadReport() {
  if (!open.value) return
  const notes = [
    namesNote.value,
    ...(notReviewed.value > 0 ? [t('download.notReviewed', { n: number(notReviewed.value) }, notReviewed.value)] : []),
    ...(kept.value > 0 ? [t('download.kept', { n: number(kept.value) }, kept.value)] : []),
    ...(warningsNote.value ? [warningsNote.value] : []),
    ...(speakersReplaced.value > 0 ? [t('download.speakers', { n: number(speakersReplaced.value) }, speakersReplaced.value)] : []),
    ...metadataLines.value,
    ...(dropped.value.length > 0 ? [t('download.dropped', { columns: dropped.value.join(', ') })] : []),
    ...(unchecked.value.length > 0 ? [t('download.unchecked', { columns: unchecked.value.join(', ') })] : []),
  ]
  const report = cleaningReport({
    title: t('report.title'),
    details: [
      [t('report.original'), originalName.value],
      [t('report.cleaned'), fileName.value],
      [t(({ row: 'report.rows', turn: 'report.turns', paragraph: 'report.paragraphs' } as const)[unitKind.value]), number(unitCount.value)],
      [t('report.date'), reportTimestamp(new Date())],
      [t('report.version'), String(version)],
      ...(namesChecked.value ? [[t('report.nameModel'), `${NAME_MODEL.original} (${NAME_MODEL.license})`] as [string, string]] : []),
    ],
    removedHeading: t('report.removedHeading'),
    removed: removed.value.map(kind => [kindName(kind), number(kind.count)]),
    nothingRemoved: t('report.nothingRemoved'),
    notes,
    limitsHeading: t('report.limitsHeading'),
    limits: t('review.limits'),
  })
  saveTextFile(reportFileName(originalName.value), report, 'text/plain;charset=utf-8')
}
</script>

<template>
  <WorkspaceBody
    v-if="open && review"
    :sidebar-label="$t('workspace.download.sidebar')"
  >
    <template #sidebar>
      <WorkspaceSidebar current="review">
        <section aria-labelledby="download-file">
          <h2
            id="download-file"
            class="text-sm font-medium"
          >
            {{ $t('file.heading') }}
          </h2>
          <p class="mt-1.5 flex min-w-0 text-sm">
            <MiddleTruncate :text="originalName" />
          </p>
          <dl class="mt-2 space-y-1 text-sm">
            <div class="flex justify-between gap-2">
              <dt class="text-fg-muted">
                {{ $t(({ row: 'file.rowsLabel', turn: 'file.turnsLabel', paragraph: 'file.paragraphsLabel' } as const)[unitKind]) }}
              </dt>
              <dd class="font-mono tabular-nums">
                {{ number(unitCount) }}
              </dd>
            </div>
          </dl>
          <NuxtLink
            :to="localePath('/review')"
            class="focus-ring mt-2 inline-block rounded-sm text-sm text-accent underline-offset-4 hover:underline"
          >
            {{ $t('download.back') }}
          </NuxtLink>
        </section>

        <div class="space-y-2 border-line text-sm text-fg-muted md:col-span-2 lg:mt-auto lg:border-t lg:pt-4">
          <p>{{ $t('download.reportExplain') }}</p>
          <p>{{ $t('download.mapStays') }}</p>
          <p>{{ $t('review.limits') }}</p>
        </div>
      </WorkspaceSidebar>
    </template>

    <div class="max-w-2xl px-4 pt-6 pb-16 sm:px-6 lg:pt-8">
      <h1 class="text-xl font-semibold">
        {{ $t('download.heading') }}
      </h1>

      <template v-if="checkingNames">
        <NameModelDownload
          compact
          class="mt-6"
        />
        <NameScanStatus class="mt-6" />
        <p
          id="download-waits"
          class="mt-1 text-sm text-fg-muted"
        >
          {{ $t('nameScan.downloadWaits') }}
        </p>
      </template>
      <div class="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          class="focus-ring press flex h-10 max-w-full min-w-0 items-center rounded-md bg-fg px-4 font-medium whitespace-pre text-canvas disabled:pointer-events-none disabled:opacity-50"
          :aria-label="$t('download.button', { name: fileName })"
          :aria-describedby="checkingNames ? 'download-waits' : undefined"
          :disabled="checkingNames"
          @click="download()"
        >
          <i18n-t
            keypath="download.button"
            scope="global"
          >
            <template #name>
              <MiddleTruncate :text="fileName" />
            </template>
          </i18n-t>
        </button>
        <!-- A document also downloads as the other one of PDF and plain text. -->
        <button
          v-if="document"
          type="button"
          class="focus-ring press h-10 rounded-md border border-line px-4 hover:border-line-strong disabled:pointer-events-none disabled:opacity-50"
          :disabled="checkingNames"
          @click="download(documentFormat === 'pdf' ? 'txt' : 'pdf')"
        >
          {{ documentFormat === 'pdf' ? $t('download.text') : $t('download.pdf') }}
        </button>
        <button
          v-if="transcript || document"
          type="button"
          class="focus-ring press h-10 rounded-md border border-line px-4 hover:border-line-strong disabled:pointer-events-none disabled:opacity-50"
          :disabled="checkingNames"
          @click="download('md')"
        >
          {{ $t('download.markdown') }}
        </button>
        <button
          type="button"
          class="focus-ring press h-10 rounded-md border border-line px-4 hover:border-line-strong disabled:pointer-events-none disabled:opacity-50"
          :disabled="checkingNames"
          @click="downloadReport"
        >
          {{ $t('download.reportButton') }}
        </button>
      </div>
      <p
        v-if="document"
        class="mt-3 text-sm text-fg-muted"
      >
        {{ $t('download.pdfNote') }}
      </p>

      <section
        class="mt-10"
        aria-labelledby="removed-heading"
      >
        <h2
          id="removed-heading"
          class="text-sm font-medium"
        >
          {{ $t('download.removed') }}
        </h2>
        <dl
          v-if="removed.length > 0"
          class="mt-2 divide-y divide-line border-y border-line"
        >
          <div
            v-for="kind in removed"
            :key="kind.label ? `${kind.type}:${kind.label}` : kind.type"
            class="flex justify-between gap-6 py-2"
          >
            <dt>{{ kindName(kind) }}</dt>
            <dd class="font-mono tabular-nums">
              {{ number(kind.count) }}
            </dd>
          </div>
        </dl>
        <p
          v-else
          class="mt-2 text-fg-muted"
        >
          {{ $t('download.nothingRemoved') }}
        </p>
        <ul class="mt-3 space-y-1 text-sm text-fg-muted">
          <li v-if="!checkingNames">
            {{ namesNote }}
          </li>
          <li v-if="notReviewed > 0">
            {{ $t('download.notReviewed', { n: number(notReviewed) }, notReviewed) }}
          </li>
          <li v-if="kept > 0">
            {{ $t('download.kept', { n: number(kept) }, kept) }}
          </li>
          <li v-if="speakersReplaced > 0">
            {{ $t('download.speakers', { n: number(speakersReplaced) }, speakersReplaced) }}
          </li>
          <li
            v-for="line in metadataLines"
            :key="line"
          >
            {{ line }}
          </li>
          <li v-if="warningsNote">
            {{ warningsNote }}
          </li>
          <li v-if="dropped.length > 0">
            {{ $t('download.dropped', { columns: dropped.join(', ') }) }}
          </li>
          <li v-if="unchecked.length > 0">
            {{ $t('download.unchecked', { columns: unchecked.join(', ') }) }}
          </li>
        </ul>
      </section>

      <section
        class="mt-10 border-t border-line pt-6"
        aria-labelledby="next-heading"
      >
        <h2
          id="next-heading"
          class="font-medium"
        >
          {{ $t('download.next.title') }}
        </h2>
        <p class="mt-1 text-fg-muted">
          {{ $t('download.next.body') }}
        </p>
        <NuxtLink
          :to="localePath('/analyze')"
          class="focus-ring press mt-3 inline-flex h-9 items-center rounded-md bg-fg px-3.5 font-medium text-canvas"
        >
          {{ $t('download.next.link') }}
        </NuxtLink>
      </section>
    </div>
  </WorkspaceBody>
</template>
