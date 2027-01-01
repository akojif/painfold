import { readFileSync } from 'node:fs'
import { addRates, publishedAnalysis } from '../../app/utils/analysis-accuracy'
import type { AnalysisResults } from '../../scripts/analysis-results'
import type { AccuracyData } from '../../scripts/eval'
import { expect, test } from './fixtures'

// The Accuracy page of Francis's design (2026-12-19) shows the eval output in
// data/eval/accuracy.json and the published analysis runs; the expected
// numbers here are computed from those files, so the test checks the page,
// not a copy of the numbers. Both languages are added up, as the page does.
const data = JSON.parse(readFileSync(new URL('../../data/eval/accuracy.json', import.meta.url), 'utf8')) as AccuracyData
type Counts = { found: number, labelled: number }
type Score = Counts & { detected: number, correct: number }
const both = (counts: { de: Counts, en: Counts }) => (counts.de.found + counts.en.found) / (counts.de.labelled + counts.en.labelled)
const bothScore = (counts: { de: Score, en: Score }): Score => ({ found: counts.de.found + counts.en.found, labelled: counts.de.labelled + counts.en.labelled, detected: counts.de.detected + counts.en.detected, correct: counts.de.correct + counts.en.correct })
const percent = (share: number) => `${Math.round(share * 100)}%`
const groups = data.names.groups
const overall = groups.reduce((sum, group) => sum + data.names.removal[group]!.de.found + data.names.removal[group]!.en.found, 0) / data.names.total
const weakest = Math.min(...groups.map(group => both(data.names.removal[group]!)))
const GROUP_NAMES: Record<string, string> = { 'german-speaking': 'German-speaking', 'english': 'English', 'bosnian-serbian-croatian': 'Bosnian, Serbian, Croatian', 'turkish': 'Turkish', 'romanian': 'Romanian', 'hungarian': 'Hungarian', 'polish': 'Polish', 'ukrainian': 'Ukrainian', 'arabic': 'Arabic', 'afghan': 'Afghan', 'african': 'African', 'south-asian': 'South Asian', 'east-asian': 'East Asian' }

test('is prerendered and opens with one plain sentence', async ({ page, request }) => {
  const html = await (await request.get('/accuracy/')).text()
  expect(html).toContain(`Out of 100 names in your feedback, Painfold removes about ${Math.round(overall * 100)}.`)
  await page.goto('/accuracy/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^How well it works\./)
  await expect(page).toHaveTitle('Accuracy, Painfold')
})

test('shows the figures and the Stage 2 status from the eval output', async ({ page }) => {
  await page.goto('/accuracy/')
  const top = page.locator('#accuracy-top')
  const figures = top.locator('dl')
  await expect(figures.getByRole('definition').filter({ hasText: percent(overall) })).toHaveCount(1)
  await expect(figures).toContainText(`of names removed — at least ${percent(weakest)} in every one of 13 name-origin groups`)
  await expect(figures.getByRole('definition').filter({ hasText: percent(both(data.sets['hard-cases'].any)) })).toHaveCount(1)
  await expect(figures).toContainText('of the values in the hard cases removed: disguised, pasted, unusual')
  await expect(top).toContainText(weakest >= data.target ? `at least ${percent(data.target)} of names removed in every group — met.` : '— not met yet.')
})

test('lists every name-origin group with its removal recall, against the target', async ({ page }) => {
  await page.goto('/accuracy/')
  const rows = page.getByRole('region', { name: 'Names from every community' }).getByRole('listitem')
  await expect(rows).toHaveCount(13)
  for (const group of groups) {
    const share = both(data.names.removal[group]!)
    const row = rows.filter({ hasText: new RegExp(`^${GROUP_NAMES[group]}`) })
    await expect(row).toContainText(percent(share))
    // Below the target the page says so in words (for screen readers; the bar turns red), never by colour alone.
    if (share < data.target) await expect(row).toContainText('below target')
    else await expect(row).not.toContainText('below target')
  }
  await expect(page.getByRole('region', { name: 'Names from every community' })).toContainText(`${data.names.total} test names in 13 groups`)
  // Every bar on the page is decoration beside a written number.
  for (const bar of await page.locator('main svg[data-value]').all()) await expect(bar).toHaveAttribute('aria-hidden', 'true')
})

test('the hard cases table shows found and correct per kind, and the other formats their shares', async ({ page }) => {
  await page.goto('/accuracy/')
  const table = page.getByRole('region', { name: 'Other personal data' }).getByRole('table')
  for (const [type, label] of [['EMAIL', 'Email addresses'], ['PHONE', 'Phone numbers'], ['NAME', 'Names']] as const) {
    const score = bothScore(data.sets['hard-cases'].types[type] as { de: Score, en: Score })
    const row = table.getByRole('row').filter({ hasText: new RegExp(`^${label}`) })
    await expect(row.getByRole('cell').nth(0)).toHaveText(percent(score.found / score.labelled))
    await expect(row.getByRole('cell').nth(1)).toHaveText(score.detected === 0 ? '–' : percent(score.correct / score.detected))
  }
  const formats = page.getByRole('region', { name: 'Same file, other formats' })
  const transcriptNames = bothScore(data.sets.transcripts.types.NAME as { de: Score, en: Score })
  await expect(formats.getByRole('definition').filter({ hasText: percent(transcriptNames.found / transcriptNames.labelled) }).first()).toBeVisible()
  await expect(formats).toContainText(`names in ${data.transcripts.count} interview transcripts`)
  await expect(formats).toContainText(`names in ${data.documents.count} Word documents`)
  await expect(formats).toContainText(`names in the same ${data.pdfs.count} documents as PDFs`)
  await expect(formats).toContainText(percent(both(data.transcripts.speakers)))
  await expect(formats).toContainText(percent(both(data.documents.metadataKept)))
  const warnings = Object.values(data.indirect)
  const flagged = warnings.reduce((sum, counts) => sum + counts.de.found + counts.en.found, 0) / warnings.reduce((sum, counts) => sum + counts.de.labelled + counts.en.labelled, 0)
  await expect(page.getByRole('region', { name: 'Could identify someone' })).toContainText(`${percent(flagged)} of the ${warnings.reduce((sum, counts) => sum + counts.de.labelled + counts.en.labelled, 0)} test warnings flagged`)
})

// The analysis evaluation (#129): published once a test run is scored and mapped.
const analysis = publishedAnalysis(JSON.parse(readFileSync(new URL('../../data/eval/analysis/results.json', import.meta.url), 'utf8')) as AnalysisResults)
const analysisRuns = Object.values(analysis.runs)

test('the second tab shows how well jobs, pains and gains are found, under the right theme and in the right texts', async ({ page }) => {
  await page.goto('/accuracy/')
  await page.getByRole('tab', { name: 'Jobs, pains and gains' }).click()
  const section = page.getByRole('region', { name: 'Jobs, pains and gains', exact: true })
  if (analysisRuns.length === 0) {
    await expect(section).toContainText('Not measured yet.')
    return
  }
  await expect(section).toContainText(`${analysisRuns.reduce((sum, run) => sum + run.texts, 0)} hand-labeled texts`)
  const pains = addRates(analysisRuns.map(run => run.scores.tags.pains.recall))
  await expect(page.locator('#accuracy-top')).toContainText(`${percent(pains.hits / pains.of)}`)
  const painsRow = section.locator('#kind-pains')
  await expect(painsRow).toContainText(percent(pains.hits / pains.of))
  await expect(painsRow).toContainText(`${pains.of} mentions`)
  await page.getByRole('button', { name: 'In the right texts' }).click()
  const presence = addRates(analysisRuns.map(run => run.scores.presence.pains.recall))
  await expect(painsRow).toContainText(percent(presence.hits / presence.of))
  await expect(painsRow).toContainText(`${presence.of} texts`)
  const sentiment = addRates(analysisRuns.map(run => run.scores.sentiment.correct))
  await expect(page.getByRole('definition').filter({ hasText: percent(sentiment.hits / sentiment.of) }).first()).toBeVisible()
  await expect(page.getByText('sentiment correct')).toBeVisible()
})

test('the known gaps show three each, the rest on request, and say who wrote the texts', async ({ page }) => {
  await page.goto('/accuracy/')
  const gaps = page.getByRole('region', { name: 'Known gaps' })
  const pii = gaps.locator('#gaps-pii')
  await expect(pii.getByRole('listitem')).toHaveCount(3)
  await expect(pii.getByRole('listitem').filter({ hasText: 'The test texts are synthetic' })).toHaveCount(1)
  const all = gaps.getByRole('button', { name: /^Show all \d+$/ }).first()
  const total = Number((await all.innerText()).match(/\d+/)![0])
  await all.click()
  await expect(pii.getByRole('listitem')).toHaveCount(total)
  await gaps.getByRole('button', { name: 'Show fewer' }).first().click()
  await expect(pii.getByRole('listitem')).toHaveCount(3)
  await expect(gaps).toContainText('Anything Painfold misses can be marked in the review with M.')

  const method = page.getByRole('region', { name: 'Read these numbers as optimistic.' })
  await expect(method).toContainText('The test texts were written by a Claude model in the same working session that wrote and tuned the rules and the first prompt.')
  await expect(method).toContainText(data.model.original)
  await expect(method).toContainText(data.model.license)
  await expect(method.getByRole('link', { name: /^All numbers and the method/ })).toHaveAttribute('href', /docs\/accuracy\.md$/)
  await expect(method.getByRole('link', { name: /^The test data/ })).toHaveAttribute('href', /data\/eval$/)
  await expect(page.locator('main')).not.toContainText(/hand-written|same person/i)
})

test('the footer links to it, and the German page reads in German', async ({ page }) => {
  await page.goto('/')
  await page.locator('footer').getByRole('link', { name: 'Accuracy' }).click()
  await expect(page).toHaveURL(/\/accuracy\/$/)
  await page.goto('/de/accuracy/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Wie gut es funktioniert\./)
  await expect(page.getByText(`Von 100 Namen in Ihrem Feedback entfernt Painfold rund ${Math.round(overall * 100)}.`)).toBeVisible()
  await expect(page.getByRole('region', { name: 'Namen aus allen Communitys' })).toContainText('Deutschsprachig')
  await expect(page.getByRole('tab', { name: 'Jobs, Pains und Gains' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Bekannte Lücken' }).getByRole('listitem').filter({ hasText: 'Die Testtexte sind synthetisch' })).toHaveCount(1)
  await expect(page.locator('main')).not.toContainText(/handgeschrieben|derselben Person/i)
})

for (const width of [320, 390]) {
  test(`does not scroll sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    for (const path of ['/accuracy/', '/de/accuracy/']) {
      await page.goto(path)
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width)
    }
  })
}
