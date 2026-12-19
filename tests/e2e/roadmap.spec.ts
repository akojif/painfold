import { expect, openSample, test } from './fixtures'

// The roadmap of Francis's design (2026-12-19): the stats band, four columns, the releases as a timeline, the closing card.
test('the roadmap page is prerendered and shows what is released, what is being built and what comes after', async ({ page, request }) => {
  const html = await (await request.get('/roadmap/')).text()
  expect(html).toContain('Painfold is built in public. Every release links to its notes on GitHub, every plan to its issue.')

  await page.goto('/')
  await page.locator('footer').getByRole('link', { name: 'Roadmap' }).click()
  await expect(page).toHaveURL(/\/roadmap\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^What’s shipped\./)
  // The stats band counts the list: the app's version, the releases since the first one, and the work by status.
  const stats = page.locator('#roadmap-stats')
  await expect(stats).toContainText('v1.4.0')
  await expect(stats).toContainText('14 since 9 Nov 2026')
  await expect(stats.locator('div').filter({ hasText: 'IN PROGRESS' })).toContainText('0')
  await expect(stats.locator('div').filter({ hasText: 'PLANNED' })).toContainText('2')
  await expect(stats.locator('div').filter({ hasText: 'IDEAS' })).toContainText('3')
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Now', 'Next', 'Later', 'Ideas', 'Released', 'Missing something your team needs?'])

  // Now and Next are empty since the start page was parked (2026-12-01); Later holds two cards, Ideas three, each a link to its issue.
  for (const name of [/^Now/, /^Next/]) {
    const column = page.getByRole('region', { name })
    await expect(column.getByRole('heading', { level: 3 })).toHaveCount(0)
    await expect(column.getByText('Nothing here yet')).toBeVisible()
  }
  await expect(page.getByRole('region', { name: /^Later/ }).getByRole('heading', { level: 3 })).toHaveText(['Better name detection', 'PDF documents'])
  const ideas = page.getByRole('region', { name: /^Ideas/ })
  await expect(ideas.getByRole('heading', { level: 3 })).toHaveText(['Painfold Engine', 'MCP server', 'New start page'])
  const engine = ideas.getByRole('link', { name: /^Painfold Engine/ })
  await expect(engine).toHaveAttribute('href', 'https://github.com/akojif/painfold/issues/69')
  await expect(engine).toContainText('#69 ↗')
  await expect(ideas.getByRole('link', { name: /^New start page/ })).toContainText('#97 ↗ · parked')

  // The releases, newest first: four shown, the rest on request, each with its notes on GitHub.
  await expect(page.locator('#roadmap-releases > li h3')).toHaveText(['All themes', 'Exports for Jira and Notion', 'Compare', 'Company identifiers'])
  await expect(page.getByRole('link', { name: 'Release notes v1.4.0 (opens in a new tab)' })).toHaveAttribute('href', 'https://github.com/akojif/painfold/releases/tag/v1.4.0')
  const allReleases = page.getByRole('button', { name: 'Show all 14 releases' })
  await expect(allReleases).toHaveAttribute('aria-expanded', 'false')
  await allReleases.click()
  await expect(page.locator('#roadmap-releases > li h3')).toHaveCount(14)
  await page.getByRole('button', { name: 'Show fewer releases' }).click()
  await expect(page.locator('#roadmap-releases > li h3')).toHaveCount(4)

  await expect(page.getByRole('link', { name: 'Full roadmap on GitHub ↗ (opens in a new tab)' }).or(page.getByRole('link', { name: 'Full roadmap on GitHub (opens in a new tab)' }))).toHaveAttribute('href', 'https://github.com/akojif/painfold/blob/main/ROADMAP.md')
  await expect(page.getByRole('navigation', { name: 'Steps' })).toHaveCount(0)
  await expect(page.locator('footer').getByRole('link', { name: /^GitHub/ })).toHaveAttribute('href', 'https://github.com/akojif/painfold')
})

test('the German roadmap reads in German', async ({ page }) => {
  await page.goto('/de/roadmap/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Was fertig ist\./)
  await expect(page.locator('#roadmap-stats')).toContainText('14 seit 9. Nov. 2026')
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Jetzt', 'Als Nächstes', 'Später', 'Ideen', 'Veröffentlicht', 'Fehlt etwas, das Ihr Team braucht?'])
  await expect(page.getByRole('region', { name: /^Als Nächstes/ }).getByText('Noch nichts hier')).toBeVisible()
  await expect(page.getByRole('region', { name: /^Ideen/ }).getByRole('heading', { level: 3 })).toHaveText(['Painfold Engine', 'MCP-Server', 'Neue Startseite'])
  await expect(page.getByRole('button', { name: 'Alle 14 Releases anzeigen' })).toBeVisible()
})

test('the download page leads on to Analyze, and going back keeps the cleaned file', async ({ page }) => {
  await page.goto('/app/')
  await openSample(page)
  await page.getByRole('button', { name: /Find personal data/ }).click()
  await page.getByRole('link', { name: 'Download the cleaned file' }).last().click()
  await page.getByRole('link', { name: 'Continue to analyze' }).click()
  await expect(page).toHaveURL(/\/analyze\/$/)
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your cleaned file is ready.')
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('the roadmap and the footer do not scroll sideways, with the columns stacked in order', async ({ page }) => {
    for (const path of ['/roadmap/', '/de/roadmap/']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(path.startsWith('/de/') ? /^Was fertig ist\./ : /^What’s shipped\./)
      const tops = await page.getByRole('heading', { level: 2 }).evaluateAll(headings => headings.map(heading => heading.getBoundingClientRect().top))
      expect(tops, path).toEqual([...tops].sort((a, b) => a - b))
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0)
    }
  })
})
