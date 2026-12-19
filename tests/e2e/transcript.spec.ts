import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

// Interview transcripts (#87), invented: the speakers, the email, the times.
// Every test here runs under the fixtures' network guard: nothing may leave the page.
const VTT = `WEBVTT

00:00:01.000 --> 00:00:04.000
<v Interviewer>How did the export go for you?

00:00:04.500 --> 00:00:09.000
<v Anna Berger>Slowly. I wrote to support@example.com twice and nobody answered.

00:00:09.000 --> 00:00:12.000
<v Interviewer>And the invoices?

00:00:12.000 --> 00:00:15.000
<v Anna Berger>Fine, once the export works.
`

async function openTranscript(page: Page, name: string, content: string) {
  await page.locator('[data-testid="file-input"]').setInputFiles({ name, mimeType: 'text/vtt', buffer: Buffer.from(content) })
}

test('a VTT transcript opens as turns, its speakers become one placeholder each, and the cleaned transcript downloads as text and Markdown', async ({ page }) => {
  await page.goto('/app/')
  await openTranscript(page, 'interview.vtt', VTT)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your transcript')
  await expect(page.getByText('4 turns, each with its speaker and time kept apart from the text.', { exact: false })).toBeVisible()
  await expect(page.getByText('2 speaker labels found.')).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Replace with placeholders' })).toBeChecked()
  await page.getByRole('button', { name: 'Find personal data in 4 turns' }).click()
  await expect(page).toHaveURL(/\/review\/$/)

  // The speaker labels are findings like any other, once per turn, plus the email: 5 findings.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('5 findings in 4 turns')
  await page.getByRole('tab', { name: 'By turn' }).click()
  const first = page.getByRole('tabpanel', { name: 'By turn' }).getByRole('listitem').first()
  await expect(first).toContainText('Turn 1')
  await expect(first).toContainText('00:01')
  await expect(first).toContainText('Interviewer')
  await expect(first).toContainText('Speaker')
  await expect(page.getByLabel('Only turns with findings')).toBeVisible()
  // The drawer speaks of turns too.
  await first.getByRole('button', { name: 'Interviewer' }).click()
  await expect(page.getByText('Name, turn 1')).toBeVisible()
  await expect(page.getByText('Appears in 2 turns.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Remove all 5 left' }).click()
  await expect(page.getByRole('main')).toContainText(/0\s*left to review/)

  await page.getByRole('link', { name: 'Download the cleaned file' }).last().click()
  await expect(page).toHaveURL(/\/download\/$/)
  await expect(page.getByText('2 speaker labels replaced with placeholders.')).toBeVisible()
  const text = page.waitForEvent('download')
  await page.getByRole('button', { name: /^Download interview_cleaned\.txt/ }).click()
  const textFile = readFileSync((await (await text).path())!, 'utf8')
  expect(textFile).toBe('[00:01] [NAME_1]: How did the export go for you?\n[00:04] [NAME_2]: Slowly. I wrote to [EMAIL_1] twice and nobody answered.\n[00:09] [NAME_1]: And the invoices?\n[00:12] [NAME_2]: Fine, once the export works.\n')
  const markdown = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download as Markdown' }).click()
  const markdownFile = readFileSync((await (await markdown).path())!, 'utf8')
  expect(markdownFile).toContain('**[NAME_2]** (00:04): Slowly. I wrote to [EMAIL_1] twice and nobody answered.')
  for (const removed of ['Anna Berger', 'Interviewer', 'support@example.com']) {
    expect(textFile).not.toContain(removed)
    expect(markdownFile).not.toContain(removed)
  }
})

test('with the speakers kept, only the text is checked and the labels stay in the cleaned transcript', async ({ page }) => {
  await page.goto('/app/')
  await openTranscript(page, 'interview.vtt', VTT)
  await page.getByRole('radio', { name: 'Keep as they are' }).check()
  await page.getByRole('button', { name: 'Find personal data in 4 turns' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('1 finding in 4 turns')
  await page.getByRole('button', { name: 'Remove all 1 left' }).click()
  await page.getByRole('link', { name: 'Download the cleaned file' }).last().click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /^Download interview_cleaned\.txt/ }).click()
  const file = readFileSync((await (await download).path())!, 'utf8')
  expect(file).toContain('[00:04] Anna Berger: Slowly. I wrote to [EMAIL_1] twice and nobody answered.')
})

test('a plain-text transcript in German opens the same way, in German', async ({ page }) => {
  await page.goto('/de/app/')
  await page.locator('[data-testid="file-input"]').setInputFiles({ name: 'gespraech.txt', mimeType: 'text/plain', buffer: Buffer.from('[00:00:03] Moderatorin: Wie lief der Export?\nHerr Huber: Langsam. Rufen Sie mich unter +43 660 1234567 an.\n') })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ihr Transkript')
  await expect(page.getByText('2 Sprecherbezeichnungen gefunden.')).toBeVisible()
  await page.getByRole('button', { name: 'Personenbezogene Daten in 2 Beiträgen finden' }).click()
  await expect(page).toHaveURL(/\/de\/review\/$/)
  await page.getByRole('tab', { name: 'Nach Beitrag' }).click()
  await expect(page.getByRole('tabpanel', { name: 'Nach Beitrag' }).getByRole('listitem').nth(1)).toContainText('Beitrag 2')
})
