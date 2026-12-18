import { describe, expect, it } from 'vitest'
import { openFile } from '../../core/import'
import { docxParagraphs, readDocx } from '../../core/import/docx'
import { zipEntries, zipEntry } from '../../core/import/zip'
import { docx, p, zip } from './zip-helpers'

// Word documents (#88), all invented: the names, the mail, the properties.
describe('the ZIP reader', () => {
  it('lists the entries and reads stored and deflated ones', async () => {
    for (const deflate of [false, true]) {
      const bytes = zip({ 'a.txt': 'hello', 'dir/b.txt': 'wörld' }, { deflate })
      const entries = zipEntries(bytes)
      expect(entries.map(entry => [entry.name, entry.method])).toEqual([['a.txt', deflate ? 8 : 0], ['dir/b.txt', deflate ? 8 : 0]])
      expect(new TextDecoder().decode(await zipEntry(bytes, entries[1]!))).toBe('wörld')
    }
  })

  it('refuses bytes that are not a ZIP', () => {
    expect(() => zipEntries(new TextEncoder().encode('not a zip at all, just text'))).toThrow()
  })
})

describe('a Word document', () => {
  const body = [
    p('Feedback review', 'Heading1'),
    p('Anna Berger wrote to support@example.com about the export.'),
    '<w:p><w:r><w:t xml:space="preserve">Second </w:t></w:r><w:r><w:t>paragraph,</w:t></w:r><w:r><w:tab/><w:t>with a tab &amp; an entity.</w:t></w:r></w:p>',
    '<w:p><w:r><w:br w:type="page"/></w:r></w:p>',
    '<w:p><w:ins w:id="1" w:author="Tom"><w:r><w:t>Inserted text stays.</w:t></w:r></w:ins> <w:del w:id="2" w:author="Tom"><w:r><w:delText>Deleted text goes.</w:delText></w:r></w:del></w:p>',
    '<w:p><w:r><w:lastRenderedPageBreak/><w:t>Third page.</w:t></w:r></w:p>',
    '<w:p/>',
  ].join('')

  it('reads the paragraphs with their page and heading style, keeps insertions and drops deletions', () => {
    expect(docxParagraphs(`<w:body>${body}</w:body>`)).toEqual([
      { index: 0, page: 1, text: 'Feedback review', style: 'heading1' },
      { index: 1, page: 1, text: 'Anna Berger wrote to support@example.com about the export.' },
      { index: 2, page: 1, text: 'Second paragraph, with a tab & an entity.' },
      { index: 3, page: 2, text: 'Inserted text stays.' },
      { index: 4, page: 3, text: 'Third page.' },
    ])
  })

  it('counts the metadata by kind, never by value, and opens through the registry', async () => {
    const bytes = docx(body, {
      'docProps/core.xml': '<cp:coreProperties><dc:creator>Anna Berger</dc:creator><cp:lastModifiedBy>Tom Reilly</cp:lastModifiedBy><dc:title></dc:title></cp:coreProperties>',
      'docProps/app.xml': '<Properties><Company>Example GmbH</Company></Properties>',
      'word/comments.xml': '<w:comments><w:comment w:id="0" w:author="Anna"><w:p><w:r><w:t>Check this</w:t></w:r></w:p></w:comment><w:comment w:id="1"/></w:comments>',
      'word/header1.xml': '<w:hdr><w:p><w:r><w:t>Confidential, Anna Berger</w:t></w:r></w:p></w:hdr>',
      'word/footer1.xml': '<w:ftr><w:p/></w:ftr>',
      'word/media/image1.png': new Uint8Array([0x89, 0x50, 0x4E, 0x47]),
    }, { deflate: true })
    const read = await readDocx(bytes)
    expect(read.metadata).toEqual({ properties: ['creator', 'lastModifiedBy', 'company'], comments: 2, trackedChanges: { insertions: 1, deletions: 1 }, headersFooters: 1, images: 1 })
    expect(JSON.stringify(read)).not.toContain('Tom Reilly')
    expect(JSON.stringify(read)).not.toContain('Confidential')
    expect(read.paragraphs).toHaveLength(5)
    const opened = await openFile({ name: 'notes.docx', bytes })
    expect(opened).toMatchObject({ kind: 'document', format: { id: 'docx' }, document: { format: 'docx' } })
  })
})
