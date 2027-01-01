import { describe, expect, it } from 'vitest'
import { detect } from '../../core/detect'
import { openFile, readPdf } from '../../core/import'
import { joinLines } from '../../core/import/pdf-layout'
import { openPdfInNode as openPdf } from '../../scripts/open-pdf'
import { pdfFile, type PdfLine } from '../../scripts/pdf-write'

// PDF documents (#88), all invented: the names, the mail, the properties.
const read = (...pages: PdfLine[][]) => readPdf(pdfFile({ pages: pages.map(lines => ({ lines })) }), openPdf)
const texts = async (...pages: PdfLine[][]) => (await read(...pages)).paragraphs.map(paragraph => paragraph.text)
/** Lines set below each other, 14 points apart. */
const block = (top: number, ...lines: string[]): PdfLine[] => lines.map((text, i) => ({ text, y: top - i * 14 }))

describe('the paragraphs of a PDF', () => {
  it('joins wrapped lines, splits at a gap and a heading, and knows the page', async () => {
    const { format, paragraphs } = await read(
      [{ text: 'Feedback review', y: 780, size: 20 }, ...block(740, 'Anna Berger wrote about the export, which takes', 'far too long since the update.'), ...block(690, 'The second paragraph.')],
      block(780, 'Second page, nothing personal.'),
    )
    expect(format).toBe('pdf')
    expect(paragraphs).toEqual([
      { index: 0, page: 1, text: 'Feedback review' },
      { index: 1, page: 1, text: 'Anna Berger wrote about the export, which takes far too long since the update.' },
      { index: 2, page: 1, text: 'The second paragraph.' },
      { index: 3, page: 2, text: 'Second page, nothing personal.' },
    ])
  })

  it('keeps a name together when it breaks across two lines, or two columns', async () => {
    expect(await texts(block(780, 'The call was with Anna', 'Berger from Linz.'))).toEqual(['The call was with Anna Berger from Linz.'])
    expect(await texts([...block(780, 'The first column ends with Anna'), { text: 'Berger from Linz.', x: 320, y: 780 + 28 }])).toEqual(['The first column ends with Anna Berger from Linz.'])
  })

  it('splits list entries, but not a date of birth that starts a line', async () => {
    expect(await texts(block(780, 'We need:', '- a faster export', '- an English invoice'))).toEqual(['We need:', '- a faster export', '- an English invoice'])
    expect(await texts(block(780, 'Die Kundin ist laut Vertrag geboren am', '12. März 1980 und wohnt in Wels.'))).toEqual(['Die Kundin ist laut Vertrag geboren am 12. März 1980 und wohnt in Wels.'])
  })

  it('reads pieces on one line as one text, and a turned page like an upright one', async () => {
    const line = [{ text: 'Name:', x: 72, y: 780 }, { text: 'Jürgen Groß', x: 160, y: 780 }]
    expect(await texts(line)).toEqual(['Name: Jürgen Groß'])
    const turned = await readPdf(pdfFile({ pages: [{ lines: block(500, 'A turned page with Anna', 'Berger on it.'), rotated: true }] }), openPdf)
    expect(turned.paragraphs.map(paragraph => paragraph.text)).toEqual(['A turned page with Anna Berger on it.'])
  })
})

describe('a value broken at the end of a line', () => {
  it.each([
    ['anna.berger@', 'example.com', 'anna.berger@example.com'],
    ['anna.berger', '@example.com', 'anna.berger@example.com'],
    ['anna.berger@example', '.com', 'anna.berger@example.com'],
    ['anna.berger@my-', 'example.com', 'anna.berger@my-example.com'],
    ['https://example.com/', 'invoices/12', 'https://example.com/invoices/12'],
    ['+43 660 123-', '4567', '+43 660 123-4567'],
    ['der Kunden-', 'service', 'der Kundenservice'],
    ['die E-Mail-', 'Adresse', 'die E-Mail-Adresse'],
    ['Vor-', 'und Nachteile', 'Vor- und Nachteile'],
    ['Kunden\u00AD', 'service', 'Kundenservice'],
    ['Anna', 'Berger', 'Anna Berger'],
    ['Danke.', 'Anna', 'Danke. Anna'],
  ])('%s + %s', (before, after, joined) => {
    expect(joinLines(before, after)).toBe(joined)
  })

  it('is found by the detectors', async () => {
    const [text] = await texts(block(780, 'Please write to anna.berger@', 'example.com or to the IBAN AT61 1904', '3002 3457 3201 about it.'))
    expect(detect(text!).map(detection => detection.type).sort()).toEqual(['EMAIL', 'IBAN'])
  })
})

describe('what a PDF carries besides its text', () => {
  const bytes = pdfFile({
    pages: [
      { lines: block(780, 'Some feedback.'), comments: ['Check with Tom Reilly', ''], fields: ['Priya Nair', ''] },
      { lines: [] },
    ],
    info: { Author: 'Tom Reilly', Title: 'Confidential notes', Producer: 'Invented Writer 1.0', CreationDate: 'D:20270101120000Z', Team: 'Example GmbH' },
    attachments: { 'customers.csv': 'name\nEva Pichler' },
  })

  it('is counted by kind, never by value, and opens through the registry', async () => {
    const opened = await openFile({ name: 'notes.pdf', bytes }, { openPdf })
    expect(opened).toMatchObject({ kind: 'document', format: { id: 'pdf' }, document: { format: 'pdf', pages: 2, paragraphs: [{ text: 'Some feedback.' }] } })
    if (opened.kind !== 'document') throw new Error('not a document')
    expect(opened.document.metadata).toEqual({
      properties: ['creator', 'title', 'software', 'dates', 'custom'],
      comments: 1, trackedChanges: { insertions: 0, deletions: 0 }, headersFooters: 0, images: 0, formFields: 1, attachments: 1, emptyPages: 1,
    })
    for (const value of ['Tom Reilly', 'Confidential', 'Invented', 'Example GmbH', 'Priya Nair', 'Eva Pichler', 'customers.csv']) expect(JSON.stringify(opened)).not.toContain(value)
  })

  it('leaves the bytes of the open file as they were', async () => {
    const before = bytes.slice()
    await readPdf(bytes, openPdf)
    expect(bytes).toEqual(before)
  })
})

describe('a PDF that cannot be read', () => {
  it('says so: no text, damaged, or locked', async () => {
    await expect(read([])).rejects.toMatchObject({ code: 'no-text' })
    await expect(readPdf(new TextEncoder().encode('%PDF-1.7 ...'), openPdf)).rejects.toMatchObject({ code: 'unreadable' })
    const locked = () => Promise.reject(Object.assign(new Error('No password given'), { name: 'PasswordException' }))
    await expect(readPdf(new Uint8Array([1]), locked)).rejects.toMatchObject({ code: 'password' })
  })
})
