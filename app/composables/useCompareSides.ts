import type { GroupSpec, Side } from '~~/core/ai/compare'
import { OTHER } from '~~/core/ai/segments'

// Compare (#293): the two sides chosen in the report's Compare section, kept
// here so the Markdown export carries the same comparison. As the value of a
// select: "period:<key>" or "segment:<column>:<value>".
const sideA = ref('')
const sideB = ref('')

export const encodeSide = (spec: GroupSpec) => (spec.kind === 'period' ? `period:${spec.key}` : `segment:${spec.column}:${spec.value}`)
export function decodeSide(value: string): GroupSpec | undefined {
  const [kind, ...rest] = value.split(':')
  if (kind === 'period') return { kind: 'period', key: rest.join(':') }
  if (kind === 'segment' && rest.length >= 2) return { kind: 'segment', column: rest[0]!, value: rest.slice(1).join(':') }
  return undefined
}

export function useCompareSides() {
  const { t } = useI18n()
  const { date, month } = useFormat()
  /** A whole calendar month reads as its name; a week, a merged span or a single day as its dates. */
  const periodLabel = (period: { start: string, end: string }, unit?: 'month' | 'week') => {
    if (unit === 'month' && period.start.slice(0, 7) === period.end.slice(0, 7)) return month(period.start)
    return period.start === period.end ? date(period.start) : t('results.trends.period', { start: date(period.start), end: date(period.end) })
  }
  const groupLabel = (column: string, key: string) => (key === OTHER ? t('results.compare.other', { column }) : key)
  /** A side's name: a period's dates, or a group's value with its column. */
  const sideName = (side: Pick<Side, 'spec' | 'start' | 'end' | 'label'>, unit?: 'month' | 'week') => {
    if (side.spec.kind === 'period') return side.start && side.end ? periodLabel({ start: side.start, end: side.end }, unit) : side.label
    return t('results.compare.groupName', { column: side.spec.column, value: groupLabel(side.spec.column, side.label) })
  }
  return { sideA, sideB, periodLabel, groupLabel, sideName }
}
