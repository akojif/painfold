import type { Page } from '@playwright/test'
import { expect, openSample, test } from './fixtures'

// The website's footer (Francis's design of 2026-12-19) on every public page:
// the mark and the tagline, the bytes pill, three columns of links (Product,
// Trust, Open source), a bottom line with the copyright, the disclaimer and the
// language switch, and the giant clipped wordmark. The workspace, once a file
// is open, keeps its one line of links. The privacy notice stays on the start
// of the flow, Review and Analyze, not here.

const footer = (page: Page) => page.locator('footer')
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

const LINKS = ['How it works', 'Customer profile', 'Demo report', 'Roadmap', 'What leaves your browser', 'Accuracy & limits', 'Self-host', 'Imprint & privacy', /^GitHub ↗/, /^Releases ↗/, /^Report an issue ↗/, /^MIT license ↗/]
const LINKS_DE = ['So geht’s', 'Kundenprofil', 'Demo-Bericht', 'Roadmap', 'Was Ihren Browser verlässt', 'Genauigkeit & Grenzen', 'Selbst hosten', 'Impressum & Datenschutz', /^GitHub ↗/, /^Versionen ↗/, /^Problem melden ↗/, /^MIT-Lizenz ↗/]

test('every public page has the same footer: three columns of links, the bytes pill and the bottom line', async ({ page }) => {
  const texts: string[] = []
  for (const path of ['/', '/roadmap/', '/accuracy/', '/no-such-page/']) {
    await page.goto(path)
    texts.push(await footer(page).innerText())
  }
  expect(new Set(texts).size).toBe(1)

  const nav = footer(page).getByRole('navigation', { name: 'Footer' })
  await expect(nav.getByRole('link')).toHaveText(LINKS)
  await expect(nav.getByRole('link', { name: 'Demo report' })).toHaveAttribute('href', '/demo/')
  await expect(nav.getByRole('link', { name: 'Imprint & privacy' })).toHaveAttribute('href', '/imprint/')
  // The links that leave the site open in a new tab, announced to screen readers, and carry the arrow.
  for (const name of ['GitHub', 'Releases', 'Report an issue', 'MIT license']) {
    // The arrow is hidden from assistive technology, so the accessible name is the label and the new-tab hint.
    const link = nav.getByRole('link', { name: new RegExp(`^${name} \\(opens in a new tab\\)$`) })
    await expect(link).toHaveAttribute('target', '_blank')
    await expect(link).toHaveAttribute('rel', 'noopener')
  }
  await expect(nav.getByRole('link', { name: /^GitHub/ })).toHaveAttribute('href', 'https://github.com/akojif/painfold')
  // The bytes pill reports what this page sent: nothing.
  await expect(footer(page).getByText('0 B sent from this page')).toBeVisible()
  // The bottom line and the language switch.
  await expect(footer(page).getByText('© 2026 Painfold · MIT · made by one person')).toBeVisible()
  await expect(footer(page).getByText('Not legal advice. Doesn’t by itself make processing GDPR-compliant.')).toBeVisible()
  // The language is chosen in the header only (Francis, 2026-12-19); the footer ends with the theme switch.
  await expect(footer(page).getByRole('group', { name: 'Language' })).toHaveCount(0)
  await expect(page.locator('header').getByRole('group', { name: 'Language' })).toBeVisible()
  await expect(footer(page).getByRole('group', { name: 'Theme' }).getByRole('button')).toHaveCount(3)
  // No emoji, no cookie or account items, and no privacy claim beyond the pill.
  // The design's arrow (↗) and the copyright sign are symbols, not pictographs for this check.
  expect((await footer(page).innerText()).replace(/[↗©]/g, '')).not.toMatch(/\p{Extended_Pictographic}/u)
  await expect(footer(page)).not.toContainText(/cookies|account|uploaded/i)
})

test('the German footer reads in German', async ({ page }) => {
  await page.goto('/de/')
  const nav = footer(page).getByRole('navigation', { name: 'Fußzeile' })
  await expect(nav.getByRole('link')).toHaveText(LINKS_DE)
  await expect(nav.getByRole('link', { name: 'Demo-Bericht' })).toHaveAttribute('href', '/de/demo/')
  await expect(footer(page).getByText('0 B von dieser Seite gesendet')).toBeVisible()
})

test('the workspace keeps its one line of links once a file is open', async ({ page }) => {
  await page.goto('/app/')
  await openSample(page)
  await page.getByRole('button', { name: /^Find personal data in/ }).click()
  await expect(page).toHaveURL(/\/review\/$/)
  const nav = footer(page).getByRole('navigation', { name: 'Footer' })
  await expect(nav.getByRole('link')).toHaveText(['Roadmap', 'Accuracy', 'Open source', 'llms.txt'])
  await expect(footer(page).getByText(/^Built by/)).toBeVisible()
  await expect(footer(page)).not.toContainText(/browser|uploaded/)
})

for (const width of [390, 320]) {
  test(`on a phone, ${width} px, the footer stacks without sideways scrolling`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    const nav = footer(page).getByRole('navigation', { name: 'Footer' })
    await expect(nav.getByRole('link', { name: 'Roadmap' })).toBeVisible()
    await expect(footer(page).getByText('© 2026 Painfold · MIT · made by one person')).toBeVisible()
    expect(await sideways(page)).toBeLessThanOrEqual(0)
  })
}
