import { describe, expect, it } from 'vitest'
import { toDocumentPdf, type DrawCharacter } from '../../core/export/pdf'
import { readPdf, type Paragraph } from '../../core/import'
import { openPdfInNode } from '../../scripts/open-pdf'

// The cleaned PDF, read back with the app's own reader. All texts are invented.
const drawn: string[] = []
const draw: DrawCharacter = (character) => {
  drawn.push(character)
  return { width: 96, height: 128, em: 96, descent: 32, rgb: new Uint8Array(96 * 128 * 3) }
}
const write = (...paragraphs: Array<Partial<Paragraph> & { text: string }>) => toDocumentPdf(paragraphs.map((paragraph, index) => ({ index, page: 1, ...paragraph })), draw)
const back = async (...paragraphs: Parameters<typeof write>) => (await readPdf(await write(...paragraphs), openPdfInNode)).paragraphs.map(({ page, text }) => [page, text])

describe('the cleaned document as a PDF', () => {
  it('keeps the paragraphs, the pages and the placeholders', async () => {
    const long = 'Anruf von [NAME_1] wegen der Rechnung: Der Export dauert seit dem letzten Update viel zu lange, und niemand meldet sich zurück. '.repeat(3).trim()
    expect(await back({ text: 'Feedback review', style: 'heading1' }, { text: long }, { text: 'Kurz.' }, { text: 'Next page for [EMAIL_2].', page: 2 })).toEqual([
      [1, 'Feedback review'], [1, long], [1, 'Kurz.'], [2, 'Next page for [EMAIL_2].'],
    ])
  })

  it('writes the characters of the standard font exactly, backslashes and brackets too', async () => {
    const text = 'Größe „übel“ – 20 € … (a\\b) <x> Ÿ Š ž ’ ½ ß'
    drawn.length = 0
    expect(await back({ text })).toEqual([[1, text]])
    expect(drawn).toEqual([])
  })

  it('draws each character the font does not have once, and it still copies as itself', async () => {
    drawn.length = 0
    expect(await back({ text: 'Łódź 👩‍💻 👍 and 👍 again' })).toEqual([[1, 'Łódź 👩‍💻 👍 and 👍 again']])
    expect(drawn).toEqual(['Ł', 'ź', '👩‍💻', '👍'])
  })

  it('holds more drawn characters than one font can', async () => {
    const text = Array.from({ length: 600 }, (_, i) => String.fromCharCode(0x4E00 + i)).join('')
    const read = await back({ text })
    expect(read.map(([, part]) => part).join('').replace(/\s/g, '')).toBe(text)
  })

  it('breaks a long text over pages and a long word over lines without losing anything', async () => {
    const pages = await back(...Array.from({ length: 120 }, (_, i) => ({ text: `Paragraph ${i}.` })))
    expect(pages.map(([, text]) => text)).toEqual(Array.from({ length: 120 }, (_, i) => `Paragraph ${i}.`))
    expect(pages.at(-1)![0]).toBeGreaterThan(1)
    const word = 'x'.repeat(400)
    expect((await back({ text: word })).map(([, text]) => text).join('').replace(/\s/g, '')).toBe(word)
  })

  it('leaves out invisible characters and has no properties, dates or producer', async () => {
    const bytes = await write({ text: 'In\u00ADvoice\u200B sent\u202Ftoday\u0007' })
    const { paragraphs, metadata } = await readPdf(bytes, openPdfInNode)
    expect(paragraphs[0]!.text).toBe('Invoice sent today')
    expect(metadata).toMatchObject({ properties: [], comments: 0, attachments: 0, formFields: 0 })
    expect(new TextDecoder().decode(bytes)).not.toMatch(/\/Info|\/Producer|\/CreationDate|\/Metadata/)
  })

  it('is a valid empty page for an empty document', async () => {
    await expect(readPdf(await write(), openPdfInNode)).rejects.toThrow('no-text')
  })
})
