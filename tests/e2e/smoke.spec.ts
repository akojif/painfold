import { expect, test } from './fixtures'

// The website's home at / and the app's start at /app/ (the design of 2026-12-19); the fixture fails either on any request to another origin.
test('the home and the start page load without contacting other origins', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('Painfold: see through the feedback, not into the people')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^See through the feedback\./)
  await page.goto('/app/')
  await expect(page).toHaveTitle('Painfold')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Find what hurts your customers. Without exposing who they are.')
})

// The start page below the hero (#97): what is proven, with the checks it links to; the questions open in place.
test('the start page shows the proof, the principles and the questions, and links each privacy line to its check', async ({ page }) => {
  await page.goto('/app/')
  await expect(page.getByRole('group', { name: 'This browser' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 })).toContainText(['Nothing leaves your browser', 'How it works', 'Before Painfold', 'Principles', 'Questions', 'Find what hurts your customers. Without exposing who they are.'])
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

// How it works (#97): three steps that stick and stack while scrolling; the covered step scales down.
test('How it works lists the three steps, the first one cleans its ticket in view, and the covered step scales down while scrolling', async ({ page }) => {
  await page.goto('/app/')
  const how = page.getByRole('region', { name: 'How it works' })
  await expect(how.getByRole('heading', { level: 3 })).toHaveText(['Clean', 'Find', 'Read'])
  const clean = how.locator('[data-step="clean"]')
  await clean.scrollIntoViewIfNeeded()
  await expect(clean.getByText('[NAME_1]')).toBeVisible()
  await expect(clean.getByText('[EMAIL_1]')).toBeVisible()
  await expect(how.getByText('An invented example.')).toHaveCount(3)
  // Scrolled to the last step, the first is covered: scaled below 1 (Chromium supports view timelines).
  await how.locator('[data-step="read"]').scrollIntoViewIfNeeded()
  await page.waitForTimeout(300)
  const scale = await clean.evaluate(element => new DOMMatrix(getComputedStyle(element).transform).a)
  expect(scale).toBeLessThan(1)
  expect(scale).toBeGreaterThanOrEqual(0.95)
})

test('with reduced motion, How it works scrolls normally: nothing is scaled, and the ticket starts cleaned', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' })
  const page = await context.newPage()
  await page.goto('/app/')
  const how = page.getByRole('region', { name: 'How it works' })
  await how.locator('[data-step="read"]').scrollIntoViewIfNeeded()
  await page.waitForTimeout(300)
  for (const step of ['clean', 'find', 'read']) expect(await how.locator(`[data-step="${step}"]`).evaluate(element => getComputedStyle(element).transform)).toBe('none')
  await expect(how.locator('[data-step="clean"]').getByText('[PHONE_1]')).toBeVisible()
  await context.close()
})
