import { describe, expect, it } from 'vitest'
import { compare, compareOptions, defaultSides } from '../../core/ai/compare'
import { itemsOfGroup, MIN_CELL, MIN_GROUP, OTHER, type ItemContext, type ThemeItems } from '../../core/ai/segments'

// Compare (#293): two groups side by side, counted under the report's rules.
// Every value here is invented.

const items = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`)
/** Texts per channel, two groups also dated (more than 90 days apart, so the trend goes by month); Phone has no date. */
const MONTHS: Record<string, string> = { Chat: '2026-01-15', Email: '2026-04-15' }
const contexts = (groups: Record<string, number>): ItemContext[] =>
  Object.entries(groups).flatMap(([value, n]) => items(`${value}-`, n).map(item => ({ item, attributes: { channel: value, created: MONTHS[value] ?? '' } })))
const theme = (kind: string, name: string, ...groups: Array<[string, number]>): ThemeItems =>
  ({ kind, name, items: groups.flatMap(([prefix, n]) => items(`${prefix}-`, n)) })

const list = contexts({ Chat: 20, Email: 40, Phone: 3 })
const themes = [
  theme('pain', 'Slow replies', ['Chat', 10], ['Email', 8]),
  theme('gain', 'Clear invoices', ['Chat', 2], ['Email', 20]),
  theme('job', 'Reach support', ['Chat', 6], ['Email', 6]),
  theme('pain', 'Rare complaint', ['Chat', 1], ['Email', 2]),
]

describe('compareOptions and defaultSides', () => {
  it('offers the periods shown on their own and the segment columns with two groups or more', () => {
    const options = compareOptions(list, themes)
    expect(options.periods.map(period => period.key)).toEqual(['2026-01', '2026-04'])
    expect(options.unit).toBe('month')
    expect(options.segments.map(entry => [entry.column, entry.groups.map(group => group.key)])).toEqual([['channel', ['Email', 'Chat']]])
  })

  it('starts with the last two periods, else the two largest groups of the first column, else nothing', () => {
    expect(defaultSides(compareOptions(list, themes))).toEqual([{ kind: 'period', key: '2026-01' }, { kind: 'period', key: '2026-04' }])
    const undated = list.map(context => ({ ...context, attributes: { channel: context.attributes.channel! } }))
    expect(defaultSides(compareOptions(undated, themes))).toEqual([{ kind: 'segment', column: 'channel', value: 'Email' }, { kind: 'segment', column: 'channel', value: 'Chat' }])
    expect(defaultSides(compareOptions(contexts({ Chat: 20 }), themes))).toBeUndefined()
  })
})

describe('compare', () => {
  it('puts two segment groups side by side, sorted by the difference in share, with the rules for cells', () => {
    const result = compare({ kind: 'segment', column: 'channel', value: 'Chat' }, { kind: 'segment', column: 'channel', value: 'Email' }, list, themes)!
    expect([result.a.count, result.b.count]).toEqual([20, 40])
    // Largest difference first; a theme without a share on one side comes last; one under 5 on both sides is left out and counted.
    expect(result.themes.map(entry => entry.name)).toEqual(['Slow replies', 'Reach support', 'Clear invoices'])
    expect(result.hiddenThemes).toBe(1)
    const invoices = result.themes[2]!
    // Chat has 2 texts on it: under MIN_CELL, so no count, no share, no difference.
    expect(invoices.a).toEqual({ count: undefined, share: undefined })
    expect(invoices.b).toEqual({ count: 20, share: 0.5 })
    expect(invoices.difference).toBeUndefined()
    const slow = result.themes[0]!
    expect(slow.a).toEqual({ count: 10, share: 0.5 })
    expect(slow.b).toEqual({ count: 8, share: 0.2 })
    expect(slow.difference).toBeCloseTo(-0.3)
    expect(MIN_CELL).toBe(5)
  })

  it('compares two periods with their dates', () => {
    const result = compare({ kind: 'period', key: '2026-01' }, { kind: 'period', key: '2026-04' }, list, themes)!
    expect(result.a).toMatchObject({ label: '2026-01', start: '2026-01-15', end: '2026-01-15', count: 20 })
    expect(result.b).toMatchObject({ label: '2026-04', count: 40 })
    expect(result.themes[0]!.name).toBe('Slow replies')
  })

  it('refuses a side under MIN_GROUP texts, a missing side, and the same side twice', () => {
    expect(compare({ kind: 'segment', column: 'channel', value: 'Phone' }, { kind: 'segment', column: 'channel', value: 'Email' }, list, themes)).toBeUndefined()
    expect(compare({ kind: 'period', key: '2026-09' }, { kind: 'period', key: '2026-04' }, list, themes)).toBeUndefined()
    expect(compare({ kind: 'period', key: '2026-04' }, { kind: 'period', key: '2026-04' }, list, themes)).toBeUndefined()
    expect(MIN_GROUP).toBe(10)
  })

  it('counts the Other group as the placeholder values and the small groups together', () => {
    const withOther = [...list, ...items('Masked-', 8).map(item => ({ item, attributes: { channel: '[NAME_1]', created: '' } }))]
    expect(itemsOfGroup(withOther, 'channel', OTHER).size).toBe(11)
    const result = compare({ kind: 'segment', column: 'channel', value: OTHER }, { kind: 'segment', column: 'channel', value: 'Email' }, withOther, themes)!
    expect(result.a).toMatchObject({ label: OTHER, count: 11 })
  })
})
