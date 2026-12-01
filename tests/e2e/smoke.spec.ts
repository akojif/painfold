import { expect, test } from './fixtures'

test('start page loads without contacting other origins', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('Painfold')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Find what hurts your customers. Without exposing who they are.')
})

// The start page below the hero (#235): the product working in an app window, the facts, the three steps,
// the proof with the checks it links to, the questions opening in place, and the actions again.
test('the start page shows the window, the facts, the steps, the proof and the questions, and links each proof tile to its check', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('group', { name: 'Painfold, running in this browser' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['How it works', 'Nothing leaves your browser', 'Questions'])
  await expect(page.getByRole('region', { name: 'Measured, not promised' }).locator('dd')).toHaveCount(5)
  const proof = page.getByRole('region', { name: 'Nothing leaves your browser' })
  const links = proof.getByRole('link', { name: 'Checked by a test (opens in a new tab)' })
  await expect(links).toHaveCount(3)
  await expect(links.nth(0)).toHaveAttribute('href', 'https://github.com/akojif/painfold/blob/main/deploy/headers.ts')
  await expect(links.nth(1)).toHaveAttribute('href', 'https://github.com/akojif/painfold/blob/main/tests/e2e/download.spec.ts')
  await expect(links.nth(2)).toHaveAttribute('href', 'https://github.com/akojif/painfold/blob/main/docs/privacy.md')
  for (const link of await proof.getByRole('link').all()) await expect(link).toHaveAttribute('target', '_blank')
  await expect(proof).toContainText('painfold.com')
  await expect(proof).toContainText('api.anthropic.com')
  // A question opens in place and its answer links on.
  const question = page.getByRole('group').filter({ hasText: 'How accurate is it?' })
  await expect(question.getByText(/Measured on a labeled set/)).toBeHidden()
  await question.locator('summary').click()
  await expect(question.getByText(/Measured on a labeled set/)).toBeVisible()
  await expect(question.getByRole('link', { name: 'Accuracy' })).toHaveAttribute('href', '/accuracy/')
  // The closing actions do what the hero's do.
  await page.getByRole('region', { name: /^Find what hurts/ }).getByRole('button', { name: 'Start with the example' }).click()
  await expect(page.getByRole('dialog', { name: 'Try Painfold with made-up data' })).toBeVisible()
})

// How it works (#235): three cards, each the product's own piece on invented data, with one caption.
test('How it works lists the three steps as cards, the first one with its ticket cleaned', async ({ page }) => {
  await page.goto('/')
  const how = page.getByRole('region', { name: 'How it works' })
  await expect(how.getByRole('heading', { level: 3 })).toHaveText(['Clean', 'Find', 'Read'])
  const clean = how.getByRole('listitem').first()
  await expect(clean.getByText('[NAME_1]')).toBeVisible()
  await expect(clean.getByText('[EMAIL_1]')).toBeVisible()
  await expect(clean.getByText('[PHONE_1]')).toBeVisible()
  await expect(how.getByText('Personal data becomes placeholders, here in the browser.')).toBeVisible()
})
