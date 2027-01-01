// What the roadmap page shows: the released versions, the work in progress,
// and the open issues that are planned or only an idea. Names and summaries
// are interface text, in i18n/locales under roadmap.items.<id>.
// Dates are only the dates versions were released; nothing ahead is dated.
// Within a column, items are listed in this order, most important first.
// Update a status when work starts or a version is released.

export type ItemStatus = 'released' | 'inProgress' | 'planned' | 'idea'
/** Where an item sits on the page: the released strip, or one of the columns. */
export type Horizon = 'released' | 'now' | 'next' | 'later' | 'idea'
export type Column = Exclude<Horizon, 'released'>

export interface RoadmapItem {
  /** The key of its name and summary under roadmap.items. */
  id: string
  status: ItemStatus
  horizon: Horizon
  /** The version it ships in, when one is set. */
  version?: string
  /** Release date, only for released versions. */
  released?: string
  /** Where it is tracked: a release, an issue or a milestone on GitHub. */
  link: { kind: 'release' | 'issue' | 'milestone', label: string, url: string }
}

const REPO = 'https://github.com/akojif/painfold'
const release = (tag: string) => ({ kind: 'release' as const, label: tag, url: `${REPO}/releases/tag/${tag}` })
const issue = (n: number) => ({ kind: 'issue' as const, label: `#${n}`, url: `${REPO}/issues/${n}` })

export const ROADMAP_ITEMS: readonly RoadmapItem[] = [
  { id: 'clean', status: 'released', horizon: 'released', version: 'v0.1.0', released: '2026-11-09', link: release('v0.1.0') },
  { id: 'names', status: 'released', horizon: 'released', version: 'v0.2.0', released: '2026-11-12', link: release('v0.2.0') },
  { id: 'jobs', status: 'released', horizon: 'released', version: 'v0.3.0', released: '2026-11-18', link: release('v0.3.0') },
  { id: 'workspace', status: 'released', horizon: 'released', version: 'v0.3.1', released: '2026-11-20', link: release('v0.3.1') },
  { id: 'segments', status: 'released', horizon: 'released', version: 'v0.4.0', released: '2026-11-30', link: release('v0.4.0') },
  { id: 'providers', status: 'released', horizon: 'released', version: 'v0.4.1', released: '2026-11-30', link: release('v0.4.1') },
  { id: 'report', status: 'released', horizon: 'released', version: 'v0.4.3', released: '2026-12-18', link: release('v0.4.3') },
  { id: 'transcripts', status: 'released', horizon: 'released', version: 'v0.5.0', released: '2026-12-18', link: release('v0.5.0') },
  { id: 'documents', status: 'released', horizon: 'released', version: 'v0.5.1', released: '2026-12-18', link: release('v0.5.1') },
  { id: 'docker', status: 'released', horizon: 'released', version: 'v1.0.0', released: '2026-12-18', link: release('v1.0.0') },
  { id: 'patterns', status: 'released', horizon: 'released', version: 'v1.1.0', released: '2026-12-18', link: release('v1.1.0') },
  { id: 'compare', status: 'released', horizon: 'released', version: 'v1.2.0', released: '2026-12-19', link: release('v1.2.0') },
  { id: 'exports', status: 'released', horizon: 'released', version: 'v1.3.0', released: '2026-12-19', link: release('v1.3.0') },
  { id: 'explorer', status: 'released', horizon: 'released', version: 'v1.4.0', released: '2026-12-19', link: release('v1.4.0') },
  // Francis's website design of 2026-12-19; it also settles the start page parked on 2026-12-01 (#97).
  { id: 'website', status: 'released', horizon: 'released', version: 'v1.5.0', released: '2026-12-19', link: release('v1.5.0') },
  { id: 'pdf', status: 'released', horizon: 'released', version: 'v1.6.0', released: '2027-01-01', link: release('v1.6.0') },
  { id: 'pdfExport', status: 'released', horizon: 'released', version: 'v1.7.0', released: '2027-01-01', link: release('v1.7.0') },
  { id: 'officeExport', status: 'released', horizon: 'released', version: 'v1.8.0', released: '2027-01-01', link: release('v1.8.0') },
  { id: 'namesMore', status: 'planned', horizon: 'later', link: issue(82) },
  { id: 'engine', status: 'idea', horizon: 'idea', link: issue(69) },
  { id: 'mcp', status: 'idea', horizon: 'idea', link: issue(157) },
]

/** The columns after the released strip, in the order they are shown. */
export const COLUMNS: readonly Column[] = ['now', 'next', 'later', 'idea']
/** Cards shown per column before "Show more", so a long column stays readable. */
export const COLUMN_CAP = 4
/** Releases shown in the timeline before "Show all" (the design of 2026-12-19). */
export const RELEASES_SHOWN = 4

/** Released versions, newest first. */
/** The released items, newest first: by date, then by version for two releases on one day. */
export const releasesOf = (items: readonly RoadmapItem[]) =>
  items.filter(item => item.status === 'released').sort((a, b) => (b.released ?? '').localeCompare(a.released ?? '') || (b.version ?? '').localeCompare(a.version ?? '', undefined, { numeric: true }))

/** One column's items, in the order of the list: most important first. */
export const columnOf = (items: readonly RoadmapItem[], column: Column) => items.filter(item => item.horizon === column)

/** How many items are in progress, planned and ideas, from the same list as the columns. */
export function statusCounts(items: readonly RoadmapItem[]): Record<Exclude<ItemStatus, 'released'>, number> {
  const count = (status: ItemStatus) => items.filter(item => item.status === status).length
  return { inProgress: count('inProgress'), planned: count('planned'), idea: count('idea') }
}

/** The first `cap` items, and how many more there are. */
export function capped<T>(list: readonly T[], cap: number, open: boolean): { shown: readonly T[], more: number } {
  return open || list.length <= cap ? { shown: list, more: 0 } : { shown: list.slice(0, cap), more: list.length - cap }
}
