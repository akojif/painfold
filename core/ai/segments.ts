// Segments and trends (v0.4, #187): the report's counts per group of texts,
// by a column kept as is (channel, plan, country) or by period when a date
// column exists. Everything is counted here, in code, from the themes' items
// and the units' kept-as-is values. Nothing here is sent anywhere.
//
// One rule for counts everywhere, stated openly in the report: a group or a
// period needs MIN_GROUP texts to be shown on its own, and a theme's cell in
// a group shows its exact count from MIN_CELL texts, else "fewer than 5".
// Counts in hidden groups and in "fewer than 5" cells can sometimes be worked
// out by subtraction; that is accepted and disclosed. Never the texts.
import { LOW_CONFIDENCE_BELOW } from './themes.ts'

/** Texts a segment or a period needs to be shown on its own. */
export const MIN_GROUP = 10
/** Texts a theme needs within a group for its count to be shown; below, the cell says "fewer than 5". */
export const MIN_CELL = LOW_CONFIDENCE_BELOW
/** A column is offered as a segment with this many distinct values after cleaning, at least and at most. */
export const SEGMENT_VALUES = { min: 2, max: 20 } as const
/** The key of the group that holds the small groups and every value with a placeholder. */
export const OTHER = '__other__'
const PLACEHOLDER = /\[[A-Z_]+_\d+\]/
/** A file spanning less than this many days is shown by week, else by month. */
const WEEKS_BELOW_DAYS = 90
/** How many of a column's non-empty values must parse as dates for it to be the date column. */
export const DATE_PARSE_SHARE = 0.9

/** An analysed text and the kept-as-is values of its unit (row). */
export type ItemContext = { item: string, attributes: Readonly<Record<string, string>> }
/** What a theme needs here: its items. */
export type ThemeItems = { kind: string, name: string, items: readonly string[] }

/** A theme's count in a group: exact from MIN_CELL, otherwise undefined ("fewer than 5"). */
export type Cell = { count: number | undefined, share: number | undefined }
export type Group = { key: string, label: string, count: number, cells: Map<string, Cell> }

export type Segmentation = {
  column: string
  /** Analysed texts in all. */
  total: number
  /** Texts with no value in this column: in no group. */
  withoutValue: number
  /** Groups shown on their own, the most texts first. */
  groups: Group[]
  /** The small groups and the placeholder values, merged; shown only from MIN_GROUP texts. */
  other: { count: number, values: number, shown: boolean }
  /** Texts in groups that are not shown (Other under MIN_GROUP): stated in the report, never their texts. */
  hidden: number
}

export const themeKey = (theme: ThemeItems) => `${theme.kind}:${theme.name}`

/** Segment columns: kept-as-is columns with SEGMENT_VALUES.min to .max distinct values after cleaning. Placeholder values do not count as distinct. */
export function segmentColumns(contexts: readonly ItemContext[]): string[] {
  const values = new Map<string, Set<string>>()
  for (const context of contexts) {
    for (const [name, value] of Object.entries(context.attributes)) {
      const trimmed = value.trim()
      if (!trimmed) continue
      if (!values.has(name)) values.set(name, new Set())
      if (!PLACEHOLDER.test(trimmed)) values.get(name)!.add(trimmed)
    }
  }
  return [...values].filter(([, set]) => set.size >= SEGMENT_VALUES.min && set.size <= SEGMENT_VALUES.max).map(([name]) => name).sort((a, b) => a.localeCompare(b))
}

/** Each theme's cell within a set of texts: the count and share from MIN_CELL texts, else "fewer than 5". */
export function cellsFor(items: ReadonlySet<string>, themes: readonly ThemeItems[]): Map<string, Cell> {
  const cells = new Map<string, Cell>()
  for (const theme of themes) {
    const count = theme.items.filter(item => items.has(item)).length
    cells.set(themeKey(theme), count >= MIN_CELL ? { count, share: items.size ? count / items.size : 0 } : { count: undefined, share: undefined })
  }
  return cells
}

/** The texts by value of a column; values with a placeholder go to OTHER. */
function groupedItems(contexts: readonly ItemContext[], column: string): { byValue: Map<string, Set<string>>, withoutValue: number } {
  const byValue = new Map<string, Set<string>>()
  let withoutValue = 0
  for (const context of contexts) {
    const value = (context.attributes[column] ?? '').trim()
    if (!value) {
      withoutValue++
      continue
    }
    const key = PLACEHOLDER.test(value) ? OTHER : value
    if (!byValue.has(key)) byValue.set(key, new Set())
    byValue.get(key)!.add(context.item)
  }
  return { byValue, withoutValue }
}

/** The texts of one group of a column, by its key: a value, or OTHER for the placeholder values and every group under MIN_GROUP. */
export function itemsOfGroup(contexts: readonly ItemContext[], column: string, key: string): Set<string> {
  const { byValue } = groupedItems(contexts, column)
  if (key !== OTHER) return new Set(byValue.get(key) ?? [])
  const other = new Set<string>(byValue.get(OTHER) ?? [])
  for (const [value, items] of byValue) {
    if (value !== OTHER && items.size < MIN_GROUP) for (const item of items) other.add(item)
  }
  return other
}

/** The segmentation of the analysed texts by one column. */
export function segment(contexts: readonly ItemContext[], column: string, themes: readonly ThemeItems[]): Segmentation {
  const { byValue, withoutValue } = groupedItems(contexts, column)
  const otherItems = new Set<string>(byValue.get(OTHER) ?? [])
  let otherValues = byValue.has(OTHER) ? 1 : 0
  const groups: Group[] = []
  for (const [value, items] of byValue) {
    if (value === OTHER) continue
    if (items.size >= MIN_GROUP) groups.push({ key: value, label: value, count: items.size, cells: cellsFor(items, themes) })
    else {
      otherValues++
      for (const item of items) otherItems.add(item)
    }
  }
  groups.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
  const otherShown = otherItems.size >= MIN_GROUP
  if (otherShown) groups.push({ key: OTHER, label: OTHER, count: otherItems.size, cells: cellsFor(otherItems, themes) })
  return {
    column,
    total: contexts.length,
    withoutValue,
    groups,
    other: { count: otherItems.size, values: otherValues, shown: otherShown },
    hidden: otherShown ? 0 : otherItems.size,
  }
}

// ---------------------------------------------------------------------------
// Trends
// ---------------------------------------------------------------------------

/** A date in a kept-as-is column, as yyyy-mm-dd, or nothing. ISO (with or without a time), dd.mm.yyyy and yyyy/mm/dd; never guessed from dd/mm vs mm/dd. */
export function parseDate(value: string): string | undefined {
  const trimmed = value.trim()
  let match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/.exec(trimmed) ?? /^(\d{4})\/(\d{2})\/(\d{2})$/.exec(trimmed)
  let year: number, month: number, day: number
  if (match) [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  else {
    match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(trimmed)
    if (!match) return undefined
    ;[day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])]
  }
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || year < 1990 || year > 2100) return undefined
  return date.toISOString().slice(0, 10)
}

export type DateColumn = { column: string, parsed: number, unparsed: number }

/** The kept-as-is column that is a date: at least DATE_PARSE_SHARE of its non-empty values parse. The first by name when several do. */
export function dateColumn(contexts: readonly ItemContext[]): DateColumn | undefined {
  const names = new Set(contexts.flatMap(context => Object.keys(context.attributes)))
  const candidates: DateColumn[] = []
  for (const column of [...names].sort((a, b) => a.localeCompare(b))) {
    let parsed = 0
    let unparsed = 0
    for (const context of contexts) {
      const value = (context.attributes[column] ?? '').trim()
      if (!value) continue
      if (parseDate(value)) parsed++
      else unparsed++
    }
    if (parsed > 0 && parsed / (parsed + unparsed) >= DATE_PARSE_SHARE) candidates.push({ column, parsed, unparsed })
  }
  return candidates[0]
}

export type Period = {
  /** yyyy-mm for a month, the Monday's yyyy-mm-dd for a week; the first key when periods were merged. */
  key: string
  start: string
  end: string
  count: number
  items: Set<string>
  /** Under MIN_GROUP even after merging with a neighbour. */
  tooFew: boolean
  cells: Map<string, Cell>
}
export type Trend = { column: string, unit: 'month' | 'week', periods: Period[], withoutDate: number }

const monday = (iso: string) => {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
  return date.toISOString().slice(0, 10)
}
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000)

/** The analysed texts by period, with each theme's cells. Periods under MIN_GROUP are merged with the previous one (the next, for the first), or marked tooFew. */
export function trend(contexts: readonly ItemContext[], column: string, themes: readonly ThemeItems[]): Trend {
  const dated: Array<{ item: string, date: string }> = []
  let withoutDate = 0
  for (const context of contexts) {
    const date = parseDate(context.attributes[column] ?? '')
    if (date) dated.push({ item: context.item, date })
    else withoutDate++
  }
  const dates = dated.map(entry => entry.date).sort()
  const unit: Trend['unit'] = dates.length > 0 && daysBetween(dates[0]!, dates[dates.length - 1]!) < WEEKS_BELOW_DAYS ? 'week' : 'month'
  const keyOf = (date: string) => (unit === 'month' ? date.slice(0, 7) : monday(date))
  const buckets = new Map<string, { start: string, end: string, items: Set<string> }>()
  for (const { item, date } of dated) {
    const key = keyOf(date)
    const bucket = buckets.get(key) ?? { start: date, end: date, items: new Set<string>() }
    bucket.items.add(item)
    if (date < bucket.start) bucket.start = date
    if (date > bucket.end) bucket.end = date
    buckets.set(key, bucket)
  }
  const ordered = [...buckets].sort(([a], [b]) => a.localeCompare(b)).map(([key, bucket]) => ({ key, ...bucket }))
  // Merge small periods into the previous one (the next one for the first), left to right.
  const merged: typeof ordered = []
  for (const period of ordered) {
    const previous = merged[merged.length - 1]
    if (previous && (previous.items.size < MIN_GROUP || period.items.size < MIN_GROUP)) {
      for (const item of period.items) previous.items.add(item)
      previous.end = period.end
    }
    else merged.push({ ...period, items: new Set(period.items) })
  }
  const periods = merged.map(period => ({ ...period, count: period.items.size, tooFew: period.items.size < MIN_GROUP, cells: cellsFor(period.items, themes) }))
  return { column, unit, periods, withoutDate }
}

export type Growing = { theme: string, kind: string, name: string, before: number, after: number, isNew: boolean }

/**
 * Themes more frequent in the last period than in the one before: both periods
 * have MIN_GROUP texts and the theme has MIN_CELL in the last one. New means
 * absent before. Sorted by the gain in share. Never a forecast.
 */
export function growing(themes: readonly ThemeItems[], periods: readonly Period[]): Growing[] {
  const shown = periods.filter(period => !period.tooFew)
  if (shown.length < 2) return []
  const [before, after] = [shown[shown.length - 2]!, shown[shown.length - 1]!]
  const result: Growing[] = []
  for (const theme of themes) {
    const countAfter = theme.items.filter(item => after.items.has(item)).length
    const countBefore = theme.items.filter(item => before.items.has(item)).length
    if (countAfter < MIN_CELL) continue
    const shareAfter = countAfter / after.count
    const shareBefore = countBefore / before.count
    if (shareAfter > shareBefore) result.push({ theme: themeKey(theme), kind: theme.kind, name: theme.name, before: countBefore, after: countAfter, isNew: countBefore === 0 })
  }
  return result.sort((a, b) => (b.after / after.count - b.before / before.count) - (a.after / after.count - a.before / before.count) || a.name.localeCompare(b.name))
}
