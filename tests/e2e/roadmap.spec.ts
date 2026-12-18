import { expect, openSample, test } from './fixtures'

test('the footer credits the author in a new tab, announced as one, without a heart or emoji', async ({ page }) => {
  await page.goto('/')
  const footer = page.locator('footer')
  await expect(footer.getByText('Built by')).toHaveText('Built by Francis Akoji (opens in a new tab)')
  const link = footer.getByRole('link', { name: 'Francis Akoji (opens in a new tab)' })
  await expect(link).toHaveAttribute('href', 'https://francisakoji.com')
  await expect(link).toHaveAttribute('target', '_blank')
  await expect(link).toHaveAttribute('rel', 'noopener')
  expect(await footer.innerText()).not.toMatch(/\p{Extended_Pictographic}/u)
})

test('the roadmap page is prerendered and shows what is released, what is being built and what comes after', async ({ page, request }) => {
  const html = await (await request.get('/roadmap/')).text()
  expect(html).toContain('What is released, what is being built, and what comes after.')

  await page.goto('/')
  await page.locator('footer').getByRole('link', { name: 'Roadmap' }).click()
  await expect(page).toHaveURL(/\/roadmap\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Roadmap')
  await expect(page.getByText('Current version: v0.4.3. 0 in progress, 4 planned, and 3 ideas.')).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([/^Released/, /^Now/, /^Next/, /^Later/, /^Ideas/])

  // The releases, newest first: three shown, the fourth on request.
  await expect(page.locator('#roadmap-releases > li h3')).toHaveText([/v0\.4\.3\s*Report/, /v0\.4\.1\s*More AI providers/, /v0\.4\.0\s*Segments, trends and export/])
  await expect(page.getByRole('link', { name: 'Release v0.4.3 (opens in a new tab)' })).toHaveAttribute('href', 'https://github.com/akojif/painfold/releases/tag/v0.4.3')
  const allReleases = page.getByRole('button', { name: 'All releases (7)' })
  await expect(allReleases).toHaveAttribute('aria-expanded', 'false')
  await allReleases.click()
  await expect(page.locator('#roadmap-releases > li h3')).toHaveCount(7)
  await page.getByRole('button', { name: 'Show fewer releases' }).click()

  // Now carries the current work; Next is empty since the start page was parked (2026-12-01); Later shows its four cards.
  const now = page.getByRole('region', { name: /^Now/ })
  // The report shipped with 0.4.3; nothing is being built for the next release yet.
  await expect(now.getByRole('heading', { level: 3 })).toHaveCount(0)
  await expect(now.getByText('Nothing here yet')).toBeVisible()
  const next = page.getByRole('region', { name: /^Next/ })
  await expect(next.getByRole('heading', { level: 3 })).toHaveCount(0)
  await expect(next.getByText('Nothing here yet')).toBeVisible()
  await expect(page.getByRole('region', { name: /^Ideas/ }).getByRole('heading', { level: 3 })).toHaveText(['Painfold Engine', 'MCP server', 'New start page'])
  // Later holds exactly four cards now, so there is nothing to show on request.
  const later = page.getByRole('region', { name: /^Later/ })
  await expect(later.getByRole('listitem')).toHaveCount(4)
  await expect(later.getByRole('button', { name: /^Show/ })).toHaveCount(0)

  // Later and Ideas show a first line, and the rest in place.
  const engine = page.getByRole('region', { name: /^Ideas/ }).getByRole('listitem').first()
  const toggle = engine.getByRole('button', { name: /^More\s*:\s*Painfold Engine$/ })
  await toggle.click()
  await expect(engine.getByRole('button', { name: /^Less\s*:\s*Painfold Engine$/ })).toHaveAttribute('aria-expanded', 'true')

  await expect(page.getByRole('link', { name: 'Read the full roadmap on GitHub' })).toHaveAttribute('href', 'https://github.com/akojif/painfold/blob/main/ROADMAP.md')
  await expect(page.getByRole('navigation', { name: 'Steps' })).toHaveCount(0)
  const source = page.locator('footer').getByRole('link', { name: 'Open source' })
  await expect(source).toHaveAttribute('href', 'https://github.com/akojif/painfold')
  await expect(source.locator('svg')).toHaveCount(1)
})

test('the German roadmap reads in German', async ({ page }) => {
  await page.goto('/de/roadmap/')
  await expect(page.getByText('Aktuelle Version: v0.4.3. 0 in Arbeit, 4 geplant und 3 Ideen.')).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([/^Veröffentlicht/, /^Jetzt/, /^Als Nächstes/, /^Später/, /^Ideen/])
  await expect(page.getByRole('region', { name: /^Als Nächstes/ }).getByText('Hier ist noch nichts')).toBeVisible()
  await expect(page.getByRole('region', { name: /^Ideen/ }).getByRole('heading', { level: 3 })).toHaveText(['Painfold Engine', 'MCP-Server', 'Neue Startseite'])
  await expect(page.getByRole('button', { name: /weitere zeigen/ })).toHaveCount(0)
})

test('the download page leads on to Analyze, and going back keeps the cleaned file', async ({ page }) => {
  await page.goto('/')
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
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Roadmap')
      const tops = await page.getByRole('heading', { level: 2 }).evaluateAll(headings => headings.map(heading => heading.getBoundingClientRect().top))
      expect(tops, path).toEqual([...tops].sort((a, b) => a - b))
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0)
    }
  })
})

test('no link or button anywhere ends in an arrow', async ({ page }) => {
  for (const path of ['/', '/roadmap/', '/de/', '/does-not-exist']) {
    await page.goto(path)
    const arrows = await page.locator('a, button').evaluateAll(elements => elements.filter(element => /[→↗➜]/.test(element.textContent ?? '') || element.querySelector('svg path[d*="h10m-3.5"], svg path[d*="L13 8"]')).length)
    expect(arrows, path).toBe(0)
  }
})

test('the German footer credit and the new-tab hint read in German', async ({ page }) => {
  await page.goto('/de/')
  await expect(page.locator('footer').getByRole('link', { name: 'Francis Akoji (öffnet in neuem Tab)' })).toBeVisible()
  await expect(page.locator('footer').getByText('Entwickelt von')).toBeVisible()
})
