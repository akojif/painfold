import { expect, test } from './fixtures'

test('start page loads without contacting other origins', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('Painfold')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Find what hurts your customers. Without exposing who they are.')
})

// The start page below the hero (#97): what is proven, with the checks it links to; the questions open in place.
test('the start page shows the proof, the principles and the questions, and links each privacy line to its check', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('group', { name: 'This browser' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 })).toContainText(['Nothing leaves your browser', 'Before Painfold', 'Principles', 'Questions', 'Find what hurts your customers. Without exposing who they are.'])
  const proof = page.getByRole('region', { name: 'Nothing leaves your browser' })
  await expect(proof.getByRole('link', { name: 'The test (opens in a new tab)' })).toHaveAttribute('href', 'https://github.com/akojif/painfold/blob/main/tests/e2e/download.spec.ts')
  await expect(proof.getByRole('link', { name: 'The policy (opens in a new tab)' })).toHaveAttribute('href', 'https://github.com/akojif/painfold/blob/main/deploy/headers.ts')
  await expect(proof.getByRole('link', { name: 'The claims and their tests (opens in a new tab)' })).toHaveAttribute('href', 'https://github.com/akojif/painfold/blob/main/docs/privacy.md')
  for (const link of await proof.getByRole('link').all()) await expect(link).toHaveAttribute('target', '_blank')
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
