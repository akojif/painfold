// The review step's state and actions (selection, N/P/R/K/M/Z, bulk
// removal, marking), kept apart from the layout that shows them. Call it once per page,
// from setup: it adds the keyboard listener.
import { SPEAKER_LABEL } from '~~/core/items/transcript'
import { PII_TYPES, type PiiType } from '~~/core/pii-types'
import { OverlapError, type Decision, type Finding, type Warning } from '~~/core/review/review'
import type { ItemSelection } from '~/utils/selection'
import type { ValueEntry, ValueGroup } from '~/utils/value-list'
import type { UnwrapNestedRefs } from 'vue'

/** The word for a unit of the file, per kind: rows of a table, turns of a transcript, paragraphs of a document. */
export const UNIT_WORDS = { row: 'file.rows', turn: 'file.turns', paragraph: 'file.paragraphs' } as const

export function useReviewWorkspace() {
  const BATCH = 100
  // Values shown per type before "Show more", so every type and its bulk removal stay in view.
  const VALUE_BATCH = 100
  const SNIPPETS = 5
  const { t } = useI18n()
  const { number } = useFormat()
  const session = useSession()
  const { table, review, items, revision, placeOfUnit, itemsOfUnit } = session
  // Names and places arrive in the background; the download waits for them.
  const { busy: checkingNames } = useNameScan()

  // By value: each distinct value once, decided for every copy. By row: the file as written.
  const view = ref<'value' | 'row'>('value')
  const onlyWithFindings = ref(false)
  const selectedId = ref<number>()
  // A warning is selected by its key; selecting one clears the selected finding and the other way round.
  const selectedWarningKey = ref<string>()
  const motions = shallowRef<ReadonlyMap<string, RemovalMotion>>(new Map())
  const marking = ref<ItemSelection & { text: string }>()
  const problem = ref<string>()
  const announcement = ref('')
  const visibleCount = ref(BATCH)
  const shownPerType = ref<Partial<Record<PiiType, number>>>({})
  // Bound by each layout with :ref, so the layout can load more rows.
  const sentinel = ref<HTMLElement>()

  // A fresh array per revision: marking text adds findings to the same list, and
  // an unchanged reference would not update anything computed from it.
  const all = computed<readonly Finding[]>(() => (revision.value, [...(review.value?.findings ?? [])]))
  const counts = computed(() => (revision.value, review.value?.counts() ?? { total: 0, reviewed: 0, left: 0 }))
  const kept = computed(() => (revision.value, all.value.filter(finding => review.value?.decisionFor(finding.key) === 'keep').length))
  const selected = computed(() => all.value.find(finding => finding.id === selectedId.value))
  const warnings = computed<readonly Warning[]>(() => (revision.value, [...(review.value?.warnings ?? [])]))
  const selectedWarning = computed(() => warnings.value.find(warning => warning.key === selectedWarningKey.value))
  const warningCounts = computed(() => (revision.value, review.value?.warningCounts() ?? { total: 0, removed: 0, dismissed: 0, open: 0 }))
  const finished = computed(() => counts.value.total > 0 && counts.value.left === 0)

  // One entry per distinct value, grouped by type, in order of first appearance within a type.
  const values = computed<ValueEntry[]>(() => {
    const byKey = new Map<string, { finding: Finding, units: Set<string> }>()
    for (const finding of all.value) {
      const entry = byKey.get(finding.key)
      if (entry) entry.units.add(finding.unit)
      else byKey.set(finding.key, { finding, units: new Set([finding.unit]) })
    }
    return [...byKey.values()]
      .map(({ finding, units }) => ({ key: finding.key, type: finding.type, finding, units: units.size }))
      .sort((a, b) => PII_TYPES.indexOf(a.type) - PII_TYPES.indexOf(b.type))
  })
  const valuesByType = computed(() => {
    const byType = new Map<PiiType, ValueEntry[]>()
    for (const entry of values.value) {
      const entries = byType.get(entry.type)
      if (entries) entries.push(entry)
      else byType.set(entry.type, [entry])
    }
    return byType
  })
  const groups = computed<ValueGroup[]>(() => {
    const pending = new Map<PiiType, number>()
    for (const finding of all.value) {
      if (!review.value?.decisionFor(finding.key)) pending.set(finding.type, (pending.get(finding.type) ?? 0) + 1)
    }
    return [...valuesByType.value].map(([type, entries]) => {
      const limit = shownPerType.value[type] ?? VALUE_BATCH
      return { type, pending: pending.get(type) ?? 0, values: entries.slice(0, limit), more: Math.max(0, Math.min(VALUE_BATCH, entries.length - limit)) }
    })
  })

  function showMore(type: PiiType) {
    shownPerType.value = { ...shownPerType.value, [type]: (shownPerType.value[type] ?? VALUE_BATCH) + VALUE_BATCH }
  }

  // N and P step through values in the By value view and through findings in the
  // By row view. Warnings come after the values, and in reading order among the findings.
  // In the By value view, a page that filters or sorts its values sets valueOrder
  // (value keys, and "warning:" plus a warning's key), and N and P follow it (#141).
  type Item = { kind: 'finding', finding: Finding } | { kind: 'warning', warning: Warning }
  const valueOrder = shallowRef<readonly string[]>()
  const navigable = computed<Item[]>(() => {
    const warningItems = warnings.value.map(warning => ({ kind: 'warning' as const, warning }))
    if (view.value === 'value') {
      const every = [...values.value.map(entry => ({ kind: 'finding' as const, finding: entry.finding })), ...warningItems]
      if (!valueOrder.value) return every
      const byKey = new Map(every.map(item => [item.kind === 'finding' ? item.finding.key : `warning:${item.warning.key}`, item]))
      return valueOrder.value.flatMap(key => byKey.get(key) ?? [])
    }
    const where = (item: Item) => (item.kind === 'finding' ? item.finding : item.warning)
    const order = (item: Item) => review.value?.orderOf(where(item).item) ?? 0
    return [...all.value.map(finding => ({ kind: 'finding' as const, finding })), ...warningItems]
      .sort((a, b) => order(a) - order(b) || where(a).start - where(b).start)
  })
  const current = computed<Item | undefined>(() => {
    if (selectedWarning.value) return { kind: 'warning', warning: selectedWarning.value }
    return selected.value ? { kind: 'finding', finding: selected.value } : undefined
  })
  const position = (item?: Item) => navigable.value.findIndex((other) => {
    if (!item || other.kind !== item.kind) return false
    if (other.kind === 'warning') return other.warning.key === (item as typeof other).warning.key
    const finding = (item as typeof other).finding
    return view.value === 'value' ? other.finding.key === finding.key : other.finding.id === finding.id
  })
  const isPending = (item: Item) => item.kind === 'finding' ? !review.value?.decisionFor(item.finding.key) : !review.value?.warningDecisionFor(item.warning.key)

  const warningsByItem = computed(() => {
    const byCell = new Map<string, Warning[]>()
    for (const warning of warnings.value) {
      byCell.set(warning.item, [...(byCell.get(warning.item) ?? []), warning])
    }
    return byCell
  })

  const findingsByItem = computed(() => {
    const byCell = new Map<string, Finding[]>()
    for (const finding of all.value) {
      byCell.set(finding.item, [...(byCell.get(finding.item) ?? []), finding])
    }
    return byCell
  })

  // Every unit (row) is shown by default: names can still be missed (and are
  // not found at all without the name model), and units without findings are
  // where they hide.
  const unitIds = computed(() => {
    const everyUnit = items.value?.units.map(unit => unit.id) ?? []
    if (!onlyWithFindings.value) return everyUnit
    const marked = new Set([...all.value.map(finding => finding.unit), ...warnings.value.map(warning => warning.unit)])
    return everyUnit.filter(unit => marked.has(unit))
  })
  const shownUnits = computed(() => unitIds.value.slice(0, visibleCount.value))

  // The units the selected value appears in, for the By value view.
  const valueUnits = computed(() => {
    if (selectedWarning.value) return [selectedWarning.value.unit]
    const finding = selected.value
    if (!finding || !review.value) return []
    return [...new Set((revision.value, review.value.copiesOf(finding.key)).map(copy => copy.unit))]
  })

  /**
   * The items of a unit worth showing: the feedback text first, other free
   * text, and any item with a finding or warning. Labels show when there is
   * more than one, or when the one shown is not the feedback text.
   */
  function itemsFor(unit: string) {
    const shown = [...itemsOfUnit(unit)]
      .sort((a, b) => Number(b.display === 'main') - Number(a.display === 'main'))
      .map(item => ({ item, findings: findingsByItem.value.get(item.id) ?? [], warnings: warningsByItem.value.get(item.id) ?? [] }))
      .filter(({ item, findings, warnings }) => item.display !== 'short' || findings.length > 0 || warnings.length > 0)
    return shown.map(({ item, findings, warnings }) => ({
      id: item.id,
      text: item.text,
      findings,
      warnings,
      label: shown.length > 1 || item.display !== 'main' ? (item.label === SPEAKER_LABEL ? t('file.speakerLabel') : item.label) : undefined,
    }))
  }

  const heading = computed(() => t('review.heading', {
    findings: t('review.findings', { n: number(counts.value.total) }, counts.value.total),
    units: t(UNIT_WORDS[session.unitKind.value], { n: number(items.value?.units.length ?? 0) }, items.value?.units.length ?? 0),
  }))
  const progress = computed(() => (counts.value.total === 0 ? 1 : counts.value.reviewed / counts.value.total))

  async function select(id: number | undefined, focus = true) {
    selectedId.value = id
    if (id !== undefined) selectedWarningKey.value = undefined
    problem.value = undefined
    const finding = selected.value
    if (!finding) return
    let target = `[data-finding="${finding.id}"]`
    if (view.value === 'value') {
      const ofType = valuesByType.value.get(finding.type) ?? []
      const index = ofType.findIndex(entry => entry.key === finding.key)
      if (index >= (shownPerType.value[finding.type] ?? VALUE_BATCH)) shownPerType.value = { ...shownPerType.value, [finding.type]: index + VALUE_BATCH }
      target = `[data-value="${ofType[index]?.finding.id}"]`
    }
    else {
      const index = unitIds.value.indexOf(finding.unit)
      if (index >= visibleCount.value) visibleCount.value = index + BATCH
    }
    if (!focus) return
    await nextTick()
    const element = document.querySelector<HTMLElement>(target)
    element?.focus({ preventScroll: true })
    element?.scrollIntoView({ block: view.value === 'value' ? 'nearest' : 'center' })
  }

  async function selectWarning(key: string | undefined, focus = true) {
    selectedWarningKey.value = key
    selectedId.value = undefined
    problem.value = undefined
    const warning = selectedWarning.value
    if (!warning) return
    if (view.value === 'row') {
      const index = unitIds.value.indexOf(warning.unit)
      if (index >= visibleCount.value) visibleCount.value = index + BATCH
    }
    if (!focus) return
    await nextTick()
    const element = document.querySelector<HTMLElement>(view.value === 'value' ? `[data-warning-value="${key}"]` : `[data-warning="${key}"]`)
    element?.focus({ preventScroll: true })
    element?.scrollIntoView({ block: view.value === 'value' ? 'nearest' : 'center' })
  }

  function selectItem(item: Item | undefined, focus = true) {
    if (item?.kind === 'warning') selectWarning(item.warning.key, focus)
    else select(item?.finding.id, focus)
  }

  function step(direction: 1 | -1) {
    const list = navigable.value
    if (list.length === 0) return
    const index = position(current.value)
    const next = index === -1 ? (direction === 1 ? 0 : list.length - 1) : Math.min(list.length - 1, Math.max(0, index + direction))
    selectItem(list[next])
  }

  function nextPending(after: Item): Item | undefined {
    const list = navigable.value
    const index = position(after)
    return list.slice(index + 1).find(isPending) ?? list.slice(0, index).find(isPending)
  }

  /** Removes or keeps the selected warning: kept means dismissed, the text stays. */
  function decideWarning(warning: Warning, decision: Decision, event?: MouseEvent) {
    session.change(current => current.decideWarning(warning.key, decision === 'remove' ? 'remove' : 'dismiss'))
    motions.value = decision === 'remove' ? new Map([[warning.key, motionFor(event)]]) : new Map()
    announcement.value = t(`warning.announce.${decision === 'remove' ? 'remove' : 'dismiss'}`, { left: number(warningCounts.value.open) })
    const next = nextPending({ kind: 'warning', warning })
    if (next) selectItem(next, view.value === 'row' || !event)
  }

  /** Decides the selected value or warning. Without a pointer event the decision came from the keyboard. */
  function decide(decision: Decision, event?: MouseEvent) {
    if (selectedWarning.value) return decideWarning(selectedWarning.value, decision, event)
    const finding = selected.value
    if (!finding) return
    session.change(current => current.decide(finding.key, decision))
    motions.value = decision === 'remove' ? new Map([[finding.key, motionFor(event)]]) : new Map()
    announcement.value = t(`review.announce.${decision}`, { type: t(`typeOne.${finding.type}`), left: number(counts.value.left) })
    const next = nextPending({ kind: 'finding', finding })
    if (next) selectItem(next, view.value === 'row' || !event)
  }

  function undo() {
    const undone = session.change(current => current.undo())
    motions.value = new Map()
    announcement.value = t(undone ? 'review.announce.undo' : 'review.announce.nothingToUndo')
    if (selectedId.value && !selected.value) selectedId.value = undefined
    if (selectedWarningKey.value && !selectedWarning.value) selectedWarningKey.value = undefined
  }

  // Warnings are kept unless removed; removing all of them at once fades, like other bulk removals.
  function removeWarnings() {
    const keys = warnings.value.filter(warning => !review.value?.warningDecisionFor(warning.key)).map(warning => warning.key)
    session.change(current => current.decideAllWarnings('remove'))
    motions.value = new Map(keys.map(key => [key, 'fade' as const]))
    announcement.value = t('warning.announce.removeAll')
  }

  // Bulk removals fade: a wipe across many tokens at once would be noise.
  function removeLeft(type?: PiiType) {
    const keys = new Set(all.value.filter(finding => !review.value?.decisionFor(finding.key) && (!type || finding.type === type)).map(finding => finding.key))
    session.change(current => current.removeAllLeft(type))
    motions.value = new Map([...keys].map(key => [key, 'fade' as const]))
    announcement.value = type ? t('review.announce.removeType', { type: t(`typeManyLower.${type}`) }) : t('review.announce.removeAll')
  }

  function startMark() {
    const range = selectedItemRange(window.getSelection(), item => review.value?.textOf(item) ?? '')
    if (typeof range === 'string') {
      problem.value = t(`review.mark.${range}`)
      return
    }
    problem.value = undefined
    marking.value = { ...range, text: review.value!.textOf(range.item).slice(range.start, range.end) }
  }

  function confirmMark(type: PiiType) {
    const mark = marking.value
    if (!mark) return
    try {
      const added = session.change(current => current.markMissed(mark.item, mark.start, mark.end, type)) ?? []
      const marked = added.filter(finding => finding.source === 'marked')
      const forms = added.length - marked.length
      const units = new Set(marked.map(finding => finding.unit)).size
      announcement.value = [
        t('review.mark.done', { type: t(`typeOne.${type}`), n: units }, units),
        ...(forms > 0 ? [t('review.mark.forms', { n: forms }, forms)] : []),
      ].join(' ')
      window.getSelection()?.removeAllRanges()
      marking.value = undefined
      motions.value = new Map()
      if (added[0]) select(added[0].id)
    }
    catch (error) {
      marking.value = undefined
      problem.value = t(error instanceof OverlapError ? 'review.mark.overlap' : 'review.mark.noSelection')
    }
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return
    const target = event.target as HTMLElement
    if (marking.value) {
      if (event.key === 'Escape') marking.value = undefined
      return
    }
    // Not while typing; a checkbox or radio button (the filters) takes no text, so the keys still work there.
    if (target.closest('input:not([type="checkbox"]):not([type="radio"]), select, textarea, [contenteditable="true"]')) return
    const onFinding = Boolean(target.closest('[data-finding], [data-value], [data-warning], [data-warning-value]'))
    const actions: Record<string, () => void> = {
      [SHORTCUTS.next]: () => step(1),
      [SHORTCUTS.previous]: () => step(-1),
      [SHORTCUTS.remove]: () => decide('remove'),
      [SHORTCUTS.keep]: () => decide('keep'),
      [SHORTCUTS.mark]: startMark,
      [SHORTCUTS.undo]: undo,
      ...(onFinding ? { ARROWDOWN: () => step(1), ARROWRIGHT: () => step(1), ARROWUP: () => step(-1), ARROWLEFT: () => step(-1) } : {}),
    }
    const action = actions[event.key.toUpperCase()]
    if (!action) return
    event.preventDefault()
    action()
  }

  const views = ['value', 'row'] as const
  function onTabKey(event: KeyboardEvent) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    view.value = view.value === 'value' ? 'row' : 'value'
    nextTick(() => document.getElementById(`view-tab-${view.value}`)?.focus())
  }

  watch(view, () => {
    motions.value = new Map()
    // Keep the same value selected; in the By value view that is its first appearance.
    if (selectedWarning.value) return selectWarning(selectedWarningKey.value, false)
    if (view.value === 'value' && selected.value) selectedId.value = values.value.find(entry => entry.key === selected.value!.key)?.finding.id
    select(selectedId.value, false)
  })
  watch(onlyWithFindings, () => (visibleCount.value = BATCH))

  let observer: IntersectionObserver | undefined
  onMounted(() => {
    window.addEventListener('keydown', onKeydown)
    // Personal data first: warnings come after it in the list and never hold up the review.
    const first = navigable.value.find(item => item.kind === 'finding' && isPending(item)) ?? navigable.value[0]
    selectItem(first, false)
    observer = new IntersectionObserver((entries) => {
      if (entries.some(entry => entry.isIntersecting)) visibleCount.value += BATCH
    }, { rootMargin: '600px' })
    watch(sentinel, (element, previous) => {
      if (previous) observer?.unobserve(previous)
      if (element) observer?.observe(element)
    }, { immediate: true })
  })
  onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeydown)
    observer?.disconnect()
  })

  return {
    t, number, session, table, review, items, revision, placeOfUnit, itemsOfUnit, checkingNames,
    view, onlyWithFindings, valueOrder, selectedId, selectedWarningKey, motions, marking, problem, announcement, visibleCount, shownPerType, sentinel,
    all, counts, kept, selected, warnings, selectedWarning, warningCounts, finished, values, valuesByType, groups, showMore,
    navigable, current, unitIds, shownUnits, valueUnits, itemsFor, heading, progress,
    select, selectWarning, selectItem, step, decide, undo, removeWarnings, removeLeft, startMark, confirmMark,
    views, onTabKey, SNIPPETS, BATCH,
  }
}

export type ReviewWorkspace = ReturnType<typeof useReviewWorkspace>
/** The workspace as layouts use it: reactive(useReviewWorkspace()), so templates read values, not refs. */
export type ReviewWs = UnwrapNestedRefs<ReviewWorkspace>
