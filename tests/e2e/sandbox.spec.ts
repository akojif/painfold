import { expect, test } from './fixtures'

// The live cleaning sandbox on the start page (#235): the real rule-based
// detectors run on the invented ticket in the visitor's browser. Every value
// found becomes its placeholder, the bytes counter stays at zero, and the
// fixture fails the test if the page contacts any other origin.
const SANDBOX = /^(Live cleaning sandbox|Bereinigung zum Ausprobieren)$/
const CLEANED = /^(The cleaned text|Der bereinigte Text)$/
const cleanedText = (sandbox: import('@playwright/test').Locator) => sandbox.getByRole('figure', { name: CLEANED })

for (const [lang, path] of [['English', '/'], ['German', '/de/']] as const) {
  test(`the ${lang} sandbox cleans the example in the browser and sends nothing`, async ({ page }) => {
    await page.goto(path)
    const sandbox = page.getByRole('group', { name: SANDBOX })
    await expect(sandbox).toBeVisible()
    const cleaned = cleanedText(sandbox)
    await expect(cleaned).toContainText('[EMAIL_1]')
    await expect(cleaned).toContainText('[IBAN_1]')
    await expect(cleaned).toContainText('[PHONE_1]')
    await expect(cleaned).not.toContainText('example.com', { useInnerText: true })
    await expect(sandbox.locator('[aria-live="polite"]')).toHaveText(/^3 (values found, 0 bytes sent|Werte gefunden, 0 Bytes gesendet)$/)
  })
}

test('a value typed into the sandbox is found and replaced, with nothing sent', async ({ page }) => {
  await page.goto('/')
  const sandbox = page.getByRole('group', { name: SANDBOX })
  const editor = sandbox.getByRole('textbox')
  await editor.fill('My card is 4111 1111 1111 1111 and my mail is lena.berger@example.org.')
  const cleaned = cleanedText(sandbox)
  await expect(cleaned).toContainText('[CARD_1]')
  await expect(cleaned).toContainText('[EMAIL_1]')
  await expect(cleaned).not.toContainText('4111', { useInnerText: true })
  await expect(sandbox.locator('[aria-live="polite"]')).toHaveText('2 values found, 0 bytes sent')
  await sandbox.getByRole('button', { name: 'Reset example' }).click()
  await expect(editor).toHaveValue(/Olivia Hartley/)
})

test('with reduced motion the sandbox replaces values at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const cleaned = cleanedText(page.getByRole('group', { name: SANDBOX }))
  await expect(cleaned).toContainText('[EMAIL_1]')
  await expect(cleaned).not.toContainText('example.com', { useInnerText: true })
})
