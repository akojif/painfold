import { expect, test } from '@playwright/test'
import { openSample } from './fixtures'

// Company identifiers (#287): patterns the user writes on the import step are
// found, reviewed and replaced like every other finding, in the browser only.

test.describe('custom patterns on the import step', () => {
  test('a pattern shows its matches in the first texts, says what is wrong, and runs with the review', async ({ page }) => {
    await page.goto('/app/')
    await openSample(page)

    const panel = page.locator('details').filter({ hasText: 'Company identifiers' })
    await expect(panel.getByText('no patterns')).toBeVisible()
    await panel.getByText('Company identifiers').click()
    await panel.getByRole('button', { name: 'Add a pattern' }).click()

    // A fresh line is not red; a name without a pattern asks for the pattern.
    await expect(panel.getByText('Write the pattern.')).toHaveCount(0)
    await panel.getByLabel('Name', { exact: true }).fill('Ticket number')
    await expect(panel.getByText('Write the pattern.')).toBeVisible()

    // The regular expression form, checked as it is typed.
    await panel.getByLabel('Form', { exact: true }).selectOption('regex')
    await panel.getByLabel('Pattern', { exact: true }).fill('Ticket #(')
    await expect(panel.getByText('This is not a valid regular expression.')).toBeVisible()
    await panel.getByLabel('Pattern', { exact: true }).fill('.*')
    await expect(panel.getByText('The pattern would match everything; make it more specific.')).toBeVisible()
    await panel.getByLabel('Pattern', { exact: true }).fill('Ticket #\\d{5}')
    await expect(panel.getByText(/^In the first 200 texts: 1 match/)).toBeVisible()
    await expect(panel.getByText('1 pattern')).toBeVisible()

    // Nothing is stored unless asked for.
    expect(await page.evaluate(() => localStorage.getItem('painfold.patterns'))).toBeNull()

    await page.getByRole('button', { name: /^Find personal data in/ }).click()
    await expect(page).toHaveURL(/\/review\/$/)
    // The pattern's matches are findings in the review, under the pattern's own name, and the cleaning report counts them by pattern.
    await expect(page.getByText(/Ticket #\d{5}/).first()).toBeVisible()
    await expect(page.getByText('Ticket number').first()).toBeVisible()
    await page.getByRole('link', { name: 'Download the cleaned file' }).first().click()
    await expect(page).toHaveURL(/\/download\/$/)
    const removedList = page.getByRole('region', { name: /removed/i }).or(page.locator('section').filter({ has: page.locator('#removed-heading') }))
    await expect(removedList.locator('dl > div').filter({ hasText: 'Ticket number' }).locator('dd')).toHaveText('2')
  })

  test('patterns are stored only with "Remember on this device", and read back', async ({ page }) => {
    await page.goto('/app/')
    await openSample(page)
    const panel = page.locator('details').filter({ hasText: 'Company identifiers' })
    await panel.getByText('Company identifiers').click()
    await panel.getByRole('button', { name: 'Add a pattern' }).click()
    await panel.getByLabel('Name', { exact: true }).fill('Customer number')
    await panel.getByLabel('Pattern', { exact: true }).fill('KD-#####')
    await expect(panel.getByText(/^In the first \d+ texts: none/)).toBeVisible()
    await panel.getByLabel('Remember on this device', { exact: true }).check()
    const stored = await page.evaluate(() => localStorage.getItem('painfold.patterns'))
    expect(JSON.parse(stored!)).toEqual([expect.objectContaining({ name: 'Customer number', source: 'KD-#####', kind: 'simple' })])

    await page.reload()
    await openSample(page)
    await expect(page.locator('details').filter({ hasText: 'Company identifiers' }).getByLabel('Pattern', { exact: true })).toHaveValue('KD-#####')

    await page.locator('details').filter({ hasText: 'Company identifiers' }).getByLabel('Remember on this device', { exact: true }).uncheck()
    expect(await page.evaluate(() => localStorage.getItem('painfold.patterns'))).toBeNull()
  })

  test('in German', async ({ page }) => {
    await page.goto('/de/app/')
    await openSample(page)
    const panel = page.locator('details').filter({ hasText: 'Firmeneigene Kennungen' })
    await expect(panel.getByText('keine Muster')).toBeVisible()
    await panel.getByText('Firmeneigene Kennungen').click()
    await panel.getByRole('button', { name: 'Muster hinzufügen' }).click()
    await panel.getByLabel('Name', { exact: true }).fill('Ticketnummer')
    await panel.getByLabel('Form', { exact: true }).selectOption('regex')
    await panel.getByLabel('Muster', { exact: true }).fill('Ticket #\\d{5}')
    await expect(panel.getByText(/^In den ersten 200 Texten: 1 Treffer/)).toBeVisible()
  })
})
