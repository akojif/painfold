import { readFileSync } from 'node:fs'
import { expect, test } from './fixtures'
import { readPdf } from '../../core/import'
import { openPdfInNode } from '../../scripts/open-pdf'
import { pdfFile } from '../../scripts/pdf-write'

// PDF documents (#88), invented: the names, the mail, the properties. Every test runs under the fixtures' network guard.
const file = () => Buffer.from(pdfFile({
  pages: [
    { lines: [{ text: 'Feedback review', y: 780, size: 20 }, { text: 'Anna Berger wrote to support@', y: 740 }, { text: 'example.com about the export.', y: 726 }], comments: ['Check with Tom'] },
    { lines: [{ text: 'Second page, nothing personal.', y: 780 }] },
    { lines: [] },
  ],
  info: { Author: 'Tom Reilly', Title: 'Confidential' },
}))
const open = (buffer: Buffer, name = 'notes.pdf') => ({ name, mimeType: 'application/pdf', buffer })

test('a PDF opens as paragraphs with what it carries listed, is reviewed by paragraph and page, and downloads without it', async ({ page }) => {
  await page.goto('/app/')
  await page.getByTestId('file-input').setInputFiles(open(file()))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your document')
  await expect(page.getByText('3 paragraphs on 3 pages.', { exact: false })).toBeVisible()
  const carried = page.getByRole('region', { name: 'Besides the text, the document carries' })
  await expect(carried).toContainText('Document properties: author and title.')
  await expect(carried).toContainText('1 comment.')
  await expect(carried).toContainText('1 page without readable text, probably a scan.')
  await expect(carried).toContainText('Images and drawings, if there are any.')
  await expect(carried).toContainText('Headers and footers are part of a PDF’s text')
  await expect(carried).not.toContainText('Tom Reilly')
  await page.getByRole('button', { name: 'Find personal data in 3 paragraphs' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('1 finding in 3 paragraphs')
  await page.getByRole('tab', { name: 'By paragraph' }).click()
  await expect(page.getByRole('tabpanel', { name: 'By paragraph' }).getByRole('listitem').nth(2)).toContainText('Page 2')
  await page.getByRole('button', { name: 'Remove all 1 left' }).click()
  await page.getByRole('link', { name: 'Download the cleaned file' }).last().click()
  await expect(page.getByText('1 page had no readable text and is missing from the cleaned file.')).toBeVisible()
  const text = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download as text' }).click()
  const cleaned = readFileSync((await (await text).path())!, 'utf8')
  expect(cleaned).toBe('Feedback review\n\nAnna Berger wrote to [EMAIL_1] about the export.\n\n[Page 2]\n\nSecond page, nothing personal.\n')
})

test('a PDF downloads as a PDF again: the cleaned text on its pages, and nothing of the original file', async ({ page }) => {
  await page.goto('/app/')
  const printed = await page.context().newPage()
  await printed.setContent('<title>Tom Reilly</title><p>Łukasz likes the export 👍 and wrote to anna@example.com.</p><p style="break-before:page">Größere Dateien dauern zu lange.</p>')
  await page.getByTestId('file-input').setInputFiles(open(await printed.pdf({ format: 'A4' })))
  await printed.close()
  await page.getByRole('button', { name: 'Find personal data in 2 paragraphs' }).click()
  await page.getByRole('button', { name: /^Remove all \d+ left$/ }).click()
  await page.getByRole('link', { name: 'Download the cleaned file' }).last().click()
  await expect(page.getByText('The PDF and Word files are made new from the cleaned text.')).toBeVisible()
  const saved = page.waitForEvent('download')
  await page.getByRole('button', { name: /^Download notes_cleaned\.pdf/ }).click()
  const download = await saved
  expect(download.suggestedFilename()).toBe('notes_cleaned.pdf')
  const bytes = new Uint8Array(readFileSync((await download.path())!))
  const read = await readPdf(bytes, openPdfInNode)
  expect(read.paragraphs.map(({ page, text }) => [page, text])).toEqual([
    [1, expect.stringMatching(/ likes the export 👍 and wrote to \[EMAIL_1\]\.$/)],
    [2, 'Größere Dateien dauern zu lange.'],
  ])
  expect(read.metadata).toMatchObject({ properties: [], comments: 0, formFields: 0, attachments: 0 })
})

test('a PDF made by a browser reads as its paragraphs, umlauts and wrapped lines included', async ({ page }) => {
  await page.goto('/app/')
  const printed = await page.context().newPage()
  await printed.setContent('<body style="width:80mm"><p>Jürgen Groß hat angerufen: Der Export dauert seit dem letzten Update viel zu lange, schreibt er an juergen.gross@example.com.</p><p>Ein zweiter Absatz.</p></body>')
  const buffer = await printed.pdf({ format: 'A4' })
  await printed.close()
  await page.getByTestId('file-input').setInputFiles(open(buffer))
  await page.getByRole('button', { name: 'Find personal data in 2 paragraphs' }).click()
  await page.getByRole('tab', { name: 'By paragraph' }).click()
  await expect(page.getByRole('tabpanel', { name: 'By paragraph' }).getByRole('listitem').first()).toContainText('Der Export dauert seit dem letzten Update viel zu lange')
})

test('a scan and a damaged PDF say what to do, and nothing opens', async ({ page }) => {
  await page.goto('/app/')
  await page.getByTestId('file-input').setInputFiles(open(Buffer.from(pdfFile({ pages: [{ lines: [] }] }))))
  await expect(page.getByTestId('toast')).toContainText('This PDF has no readable text. It is probably a scan')
  await page.getByTestId('file-input').setInputFiles(open(Buffer.from('%PDF-1.7 ...')))
  await expect(page.getByTestId('toast').last()).toContainText('This file could not be read.')
  await expect(page.getByRole('button', { name: /^Find personal data/ })).toHaveCount(0)
})

test('a PDF in German opens in German', async ({ page }) => {
  await page.goto('/de/app/')
  await page.getByTestId('file-input').setInputFiles(open(file(), 'notizen.pdf'))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ihr Dokument')
  await expect(page.getByText('1 Seite ohne lesbaren Text, wahrscheinlich ein Scan.')).toBeVisible()
})

test('pdf.js is loaded with the first PDF, not before', async ({ page }) => {
  const loaded: string[] = []
  page.context().on('request', request => loaded.push(request.url()))
  const worker = () => loaded.filter(url => url.includes('pdf.worker'))
  await page.goto('/')
  await expect(page.locator('link[href*="pdf.worker"]')).toHaveCount(0)
  await page.goto('/app/')
  await expect(page.locator('link[href*="pdf.worker"]')).toHaveCount(0)
  await page.getByTestId('file-input').setInputFiles({ name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from('message\nHallo\nDanke') })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Choose what to check')
  expect(worker()).toEqual([])
  await page.getByTestId('file-input').setInputFiles(open(file()))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your document')
  expect(worker()).toHaveLength(1)
})
