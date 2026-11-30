import { describe, expect, it } from 'vitest'
import { dateColumn, growing, MIN_CELL, MIN_GROUP, OTHER, parseDate, SEGMENT_VALUES, segment, segmentColumns, themeKey, trend, type ItemContext, type ThemeItems } from '../../core/ai/segments'

// Segments and trends (#187, #202): one rule for counts everywhere, checked
// here with invented items. Every value is made up.

const items = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`)
const contexts = (groups: Record<string, number>, column = 'channel', extra: Record<string, string> = {}): ItemContext[] =>
  Object.entries(groups).flatMap(([value, n]) => items(`${value}-`, n).map(item => ({ item, attributes: { [column]: value, ...extra } })))

describe('segment columns', () => {
  it(`offers columns with ${SEGMENT_VALUES.min} to ${SEGMENT_VALUES.max} distinct values after cleaning, sorted, and no others`, () => {
    const list: ItemContext[] = [
      ...contexts({ Email: 3, Chat: 2 }),
      { item: 'x', attributes: { channel: 'Chat', note: 'free text one', id: '1' } },
      { item: 'y', attributes: { channel: 'Chat', note: 'free text two', id: '2', only: 'same' } },
      { item: 'z', attributes: { only: 'same' } },
    ]
    expect(segmentColumns(list)).toEqual(['channel', 'id', 'note'])
    const many = Array.from({ length: 21 }, (_, i) => ({ item: `m${i}`, attributes: { ref: `R${i}`, plan: i % 2 ? 'A' : 'B' } }))
    expect(segmentColumns(many)).toEqual(['plan'])
  })

  it('does not count values with a placeholder as distinct', () => {
    const list = [...contexts({ AT: 2 }, 'country'), { item: 'p', attributes: { country: '[NAME_1]' } }, { item: 'q', attributes: { country: 'c/o [NAME_2]' } }]
    expect(segmentColumns(list)).toEqual([])
    expect(segmentColumns([...list, ...contexts({ DE: 1 }, 'country')])).toEqual(['country'])
  })
})

describe('segments', () => {
  const themeA: ThemeItems = { kind: 'pains', name: 'Slow export', items: [...items('Email-', 7), ...items('Chat-', 3), ...items('Fax-', 4)] }
  const themeB: ThemeItems = { kind: 'jobs', name: 'Send invoices', items: [...items('Email-', 4), ...items('Chat-', 12)] }
  const list = [...contexts({ Email: 20, Chat: 15, Fax: 6, Post: 3 }), { item: 'ph', attributes: { channel: '[NAME_1]' } }, { item: 'none', attributes: {} }]
  const result = segment(list, 'channel', [themeA, themeB])

  it(`shows groups from ${MIN_GROUP} texts, the most texts first, and merges the rest and placeholder values into Other`, () => {
    expect(result.total).toBe(46)
    expect(result.withoutValue).toBe(1)
    expect(result.groups.map(group => [group.key, group.count])).toEqual([['Email', 20], ['Chat', 15], [OTHER, 10]])
    expect(result.other).toEqual({ count: 10, values: 3, shown: true })
    expect(result.hidden).toBe(0)
  })

  it('hides Other under the threshold and states the hidden count, which is the total minus the shown groups and the texts without a value', () => {
    const small = segment(contexts({ Email: 20, Fax: 6, Post: 3 }), 'channel', [themeA])
    expect(small.groups.map(group => group.key)).toEqual(['Email'])
    expect(small.other).toEqual({ count: 9, values: 2, shown: false })
    expect(small.hidden).toBe(9)
    expect(small.total - small.groups.reduce((sum, group) => sum + group.count, 0) - small.withoutValue).toBe(small.hidden)
  })

  it(`shows a theme's exact count and share within the group from ${MIN_CELL} texts, and nothing below`, () => {
    const email = result.groups.find(group => group.key === 'Email')!
    expect(email.cells.get(themeKey(themeA))).toEqual({ count: 7, share: 7 / 20 })
    expect(email.cells.get(themeKey(themeB))).toEqual({ count: undefined, share: undefined })
    const chat = result.groups.find(group => group.key === 'Chat')!
    expect(chat.cells.get(themeKey(themeB))).toEqual({ count: 12, share: 12 / 15 })
    expect(chat.cells.get(themeKey(themeA))).toEqual({ count: undefined, share: undefined })
  })

  it('never attaches texts to a group: only counts', () => {
    for (const group of result.groups) for (const cell of group.cells.values()) expect(Object.keys(cell).sort()).toEqual(['count', 'share'])
    expect(JSON.stringify(result)).not.toContain('Email-1')
  })
})

describe('dates', () => {
  it('parses ISO, dd.mm.yyyy and yyyy/mm/dd, and nothing ambiguous or invalid', () => {
    expect(parseDate('2026-03-09')).toBe('2026-03-09')
    expect(parseDate('2026-03-09T14:05:00Z')).toBe('2026-03-09')
    expect(parseDate('9.3.2026')).toBe('2026-03-09')
    expect(parseDate('2026/03/09')).toBe('2026-03-09')
    expect(parseDate('03/09/2026')).toBeUndefined()
    expect(parseDate('2026-02-30')).toBeUndefined()
    expect(parseDate('yesterday')).toBeUndefined()
    expect(parseDate('1899-12-31')).toBeUndefined()
  })

  it('takes the kept column where at least 90 % of the values parse, and counts the unparsed ones', () => {
    const list = Array.from({ length: 20 }, (_, i) => ({ item: `i${i}`, attributes: { created_at: i < 19 ? `2026-01-${String(i + 1).padStart(2, '0')}` : 'n/a', plan: 'A' } }))
    expect(dateColumn(list)).toEqual({ column: 'created_at', parsed: 19, unparsed: 1 })
    const noisy = list.map((context, i) => ({ ...context, attributes: { created_at: i < 17 ? context.attributes.created_at! : 'n/a' } }))
    expect(dateColumn(noisy)).toBeUndefined()
  })
})

describe('trends', () => {
  const dated = (dates: string[]) => dates.map((date, i) => ({ item: `d${i}`, attributes: { created_at: date } }))
  const theme: ThemeItems = { kind: 'pains', name: 'Login fails', items: ['d0', 'd1', 'd2', 'd3', 'd4', 'd30', 'd31', 'd32', 'd33', 'd34', 'd35', 'd36'] }

  it('groups by month over a long span, merges a small period into the previous one, and marks a lone small one', () => {
    const dates = [...Array.from({ length: 15 }, (_, i) => `2026-01-${String(i + 1).padStart(2, '0')}`), ...Array.from({ length: 4 }, () => '2026-02-10'), ...Array.from({ length: 12 }, () => '2026-04-05'), ...Array.from({ length: 3 }, () => '2026-06-01')]
    const result = trend(dated(dates), 'created_at', [theme])
    expect(result.unit).toBe('month')
    expect(result.periods.map(period => [period.key, period.count, period.tooFew])).toEqual([['2026-01', 19, false], ['2026-04', 15, false]])
    expect(result.periods[0]!.end).toBe('2026-02-10')
    expect(result.withoutDate).toBe(0)
  })

  it('groups by week under three months, from Monday', () => {
    const dates = [...Array.from({ length: 12 }, () => '2026-03-04'), ...Array.from({ length: 11 }, () => '2026-03-12')]
    const result = trend(dated(dates), 'created_at', [theme])
    expect(result.unit).toBe('week')
    expect(result.periods.map(period => [period.key, period.count])).toEqual([['2026-03-02', 12], ['2026-03-09', 11]])
  })

  it('lists growing and new themes only between two shown periods, from 5 texts in the later one', () => {
    const dates = [...Array.from({ length: 30 }, () => '2026-01-10'), ...Array.from({ length: 30 }, () => '2026-02-10')]
    const list = dated(dates)
    const result = trend(list, 'created_at', [theme])
    expect(growing([theme], result.periods)).toEqual([{ theme: themeKey(theme), kind: 'pains', name: 'Login fails', before: 5, after: 7, isNew: false }])
    const fresh: ThemeItems = { kind: 'gains', name: 'Dark mode', items: ['d40', 'd41', 'd42', 'd43', 'd44'] }
    expect(growing([fresh], result.periods)[0]).toMatchObject({ before: 0, after: 5, isNew: true })
    const few: ThemeItems = { kind: 'gains', name: 'Rare', items: ['d40', 'd41'] }
    expect(growing([few], result.periods)).toEqual([])
    expect(growing([theme], result.periods.slice(1))).toEqual([])
  })
})
