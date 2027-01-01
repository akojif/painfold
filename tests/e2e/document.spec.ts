import { readFileSync } from 'node:fs'
import { expect, test } from './fixtures'
import { readDocx } from '../../core/import'
import { docx, p } from '../unit/zip-helpers'

// Word documents (#88), invented: the names, the mail, the properties. Every test runs under the fixtures' network guard.
const file = () => Buffer.from(docx([
  p('Feedback review', 'Heading1'),
  p('Anna Berger wrote to support@example.com about the export.'),
  '<w:p><w:r><w:br w:type="page"/></w:r></w:p>',
  p('Second page, nothing personal.'),
].join(''), {
  'docProps/core.xml': '<cp:coreProperties><dc:creator>Anna Berger</dc:creator><cp:lastModifiedBy>Tom Reilly</cp:lastModifiedBy></cp:coreProperties>',
  'word/comments.xml': '<w:comments><w:comment w:id="0"><w:p><w:r><w:t>Check with Tom</w:t></w:r></w:p></w:comment></w:comments>',
  'word/header1.xml': '<w:hdr><w:p><w:r><w:t>Confidential</w:t></w:r></w:p></w:hdr>',
}, { deflate: true }))

test('a Word document opens as paragraphs with its metadata listed, is reviewed by paragraph and page, and downloads as text and Markdown without the metadata', async ({ page }) => {
  await page.goto('/app/')
  await page.getByTestId('file-input').setInputFiles({ name: 'notes.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: file() })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your document')
  await expect(page.getByText('3 paragraphs on 2 pages.', { exact: false })).toBeVisible()
  const carried = page.getByRole('region', { name: 'Besides the text, the document carries' })
  await expect(carried).toContainText('Document properties: author and last modified by.')
  await expect(carried).toContainText('1 comment.')
  await expect(carried).toContainText('1 header or footer with text.')
  await expect(carried).not.toContainText('Tom Reilly')
  await page.getByRole('button', { name: 'Find personal data in 3 paragraphs' }).click()
  await expect(page).toHaveURL(/\/review\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('1 finding in 3 paragraphs')
  await page.getByRole('tab', { name: 'By paragraph' }).click()
  const second = page.getByRole('tabpanel', { name: 'By paragraph' }).getByRole('listitem').nth(1)
  await expect(second).toContainText('¶ 2')
  await expect(second).toContainText('Page 1')
  await expect(page.getByRole('tabpanel', { name: 'By paragraph' }).getByRole('listitem').nth(2)).toContainText('Page 2')
  await page.getByRole('button', { name: 'Remove all 1 left' }).click()
  await page.getByRole('link', { name: 'Download the cleaned file' }).last().click()
  await expect(page).toHaveURL(/\/download\/$/)
  await expect(page.getByText('Document properties left out of the cleaned file: author and last modified by.')).toBeVisible()
  await expect(page.getByText('1 comment left out.')).toBeVisible()
  const text = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download as text' }).click()
  const textFile = readFileSync((await (await text).path())!, 'utf8')
  expect(textFile).toBe('Feedback review\n\nAnna Berger wrote to [EMAIL_1] about the export.\n\n[Page 2]\n\nSecond page, nothing personal.\n')
  const markdown = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download as Markdown' }).click()
  const markdownFile = readFileSync((await (await markdown).path())!, 'utf8')
  expect(markdownFile.startsWith('# Feedback review\n\n')).toBe(true)
  for (const left of ['Tom Reilly', 'Check with Tom', 'Confidential', 'support@example.com']) {
    expect(textFile).not.toContain(left)
    expect(markdownFile).not.toContain(left)
  }
})

test('a Word document downloads as a Word document again, with its heading and pages and nothing of the original file', async ({ page }) => {
  await page.goto('/app/')
  await page.getByTestId('file-input').setInputFiles({ name: 'notes.docx', mimeType: 'application/octet-stream', buffer: file() })
  await page.getByRole('button', { name: 'Find personal data in 3 paragraphs' }).click()
  await page.getByRole('button', { name: 'Remove all 1 left' }).click()
  await page.getByRole('link', { name: 'Download the cleaned file' }).last().click()
  await expect(page.getByText('The PDF and Word files are made new from the cleaned text.')).toBeVisible()
  const saved = page.waitForEvent('download')
  await page.getByRole('button', { name: /^Download notes_cleaned\.docx/ }).click()
  const download = await saved
  expect(download.suggestedFilename()).toBe('notes_cleaned.docx')
  const bytes = new Uint8Array(readFileSync((await download.path())!))
  const { paragraphs, metadata } = await readDocx(bytes)
  expect(paragraphs).toEqual([
    { index: 0, page: 1, text: 'Feedback review', style: 'heading1' },
    { index: 1, page: 1, text: 'Anna Berger wrote to [EMAIL_1] about the export.' },
    { index: 2, page: 2, text: 'Second page, nothing personal.' },
  ])
  expect(metadata).toMatchObject({ properties: [], comments: 0, headersFooters: 0, images: 0 })
  for (const left of ['Tom Reilly', 'Check with Tom', 'Confidential', 'support@example.com']) expect(Buffer.from(bytes).toString('utf8')).not.toContain(left)
})

test('a Word document in German opens in German', async ({ page }) => {
  await page.goto('/de/app/')
  await page.getByTestId('file-input').setInputFiles({ name: 'notizen.docx', mimeType: 'application/octet-stream', buffer: file() })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ihr Dokument')
  await expect(page.getByText('Dokumenteigenschaften: Autor und zuletzt geändert von.')).toBeVisible()
  await page.getByRole('button', { name: 'Personenbezogene Daten in 3 Absätzen finden' }).click()
  await expect(page).toHaveURL(/\/de\/review\/$/)
  await page.getByRole('tab', { name: 'Nach Absatz' }).click()
  await expect(page.getByRole('tabpanel', { name: 'Nach Absatz' }).getByRole('listitem').nth(1)).toContainText('¶ 2')
})
