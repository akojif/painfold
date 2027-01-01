import { describe, expect, it } from 'vitest'
import { read } from 'xlsx'
import { toDocumentDocx } from '../../core/export/docx'
import { fitsExcel, toXlsx } from '../../core/export/xlsx'
import { importFile, readDocx, type Paragraph } from '../../core/import'

// The cleaned Word and Excel files, read back with the app's own readers. All texts are invented.
describe('the cleaned document as a Word file', () => {
  it('keeps the text, the headings and the pages, and carries nothing else', async () => {
    const paragraphs: Paragraph[] = [
      { index: 0, page: 1, text: 'Überblick', style: 'heading1' },
      { index: 1, page: 1, text: 'Say <b>"hi"</b> & thanks to [NAME_1] 👍' },
      { index: 2, page: 2, text: 'Details', style: 'heading3' },
      { index: 3, page: 2, text: 'Łódź.' },
    ]
    const read = await readDocx(toDocumentDocx(paragraphs))
    expect(read.paragraphs).toEqual(paragraphs)
    expect(read.metadata).toMatchObject({ properties: [], comments: 0, headersFooters: 0, images: 0 })
  })

  it('leaves out control characters, which Word cannot open', () => {
    const bytes = toDocumentDocx([{ index: 0, page: 1, text: 'a\u0000b\u000Bc' }])
    expect(new TextDecoder().decode(bytes)).toContain('>abc<')
  })
})

describe('the cleaned table as an Excel file', () => {
  const back = async (rows: string[][]) => {
    const bytes = await toXlsx({ header: ['a', 'b'], rows }, 'Cleaned')
    return { bytes, table: await importFile({ name: 'x.xlsx', bytes }), sheet: read(bytes, { cellFormula: true }).Sheets.Cleaned! }
  }

  it('gives back every cell exactly as it was shown', async () => {
    const rows = [['007', '1.50'], ['-12,50', '4111111111111111'], ['3.5', '42'], ['=1+1', '+43 660 1234567'], ['Größe 👍', 'two\nlines'], ['1e5', '0']]
    expect((await back(rows)).table.rows).toEqual(rows)
  })

  it('stores numbers as numbers and anything like a formula as text', async () => {
    const { sheet } = await back([['42', '=HYPERLINK("https://example.com")'], ['007', '@SUM(A1)']])
    expect(sheet.A2).toMatchObject({ t: 'n', v: 42 })
    expect(sheet.A3).toMatchObject({ t: 's', v: '007' })
    for (const cell of [sheet.B2, sheet.B3]) {
      expect(cell.t).toBe('s')
      expect(cell.f).toBeUndefined()
    }
  })

  it('carries no author, dates or title', async () => {
    const { Props } = read((await back([['1', '2']])).bytes, { bookProps: true })
    for (const key of ['Author', 'LastAuthor', 'Title', 'Company', 'CreatedDate', 'ModifiedDate'] as const) expect(Props?.[key], key).toBeFalsy()
  })

  it('knows when a cell is too long for Excel', () => {
    expect(fitsExcel({ header: ['a'], rows: [['x'.repeat(32_767)]] })).toBe(true)
    expect(fitsExcel({ header: ['a'], rows: [['x'.repeat(32_768)]] })).toBe(false)
  })
})
