import { readFileSync } from 'node:fs'
import type { Page, Route } from '@playwright/test'
import Papa from 'papaparse'
import { connectAnthropic, expect, openSample, test } from './fixtures'

// Stage 3, slice 6 (#128): the first report. Playwright stands in for
// Anthropic with fixed answers, so every number on the page can be checked
// against what the answers said. The key is invented; nothing reaches Anthropic.
test.use({ allowedOrigins: ['https://api.anthropic.com'] })

type Sent = { id: string, text: string }
type Label = { id: string, label: string }

const contentOf = (route: Route) => JSON.parse(JSON.parse(route.request().postData()!).messages[0].content)
const reply = (route: Route, json: unknown) => route.fulfill({
  status: 200,
  contentType: 'application/json',
  headers: { 'access-control-allow-origin': '*' },
  body: JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(json) }], usage: { input_tokens: 100, output_tokens: 50 } }),
})

// Every text: the job "Export reports". Every third text: the pain "Slow
// exports" (strong), quoting its first 15 characters. The first two texts:
// the gain "Dark mode", which stays under five texts.
const number = (id: string) => Number(id.slice(1))
function tag(route: Route) {
  const { texts } = contentOf(route) as { texts: Sent[] }
  return reply(route, {
    texts: texts.map(({ id, text }) => ({
      id,
      jobs: [{ label: 'Export reports', intensity: 2, quote: '' }],
      pains: number(id) % 3 === 0 ? [{ label: 'Slow exports', intensity: 3, quote: text.slice(0, 15) }] : [],
      gains: number(id) <= 2 ? [{ label: 'Dark mode', intensity: 1, quote: '' }] : [],
      sentiment: 'negative',
      type: 'complaint',
    })),
  })
}

/** Each label its own theme, named after it. */
function merge(route: Route) {
  const { labels } = contentOf(route) as { labels: Label[] }
  return reply(route, { themes: labels.map(label => ({ name: label.label, labels: [label.id] })) })
}

async function analyzeSample(page: Page) {
  let requests = 0
  const texts: Sent[] = []
  await page.route('https://api.anthropic.com/**', (route) => {
    requests++
    const content = contentOf(route)
    if ('kind' in content) return merge(route)
    texts.push(...content.texts)
    return tag(route)
  })
  await page.goto('/app/')
  await openSample(page)
  await page.getByRole('button', { name: /^Find personal data in/ }).click()
  await expect(page).toHaveURL(/\/review\/$/)
  await page.getByRole('link', { name: 'Continue to analyze' }).last().click()
  await expect(page).toHaveURL(/\/analyze\/$/)
  await connectAnthropic(page)
  await page.getByLabel('I have checked these texts for names, or they contain none.').check()
  await page.getByRole('button', { name: /^Send \d+ cleaned texts to Anthropic$/ }).click()
  await page.getByRole('link', { name: 'Show the report' }).click()
  await expect(page).toHaveURL(/\/report\/$/)
  return { texts, requests: () => requests }
}

test('the report ranks jobs, pains and gains with numbers counted from the answers, and sends nothing', async ({ page }) => {
  const { texts, requests } = await analyzeSample(page)
  const sentBefore = requests()
  const total = texts.length
  const pains = texts.filter(({ id }) => number(id) % 3 === 0).length

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What customers said')
  await expect(page.getByText(`${total}`, { exact: true }).first()).toBeVisible()
  await expect(page.getByText('texts analyzed with Claude Haiku 5.5')).toBeVisible()
  await expect(page.getByText('A text can appear under several themes.')).toBeVisible()
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText(['On this page', 'Downloads', 'Three findings', 'Jobs', 'Pains', 'Gains', 'Opportunities', 'Segments', 'Over time', 'Compare', 'All themes'])
  await expect(page.getByRole('navigation', { name: 'Sections' }).getByRole('link')).toHaveText(['Jobs 1', 'Pains 1', 'Gains 1', 'Opportunities', 'Segments', 'Over time', 'Compare', 'All themes'])

  // The summary and the opportunities (#215) come from the same counts: the most frequent pain and job with their numbers, the pain as a question with its next step.
  const findings = page.getByRole('region', { name: 'Three findings' }).getByRole('listitem')
  await expect(findings.first()).toContainText(`The most frequent pain: “Slow exports”, in ${pains} of ${total} texts`)
  await expect(findings.nth(1)).toContainText(`The most frequent job: “Export reports”, in ${total} texts (100%)`)
  const opportunities = page.getByRole('region', { name: 'Opportunities' }).getByRole('listitem')
  await expect(opportunities).toHaveCount(1)
  await expect(opportunities.first()).toContainText('How might we take away “Slow exports”?')
  await expect(opportunities.first()).toContainText('Roadmap candidate')

  // Each kind is a table, one row per theme, with the numbers counted in code.
  const jobs = page.getByRole('region', { name: 'Jobs' })
  await expect(jobs.getByRole('columnheader')).toHaveText(['Theme', 'Texts', 'Share', 'Intensity'])
  const job = jobs.getByRole('row').filter({ hasText: 'Export reports' })
  await expect(job.getByRole('cell')).toHaveText(['Export reports', `${total}`, '100%', /^Moderate 2\.0/])

  const pain = page.getByRole('region', { name: 'Pains' }).getByRole('row').filter({ hasText: 'Slow exports' })
  await expect(pain.getByRole('cell')).toHaveText(['Slow exports', `${pains}`, `${Math.round(pains / total * 100)}%`, /^Strong 3\.0/])

  // The evidence opens in the drawer, with focus on its heading.
  const theme = pain.getByRole('button', { name: 'Slow exports' })
  await theme.click()
  await expect(theme).toHaveAttribute('aria-expanded', 'true')
  const drawer = page.getByRole('region', { name: 'Slow exports' })
  await expect(drawer.getByRole('heading', { level: 2 })).toBeFocused()
  await expect(drawer).toContainText('Pains')
  // The numbers, then the counts of sentiment and type as text: every stand-in answer is negative and a complaint.
  await expect(drawer.getByRole('definition')).toHaveText([`${pains}`, `${Math.round(pains / total * 100)}%`, /^Strong 3\.0/, `negative ${pains}`, `complaint ${pains}`])
  // Three quotes, from the first texts with the pain, each word for word in its text.
  await expect(drawer.locator('q')).toHaveCount(3)
  const first = texts.find(({ id }) => number(id) % 3 === 0)!
  await expect(drawer.locator('q').first()).toHaveText(first.text.slice(0, 15).trim())

  // Its source opens the whole text as it was sent.
  const source = drawer.getByRole('button', { name: /^Row \d+$/ }).first()
  await source.click()
  await expect(source).toHaveAttribute('aria-expanded', 'true')
  await expect(drawer.locator(`#${await source.getAttribute('aria-controls')}`)).toContainText(first.text.replace(/\s+/g, ' ').slice(0, 40))

  await drawer.getByRole('button', { name: `All ${pains} texts` }).click()
  await expect(drawer.getByRole('button', { name: /^Row \d+$/ })).toHaveCount(3 + pains)

  // Escape closes it and returns focus to the theme.
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveCount(0)
  await expect(theme).toBeFocused()

  // Under five texts: listed apart, by name and count, its evidence in the drawer too.
  const gains = page.getByRole('region', { name: 'Gains' })
  await expect(gains.getByRole('heading', { level: 3 })).toHaveText('1 more gain, found in fewer than 5 texts')
  await expect(gains.getByRole('table')).toHaveCount(0)
  await gains.getByRole('button', { name: 'Dark mode 2 texts' }).click()
  const few = page.getByRole('region', { name: 'Dark mode' })
  await expect(few).toContainText('No quote was found word for word for this theme.')
  await expect(few).not.toContainText('Share')
  await few.getByRole('button', { name: 'Close details' }).click()
  await expect(gains.getByRole('button', { name: 'Dark mode 2 texts' })).toBeFocused()

  expect(requests()).toBe(sentBefore)
})

test('every bar uses one scale across jobs, pains and gains', async ({ page }) => {
  const { texts } = await analyzeSample(page)
  const pains = texts.filter(({ id }) => number(id) % 3 === 0).length
  const bars = page.getByRole('main').locator('table svg[data-value]')
  // The job is in every text: the largest share, a full bar. The pain's bar is its share of that.
  await expect(bars.first()).toHaveAttribute('data-value', '1')
  expect(Number(await bars.nth(1).getAttribute('data-value'))).toBeCloseTo(pains / texts.length, 5)
  // The tiles above: each kind's share of the three themes found (#235).
  const tiles = page.getByRole('main').locator('a[href^="#"] svg[data-value]')
  await expect(tiles).toHaveCount(3)
  for (const tile of await tiles.all()) expect(Number(await tile.getAttribute('data-value'))).toBeCloseTo(1 / 3, 5)
})

/** The WCAG contrast ratio of two rgb() colours, as computed by the browser. */
function contrast(a: string, b: string) {
  const luminance = (color: string) => {
    const [r, g, b] = color.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number).map(v => v / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  }
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

for (const scheme of ['light', 'dark'] as const) {
  test(`in ${scheme} mode the bars stand out from the page and their track, and every bar has its number beside it`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme })
    await analyzeSample(page)
    const bars = page.getByRole('main').locator('table svg[data-value]')
    await expect(bars.first()).toBeVisible()
    const colours = await bars.first().evaluate((svg) => {
      const [track, bar] = [...svg.querySelectorAll('rect')].map(rect => getComputedStyle(rect).fill)
      return { track: track!, bar: bar!, page: getComputedStyle(document.body).backgroundColor }
    })
    expect(contrast(colours.bar, colours.page)).toBeGreaterThanOrEqual(3)
    expect(contrast(colours.bar, colours.track)).toBeGreaterThanOrEqual(3)
    // Decoration only: hidden from screen readers, and the share is written in the same cell,
    // on its own or after a count ("20 100%" in the segment tables, #203).
    for (const bar of await bars.all()) {
      await expect(bar).toHaveAttribute('aria-hidden', 'true')
      await expect(bar.locator('xpath=ancestor::td[1]')).toHaveText(/^(\d+ )?\d+(\.\d+)?\s?%$/)
    }
  })
}

// Segments and trends (#187, #203): every number on the page is checked
// against the sample file's kept columns and the stand-in answers above.
const sampleRows = Papa.parse(readFileSync('data/sample/support-tickets.csv', 'utf8'), { header: true, skipEmptyLines: true }).data as Array<Record<string, string>>
const byChannel = (pick: (index: number) => boolean) => {
  const counts = new Map<string, number>()
  sampleRows.forEach((row, index) => {
    if (pick(index + 1)) counts.set(row.channel!, (counts.get(row.channel!) ?? 0) + 1)
  })
  return counts
}

test('segments: the strongest themes by one kept column at a time, with counts from 5 texts, Other, the disclosure and the accuracy link', async ({ page }) => {
  const { texts } = await analyzeSample(page)
  const total = texts.length
  const all = byChannel(() => true)
  const pains = byChannel(index => index % 3 === 0)
  const section = page.getByRole('region', { name: 'Segments' })
  await expect(section.getByRole('heading', { level: 2 })).toHaveText('Segments')
  await expect(section).toContainText(`counted in this browser from ${total} texts`)
  // The columns kept as they are, with 2 to 20 distinct values: channel, country, plan and rating; never the id or the date.
  const control = section.getByRole('group')
  await expect(control.locator('label')).toHaveText(['channel', 'country', 'plan', 'rating'])
  await expect(control.getByRole('radio', { name: 'channel' })).toBeChecked()
  // One column per group with its count, the most texts first.
  const headers = section.getByRole('columnheader')
  const expectedGroups = [...all].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  await expect(headers).toHaveText(['Theme', `All texts ${total}`, ...expectedGroups.map(([channel, count]) => `${channel} ${count}`)])
  // The job is in every text: its count in every group is the group's size. The pain shows from 5 texts; the gain (2 texts) is under 5 overall and has no row.
  const job = section.getByRole('row').filter({ hasText: 'Export reports' })
  await expect(job.getByRole('cell').first()).toContainText(`${total} 100%`)
  for (const [index, [channel, count]] of expectedGroups.entries()) {
    await expect(job.getByRole('cell').nth(index + 1)).toContainText(`${count} 100%`)
    const pain = section.getByRole('row').filter({ hasText: 'Slow exports' }).getByRole('cell').nth(index + 1)
    const expected = pains.get(channel) ?? 0
    if (expected >= 5) await expect(pain).toContainText(`${expected} ${Math.round(expected / count * 100)}%`)
    else await expect(pain).toHaveText('fewer than 5')
  }
  await expect(section.getByRole('row').filter({ hasText: 'Dark mode' })).toHaveCount(0)
  await expect(section).toContainText('can sometimes be worked out by subtraction, but never which texts they are')
  await expect(section.getByRole('link', { name: 'how accurate the analysis is' })).toHaveAttribute('href', '/accuracy/')
  // Another column: the groups change, the total does not.
  await control.locator('label', { hasText: 'plan' }).click()
  await expect(control.getByRole('radio', { name: 'plan' })).toBeChecked()
  const plans = new Set(sampleRows.map(row => row.plan))
  await expect(section.getByRole('columnheader')).toHaveCount(2 + plans.size)
  await expect(section.getByRole('columnheader').nth(1)).toHaveText(`All texts ${total}`)
  // The sidebar leads to both sections.
  await expect(page.getByRole('navigation', { name: 'Sections' }).getByRole('link')).toHaveText(['Jobs 1', 'Pains 1', 'Gains 1', 'Opportunities', 'Segments', 'Over time', 'Compare', 'All themes'])
})

test('trends: by month from the date column, the texts per period, cells from 5 texts, and what grew since the period before', async ({ page }) => {
  const { texts } = await analyzeSample(page)
  const months = new Map<string, number>()
  for (const row of sampleRows) months.set(row.created_at!.slice(0, 7), (months.get(row.created_at!.slice(0, 7)) ?? 0) + 1)
  const section = page.getByRole('region', { name: 'Over time' })
  await expect(section).toContainText('By month, from the created_at column.')
  // One row per month (every month of the sample has at least 10 texts), with its count; the job is in every text.
  const rows = section.getByRole('rowgroup').last().getByRole('row')
  await expect(rows).toHaveCount(months.size)
  const sorted = [...months].sort(([a], [b]) => a.localeCompare(b))
  for (const [index, [, count]] of sorted.entries()) {
    const cells = rows.nth(index).getByRole('cell')
    await expect(cells.first()).toHaveText(String(count))
    await expect(cells.nth(1)).toContainText(`${count} 100%`)
  }
  // Nothing grew: the job is in every text of every period, the pain's share is a third of each, the gain is under 5.
  await expect(section.getByRole('heading', { level: 3 })).toHaveText(/^More often than in /)
  await expect(section).toContainText('A change between two periods, never a forecast.')
  expect(texts.length).toBe(sampleRows.length)
})

test('compare: two periods by default, any period or group on either side, counts per theme under the same rules, and the difference in share', async ({ page }) => {
  const { texts } = await analyzeSample(page)
  const total = texts.length
  const months = new Map<string, number>()
  for (const row of sampleRows) months.set(row.created_at!.slice(0, 7), (months.get(row.created_at!.slice(0, 7)) ?? 0) + 1)
  const sorted = [...months].sort(([a], [b]) => a.localeCompare(b))
  const [[, countA], [, countB]] = sorted.slice(-2) as [[string, number], [string, number]]
  const section = page.getByRole('region', { name: 'Compare' })
  await expect(section.getByRole('heading', { level: 2 })).toHaveText('Compare')
  await expect(section).toContainText('a group needs 10 texts, a count is shown from 5')
  // The last two months to start with, each with its texts; the job is in every text on both sides, so its difference is nil.
  const sides = section.getByRole('combobox')
  await expect(sides).toHaveCount(2)
  await expect(sides.nth(0)).toHaveValue(`period:${sorted[sorted.length - 2]![0]}`)
  await expect(sides.nth(1)).toHaveValue(`period:${sorted[sorted.length - 1]![0]}`)
  await expect(section).toContainText(`, ${countA} texts, against `)
  await expect(section).toContainText(`, ${countB} texts.`)
  const job = section.getByRole('row').filter({ hasText: 'Export reports' })
  await expect(job.getByRole('cell').nth(0)).toContainText(`${countA} 100%`)
  await expect(job.getByRole('cell').nth(1)).toContainText(`${countB} 100%`)
  await expect(job.getByRole('cell').nth(2)).toHaveText('±0%')
  // A group of a column on side B: the sentence and the header follow.
  const channels = byChannel(() => true)
  const [channel, channelCount] = [...channels].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]!
  await sides.nth(1).selectOption(`segment:channel:${channel}`)
  await expect(section).toContainText(`against ${channel} (channel), ${channelCount} texts.`)
  await expect(section.getByRole('columnheader').nth(2)).toContainText(`${channel} (channel)`)
  await expect(job.getByRole('cell').nth(1)).toContainText(`${channelCount} 100%`)
  // The same side twice compares nothing.
  await sides.nth(0).selectOption(`segment:channel:${channel}`)
  await expect(section).toContainText('Choose two different groups to compare.')
  expect(total).toBe(sampleRows.length)
})

test('all themes: one sortable table of every theme from 5 texts, narrowed by filters, a row opening the drawer', async ({ page }) => {
  const { texts } = await analyzeSample(page)
  const total = texts.length
  const pains = texts.filter(({ id }) => number(id) % 3 === 0).length
  const section = page.getByRole('region', { name: 'All themes' })
  await expect(section.getByRole('heading', { level: 2 })).toHaveText('All themes')
  // The job (every text) and the pain (a third); the gain with 2 texts is under 5 and has no row.
  const rows = section.getByRole('rowgroup').last().getByRole('row')
  await expect(rows).toHaveCount(2)
  await expect(section).toContainText('2 of 2 themes')
  await expect(rows.nth(0).getByRole('rowheader')).toHaveText('Export reports')
  await expect(rows.nth(0).getByRole('cell').nth(1)).toHaveText(String(total))
  await expect(rows.nth(0).getByRole('cell').nth(2)).toHaveText('100%')
  await expect(rows.nth(1).getByRole('rowheader')).toHaveText('Slow exports')
  await expect(rows.nth(1).getByRole('cell').nth(1)).toHaveText(String(pains))
  // Sorting by texts ascending puts the pain first; the header says how it is sorted.
  await section.getByRole('button', { name: 'Texts' }).click()
  await expect(section.getByRole('columnheader', { name: 'Texts' })).toHaveAttribute('aria-sort', 'ascending')
  await expect(rows.nth(0).getByRole('rowheader')).toHaveText('Slow exports')
  // Filters narrow the rows and the count says so.
  await section.getByLabel('Kind', { exact: true }).selectOption('gains')
  await expect(section).toContainText('0 of 2 themes')
  await expect(section).toContainText('No theme matches these filters.')
  await section.getByLabel('Kind', { exact: true }).selectOption('pains')
  await expect(rows).toHaveCount(1)
  // A row opens the same drawer as the ranked sections.
  await rows.nth(0).getByRole('button', { name: 'Slow exports' }).click()
  await expect(page.getByRole('region', { name: 'Slow exports' })).toBeVisible()
})

test('at 768 px the segment tables scroll inside their own box, never the page, in English and German', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 })
  await analyzeSample(page)
  for (const language of ['en', 'de'] as const) {
    if (language === 'de') {
      await page.getByRole('button', { name: 'German' }).click()
      await expect(page.getByRole('region', { name: 'Segmente' }).getByRole('heading', { level: 2 })).toHaveText('Segmente')
      await expect(page.getByRole('region', { name: 'Im Zeitverlauf' })).toContainText('Nach Monat, aus der Spalte created_at.')
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(768)
  }
})

test('the report exports the themes as CSV and itself as Markdown, from the cleaned texts only (#204)', async ({ page }) => {
  const { texts } = await analyzeSample(page)
  const [csvFile] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download the themes as CSV' }).click()])
  expect(csvFile.suggestedFilename()).toBe('support-tickets_themes.csv')
  const csv = readFileSync(await csvFile.path(), 'utf8')
  const lines = csv.replace(/^\uFEFF/, '').split('\r\n')
  // Painfold's own columns, then the file's kept and checked short columns as they appear, then the themes.
  expect(lines[0]).toMatch(/^painfold_id,row,text,/)
  expect(lines[0]).toMatch(/,Jobs,Pains,Gains,sentiment,type$/)
  for (const column of ['channel', 'plan', 'country', 'created_at', 'rating']) expect(lines[0]).toContain(`,${column},`)
  expect(lines).toHaveLength(texts.length + 2)
  expect(lines[1]).toMatch(/^t1,1,/)
  expect(csv).toContain('Export reports (Moderate)')
  // Cleaned text only: the sample's addresses are placeholders here, never the values.
  expect(csv).toContain('[EMAIL_')
  expect(csv).not.toMatch(/@example\.(com|org|net)/)

  const [mdFile] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download the report as Markdown' }).click()])
  expect(mdFile.suggestedFilename()).toBe('support-tickets_report.md')
  const md = readFileSync(await mdFile.path(), 'utf8')
  expect(md.startsWith(`# What customers said\n\n${texts.length} texts analyzed with Claude Haiku 5.5.`)).toBe(true)
  expect(md).toContain('## Jobs\n')
  expect(md).toContain('| Export reports | ')
  expect(md).toContain('## Segments\n')
  expect(md).toContain('### By channel\n')
  expect(md).toContain('## Over time\n')
  expect(md).toContain('## Privacy report\n')
  expect(md).toContain('Only the cleaned text you approved was sent, to Anthropic, Claude Haiku 5.5, straight from this browser to api.anthropic.com.')
  expect(md).toContain('https://painfold.com/accuracy/')
  expect(md).not.toMatch(/@example\.(com|org|net)/)
})

test('the Jira and Notion files hold one row per theme from 5 texts, with the numbers, quotes and next step, and never an original value', async ({ page }) => {
  const { texts } = await analyzeSample(page)
  const total = texts.length
  const read = async (name: string) => {
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()])
    const chunks: Buffer[] = []
    for await (const chunk of await download.createReadStream()) chunks.push(chunk as Buffer)
    return { file: download.suggestedFilename(), rows: Papa.parse<Record<string, string>>(Buffer.concat(chunks).toString('utf8').replace(/^\uFEFF/, ''), { header: true, skipEmptyLines: true }).data }
  }
  const jira = await read('Download the themes for Jira (CSV)')
  expect(jira.file).toBe('support-tickets_themes_jira.csv')
  expect(Object.keys(jira.rows[0]!)).toEqual(['Summary', 'Issue Type', 'Description', 'Labels', 'Priority'])
  // The job is in every text (strong theme); the pain in a third; the gain (2 texts) is under 5 and has no row.
  expect(jira.rows.map(row => row.Summary)).toEqual(['Export reports', 'Slow exports'])
  expect(jira.rows[0]!.Description).toContain(`Jobs: ${total} texts (100%)`)
  expect(jira.rows[0]!.Labels).toBe('painfold jobs')
  expect(jira.rows[1]!.Description).toContain('How might we take away')
  expect(jira.rows[1]!.Description).toMatch(/Suggested next step: /)
  expect(jira.rows[1]!.Labels).toMatch(/^painfold pains (investigate|quickFix|roadmap)$/)
  expect(['Low', 'Medium', 'High']).toContain(jira.rows[1]!.Priority)
  const notion = await read('Download the themes for Notion (CSV)')
  expect(notion.file).toBe('support-tickets_themes_notion.csv')
  expect(Object.keys(notion.rows[0]!)).toEqual(['Name', 'Kind', 'Texts', 'Share', 'Intensity', 'Next step', 'Quotes', 'Question'])
  expect(notion.rows.map(row => [row.Name, row.Kind, row.Texts])).toEqual([['Export reports', 'Jobs', String(total)], ['Slow exports', 'Pains', String(texts.filter(({ id }) => number(id) % 3 === 0).length)]])
  expect(notion.rows[1]!.Quotes!.split('\n').length).toBeGreaterThan(0)
  // Never an original value: the sample's names and emails were cleaned before the analysis.
  const everything = JSON.stringify([jira.rows, notion.rows])
  for (const row of sampleRows) {
    expect(everything).not.toContain(row.customer_email!)
    expect(everything).not.toContain(row.customer_name!)
  }
})

/** Opens the report after the review, before any analysis: reachable only by going back and forth in history. */
async function reportBeforeAnalysis(page: Page, start = '/app/') {
  await page.goto(start)
  await openSample(page)
  await page.getByRole('button', { name: start === '/app/' ? /^Find personal data in/ : /^Personenbezogene Daten in/ }).click()
  await expect(page).toHaveURL(/\/review\/$/)
  await page.evaluate(path => (document.querySelector('#__nuxt') as unknown as { __vue_app__: { config: { globalProperties: { $router: { push: (to: string) => Promise<void> } } } } }).__vue_app__.config.globalProperties.$router.push(path), `${start.replace(/app\/$/, '')}report/`)
}

test('reviewed but not analyzed yet, the report says why and leads to Analyze', async ({ page }) => {
  await reportBeforeAnalysis(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('No report yet')
  // The empty page keeps the workspace around it: the steps stay in view, with Analyze reachable from the sidebar too.
  const sidebar = page.getByRole('complementary', { name: 'Sections and the cleaned file' })
  await expect(sidebar.getByRole('link', { name: 'Analyze' })).toBeVisible()
  await page.getByRole('link', { name: 'Go to Analyze' }).click()
  await expect(page).toHaveURL(/\/analyze\/$/)
})

test('without a reviewed file, a direct link leads to the start page', async ({ page }) => {
  await page.goto('/report/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Find what hurts your customers. Without exposing who they are.')
})

test('the German report uses the German terms', async ({ page }) => {
  await reportBeforeAnalysis(page, '/de/app/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Noch kein Bericht')
  await expect(page.getByRole('link', { name: 'Zur Analyse' })).toBeVisible()
})

test('the report is step 4 and offers the cleaned file too', async ({ page }) => {
  await analyzeSample(page)
  const steps = page.getByRole('navigation', { name: 'Steps' })
  await expect(steps.getByRole('listitem')).toHaveText([/Import/, /Review/, /Analyze/, /Report/])
  await expect(steps.locator('[aria-current="step"]')).toHaveText(/Report/)
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download the cleaned file' }).click()])
  expect(download.suggestedFilename()).toBe('support-tickets_cleaned.csv')
})

test('at 768 px the report has the top bar, the sidebar above the tables and no sideways scroll; the drawer floats', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 })
  await analyzeSample(page)
  await expect(page.getByRole('navigation', { name: 'Steps' }).getByRole('listitem')).toHaveCount(4)
  await expect(page.getByRole('complementary', { name: 'Sections and the cleaned file' })).toBeVisible()
  await page.getByRole('region', { name: 'Pains' }).getByRole('button', { name: 'Slow exports' }).click()
  await expect(page.getByRole('region', { name: 'Slow exports' })).toBeVisible()
  for (const language of ['en', 'de']) {
    // After the analysis the top bar counts kilobytes, rounded, so German fits too.
    await expect(page.getByRole('button', { name: /What leaves your browser|Was Ihren Browser verlässt/ })).toContainText(/\d+ kB/)
    if (language === 'de') {
      await page.getByRole('button', { name: 'German' }).click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Was Ihre Kunden sagen')
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(768)
  }
})
