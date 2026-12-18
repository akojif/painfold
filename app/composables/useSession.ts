import type { ColumnRole, RoleSuggestion } from '~~/core/columns/roles'
import { guessFeedbackColumn, suggestRoles } from '~~/core/columns/roles'
import type { ItemDetections } from '~~/core/detect/items'
import { itemsFromTable, sheetIndexOf } from '~~/core/items/table'
import { itemsFromTranscript, type SpeakerRole } from '~~/core/items/transcript'
import { itemsFromDocument } from '~~/core/items/document'
import { placeOf, type Item, type ItemSet, type Place } from '~~/core/items/types'
import type { ImportedTable, ReadDocument, Transcript } from '~~/core/import'
import { Review } from '~~/core/review/review'

// The file being cleaned and every decision about it. It lives only in this
// tab's memory: nothing is written to storage, and closing the tab clears it.
// Rows and the review sit in shallowRefs so a large file is never made reactive
// cell by cell; `revision` changes whenever the review does.
const table = shallowRef<ImportedTable>()
// A transcript (#87) instead of a table: its turns, and what happens to the speaker labels.
const transcript = shallowRef<{ name: string, transcript: Transcript }>()
const speakers = ref<SpeakerRole>('replace')
// A document (#88): its paragraphs and what it carried besides its text.
const document = shallowRef<{ name: string, document: ReadDocument }>()
const isSample = ref(false)
const suggestions = shallowRef<RoleSuggestion[]>([])
const roles = ref<ColumnRole[]>([])
const feedbackColumn = ref<number>()
const review = shallowRef<Review>()
// The feedback items the review was started with (core/items/): the checked cells.
const items = shallowRef<ItemSet>()
const revision = ref(0)
// The column choices as suggested when the file was opened, as they were when
// the review started, and the state of the review when the cleaned file was
// last downloaded: together they say whether there is work to lose.
const suggestedChoices = ref('')
const reviewedChoices = ref('')
const downloadedAt = ref<{ revision: number, choices: string }>()

// Each unit's place ("Row 17"), items and kept values, for the review screen
// and the report, and each item by its id. Built once for all callers.
const unitIndex = computed(() => {
  const places = new Map<string, Place>()
  const byUnit = new Map<string, Item[]>()
  const attributes = new Map<string, Record<string, string>>()
  const byId = new Map<string, Item>()
  for (const unit of items.value?.units ?? []) {
    places.set(unit.id, placeOf(unit.source))
    byUnit.set(unit.id, [])
    attributes.set(unit.id, unit.attributes)
  }
  for (const item of items.value?.items ?? []) {
    byUnit.get(item.unit)?.push(item)
    byId.set(item.id, item)
  }
  return { places, byUnit, attributes, byId }
})

export function useSession() {
  const choices = computed(() => JSON.stringify([roles.value, feedbackColumn.value, speakers.value]))
  /** Whether a file is open: a table or a transcript. */
  const open = computed(() => Boolean(table.value) || Boolean(transcript.value) || Boolean(document.value))
  const fileName = computed(() => table.value?.fileName ?? transcript.value?.name ?? document.value?.name ?? '')
  /** How many units the file has: rows of a table, turns of a transcript, paragraphs of a document. */
  const unitCount = computed(() => table.value?.rows.length ?? transcript.value?.transcript.turns.length ?? document.value?.document.paragraphs.length ?? 0)
  /** What a unit is, for the interface's words. */
  const unitKind = computed<'row' | 'turn' | 'paragraph'>(() => (transcript.value ? 'turn' : document.value ? 'paragraph' : 'row'))

  function load(imported: ImportedTable, sample = false) {
    transcript.value = undefined
    document.value = undefined
    table.value = imported
    isSample.value = sample
    suggestions.value = suggestRoles(imported)
    roles.value = suggestions.value.map(suggestion => suggestion.role)
    feedbackColumn.value = undefined
    review.value = undefined
    items.value = undefined
    downloadedAt.value = undefined
    setFeedbackColumn(guessFeedbackColumn(imported))
    suggestedChoices.value = choices.value
  }

  function loadDocument(name: string, read: ReadDocument) {
    table.value = undefined
    transcript.value = undefined
    document.value = { name, document: read }
    isSample.value = false
    suggestions.value = []
    roles.value = []
    feedbackColumn.value = undefined
    review.value = undefined
    items.value = undefined
    downloadedAt.value = undefined
    suggestedChoices.value = choices.value
  }

  function loadTranscript(name: string, read: Transcript) {
    table.value = undefined
    document.value = undefined
    transcript.value = { name, transcript: read }
    speakers.value = 'replace'
    isSample.value = false
    suggestions.value = []
    roles.value = []
    feedbackColumn.value = undefined
    review.value = undefined
    items.value = undefined
    downloadedAt.value = undefined
    suggestedChoices.value = choices.value
  }

  /** The feedback column is always checked; the previous one gets its suggested role back. */
  function setFeedbackColumn(index: number | undefined) {
    const previous = feedbackColumn.value
    if (previous !== undefined) roles.value[previous] = suggestions.value[previous]!.role
    feedbackColumn.value = index
    if (index !== undefined) roles.value[index] = 'scan'
  }

  const scanColumns = computed(() => roles.value.flatMap((role, index) => (role === 'scan' ? [index] : [])))

  /** The checked cells as feedback items, with the rows as units: what detection runs on. */
  function itemsToCheck(): ItemSet | undefined {
    if (transcript.value) return itemsFromTranscript(transcript.value.transcript, speakers.value)
    if (document.value) return itemsFromDocument(document.value.document)
    if (!table.value) return undefined
    return itemsFromTable({ ...table.value, sheetIndex: sheetIndexOf(table.value) }, roles.value, { feedbackColumn: feedbackColumn.value })
  }

  const placeOfUnit = (unit: string): Place => unitIndex.value.places.get(unit) ?? { kind: 'row', number: 0 }
  const itemsOfUnit = (unit: string): readonly Item[] => unitIndex.value.byUnit.get(unit) ?? []
  const attributesOfUnit = (unit: string): Record<string, string> => unitIndex.value.attributes.get(unit) ?? {}
  const itemById = (id: string): Item | undefined => unitIndex.value.byId.get(id)

  function startReview(set: ItemSet, results: ItemDetections[]) {
    if (!open.value) return
    items.value = set
    review.value = new Review(set.items, results)
    // A new review means a new analysis.
    useTagging().reset()
    reviewedChoices.value = choices.value
    revision.value++
  }

  /** The column choices differ from those the review was made with, so finding personal data again would reset it. */
  const columnsChanged = computed(() => Boolean(review.value) && choices.value !== reviewedChoices.value)

  /**
   * Whether leaving now would lose work: a review was started or column
   * choices were changed, and the cleaned file has not been downloaded since.
   */
  const hasWork = computed(() => {
    if (!open.value || (!review.value && choices.value === suggestedChoices.value)) return false
    const saved = downloadedAt.value
    return !saved || saved.revision !== revision.value || saved.choices !== choices.value
  })

  /** Called when the cleaned file is downloaded: until something changes, there is nothing to lose. */
  function markDownloaded() {
    downloadedAt.value = { revision: revision.value, choices: choices.value }
  }

  /** Runs a change to the review and tells the interface it happened. */
  function change<T>(update: (current: Review) => T): T | undefined {
    if (!review.value) return undefined
    const result = update(review.value)
    revision.value++
    return result
  }

  function clear() {
    // Start over also forgets an API key that was not to be remembered, and any analysis.
    useAiSettings().forgetKey()
    useTagging().reset()
    table.value = undefined
    transcript.value = undefined
    document.value = undefined
    isSample.value = false
    suggestions.value = []
    roles.value = []
    feedbackColumn.value = undefined
    review.value = undefined
    items.value = undefined
    downloadedAt.value = undefined
    suggestedChoices.value = ''
    reviewedChoices.value = ''
  }

  return { table, transcript, document, speakers, open, fileName, unitCount, unitKind, loadTranscript, loadDocument, isSample, suggestions, roles, feedbackColumn, review, items, placeOfUnit, itemsOfUnit, attributesOfUnit, itemById, revision, scanColumns, columnsChanged, hasWork, load, setFeedbackColumn, itemsToCheck, startReview, change, markDownloaded, clear }
}
