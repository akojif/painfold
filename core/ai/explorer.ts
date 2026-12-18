// The report's explorer (#211): every theme with a count in one table,
// sortable by any column and narrowed by filters. Pure functions over the
// themes the report already counted; nothing new is computed from the texts.
import type { Kind } from './merge.ts'
import { KINDS } from './merge.ts'
import { LOW_CONFIDENCE_BELOW, type Theme } from './themes.ts'

export type Level = 'mild' | 'moderate' | 'strong'
export const levelOf = (mean: number): Level => (mean < 1.5 ? 'mild' : mean < 2.5 ? 'moderate' : 'strong')

/** One row of the explorer: the theme with what the columns show. */
export type ExplorerRow = {
  key: string
  kind: Kind
  theme: Theme
  level: Level
  /** The share of the theme's texts that are negative, 0 to 1 (0 when no sentiment was counted). */
  negative: number
  quote?: string
}

export type ExplorerFilters = { kind: Kind | 'all', level: Level | 'any', confidence: 'any' | 'enough' | 'low', mostlyNegative: boolean }
export const NO_FILTERS: ExplorerFilters = { kind: 'all', level: 'any', confidence: 'any', mostlyNegative: false }

export type ExplorerColumn = 'theme' | 'kind' | 'count' | 'share' | 'intensity' | 'negative'
export type ExplorerSort = { column: ExplorerColumn, direction: 'ascending' | 'descending' }
export const DEFAULT_SORT: ExplorerSort = { column: 'count', direction: 'descending' }

/** Every theme with at least LOW_CONFIDENCE_BELOW texts, jobs, pains and gains, as rows. */
export function explorerRows(themes: Readonly<Record<Kind, readonly Theme[]>>): ExplorerRow[] {
  return KINDS.flatMap(kind => themes[kind].filter(theme => theme.count >= LOW_CONFIDENCE_BELOW).map((theme): ExplorerRow => {
    const total = Object.values(theme.sentiment).reduce((sum, count) => sum + count, 0)
    return {
      key: `${kind}:${theme.labels[0] ?? theme.name}`,
      kind,
      theme,
      level: levelOf(theme.intensity),
      negative: total > 0 ? theme.sentiment.negative / total : 0,
      ...(theme.quotes[0] ? { quote: theme.quotes[0].quote } : {}),
    }
  }))
}

export function filterRows(rows: readonly ExplorerRow[], filters: ExplorerFilters): ExplorerRow[] {
  return rows.filter(row =>
    (filters.kind === 'all' || row.kind === filters.kind)
    && (filters.level === 'any' || row.level === filters.level)
    && (filters.confidence === 'any' || row.theme.confidence === filters.confidence)
    && (!filters.mostlyNegative || row.negative > 0.5),
  )
}

const KIND_ORDER: Record<Kind, number> = { jobs: 0, pains: 1, gains: 2 }

/** Sorted by the column; ties by texts, then name, so the order is stable and the same everywhere. */
export function sortRows(rows: readonly ExplorerRow[], sort: ExplorerSort): ExplorerRow[] {
  const value = (row: ExplorerRow): number | string => {
    switch (sort.column) {
      case 'theme': return row.theme.name.toLocaleLowerCase()
      case 'kind': return KIND_ORDER[row.kind]
      case 'count': return row.theme.count
      case 'share': return row.theme.share
      case 'intensity': return row.theme.intensity
      case 'negative': return row.negative
    }
  }
  const sign = sort.direction === 'ascending' ? 1 : -1
  return [...rows].sort((a, b) => {
    const [x, y] = [value(a), value(b)]
    const primary = typeof x === 'string' && typeof y === 'string' ? x.localeCompare(y) : (x as number) - (y as number)
    return sign * primary || b.theme.count - a.theme.count || a.theme.name.localeCompare(b.theme.name)
  })
}

/** The next sort after a click on a column: the same column flips, a new one starts with its natural direction. */
export function toggleSort(sort: ExplorerSort, column: ExplorerColumn): ExplorerSort {
  if (sort.column === column) return { column, direction: sort.direction === 'ascending' ? 'descending' : 'ascending' }
  return { column, direction: column === 'theme' || column === 'kind' ? 'ascending' : 'descending' }
}
