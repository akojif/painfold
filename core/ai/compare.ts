// Compare (#293): any two groups of the analysed texts side by side, with
// each theme's count and share in both and the difference in share. A group
// is a period of the trend or a value of a segment column, under the same
// rules as the rest of the report (MIN_GROUP texts to be shown, MIN_CELL for
// an exact count). Counted here, in code; nothing is sent anywhere, and the
// texts themselves never appear.
import { cellsFor, dateColumn, type Cell, type Group, itemsOfGroup, MIN_GROUP, OTHER, type ItemContext, type Period, segment, segmentColumns, type ThemeItems, themeKey, trend } from './segments.ts'

/** One side of a comparison: a period by its key, or a value of a segment column (OTHER for the merged small groups). */
export type GroupSpec = { kind: 'period', key: string } | { kind: 'segment', column: string, value: string }

/** What can be compared: the periods shown on their own, and the groups of every segment column. */
export type CompareOptions = {
  periods: Period[]
  unit?: 'month' | 'week'
  segments: Array<{ column: string, groups: Group[] }>
}

export type Side = { spec: GroupSpec, label: string, start?: string, end?: string, count: number, items: ReadonlySet<string> }

export type ComparedTheme = { theme: string, kind: string, name: string, a: Cell, b: Cell, difference: number | undefined }

/** The themes with a share on at least one side, sorted; the others are counted in hiddenThemes, since a row of two "fewer than 5" says nothing. */
export type Comparison = { a: Side, b: Side, themes: ComparedTheme[], hiddenThemes: number }

export function compareOptions(contexts: readonly ItemContext[], themes: readonly ThemeItems[]): CompareOptions {
  const dated = dateColumn(contexts)
  const trended = dated ? trend(contexts, dated.column, themes) : undefined
  return {
    periods: (trended?.periods ?? []).filter(period => !period.tooFew),
    ...(trended ? { unit: trended.unit } : {}),
    // The date column is the trend, not a segment.
    segments: segmentColumns(contexts)
      .filter(column => column !== dated?.column)
      .map(column => ({ column, groups: segment(contexts, column, themes).groups }))
      .filter(entry => entry.groups.length >= 2),
  }
}

/** The two sides to start with: the last two periods, else the two largest groups of the first segment column; nothing when neither exists. */
export function defaultSides(options: CompareOptions): [GroupSpec, GroupSpec] | undefined {
  if (options.periods.length >= 2) {
    const [before, after] = options.periods.slice(-2) as [Period, Period]
    return [{ kind: 'period', key: before.key }, { kind: 'period', key: after.key }]
  }
  const first = options.segments[0]
  if (!first) return undefined
  const [a, b] = first.groups as [Group, Group]
  return [{ kind: 'segment', column: first.column, value: a.key }, { kind: 'segment', column: first.column, value: b.key }]
}

function sideOf(spec: GroupSpec, contexts: readonly ItemContext[], themes: readonly ThemeItems[]): Side | undefined {
  if (spec.kind === 'period') {
    const dated = dateColumn(contexts)
    const period = dated ? trend(contexts, dated.column, themes).periods.find(entry => entry.key === spec.key) : undefined
    if (!period || period.tooFew) return undefined
    return { spec, label: spec.key, start: period.start, end: period.end, count: period.count, items: period.items }
  }
  const items = itemsOfGroup(contexts, spec.column, spec.value)
  if (items.size < MIN_GROUP) return undefined
  return { spec, label: spec.value === OTHER ? OTHER : spec.value, count: items.size, items }
}

/**
 * The two sides and every theme's cells in each, sorted by the difference in
 * share (largest first; themes without a share on either side last). Nothing
 * when a side is missing or under MIN_GROUP texts, or when both sides are the same.
 */
export function compare(a: GroupSpec, b: GroupSpec, contexts: readonly ItemContext[], themes: readonly ThemeItems[]): Comparison | undefined {
  if (JSON.stringify(a) === JSON.stringify(b)) return undefined
  const sideA = sideOf(a, contexts, themes)
  const sideB = sideOf(b, contexts, themes)
  if (!sideA || !sideB) return undefined
  const cellsA = cellsFor(sideA.items, themes)
  const cellsB = cellsFor(sideB.items, themes)
  const compared = themes.map((theme): ComparedTheme => {
    const key = themeKey(theme)
    const cellA = cellsA.get(key)!
    const cellB = cellsB.get(key)!
    const difference = cellA.share !== undefined && cellB.share !== undefined ? cellB.share - cellA.share : undefined
    return { theme: key, kind: theme.kind, name: theme.name, a: cellA, b: cellB, difference }
  })
  const shown = compared.filter(entry => entry.a.share !== undefined || entry.b.share !== undefined)
  shown.sort((x, y) => {
    if (x.difference === undefined && y.difference === undefined) return x.name.localeCompare(y.name)
    if (x.difference === undefined) return 1
    if (y.difference === undefined) return -1
    return Math.abs(y.difference) - Math.abs(x.difference) || x.name.localeCompare(y.name)
  })
  return { a: sideA, b: sideB, themes: shown, hiddenThemes: compared.length - shown.length }
}
