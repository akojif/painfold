import { describe, expect, it } from 'vitest'
import { detectItems } from '../../core/detect/items'
import { cleanedDocumentName, toDocumentMarkdown, toDocumentText } from '../../core/export/document'
import type { ReadDocument } from '../../core/import/docx'
import { itemsFromDocument, paragraphId, rebuildDocument } from '../../core/items/document'
import { textItems } from '../../core/items/table'
import { placeOf } from '../../core/items/types'
import { Review } from '../../core/review/review'

// The document adapter and export (#88), on an invented document.
const document: ReadDocument = { format: 'docx', metadata: { properties: ['creator'], comments: 1, trackedChanges: { insertions: 0, deletions: 0 }, headersFooters: 0, images: 0 }, paragraphs: [
  { index: 0, page: 1, text: 'Feedback review', style: 'heading1' },
  { index: 1, page: 1, text: 'Anna Berger wrote to support@example.com about the export.' },
  { index: 2, page: 2, text: 'Second page, nothing personal.' },
] }

describe('items from a document', () => {
  it('make every paragraph a unit with a main item placed on its page', () => {
    const { items, units } = itemsFromDocument(document)
    expect(units.map(unit => unit.id)).toEqual(['paragraph:0', 'paragraph:1', 'paragraph:2'])
    expect(items.map(item => [item.id, item.display, item.text])).toEqual([['paragraph:0', 'main', 'Feedback review'], ['paragraph:1', 'main', 'Anna Berger wrote to support@example.com about the export.'], ['paragraph:2', 'main', 'Second page, nothing personal.']])
    expect(placeOf(units[2]!.source)).toEqual({ kind: 'paragraph', number: 3, page: 2 })
    expect(paragraphId(7)).toBe('paragraph:7')
  })
})

describe('the cleaned document', () => {
  const set = itemsFromDocument(document)
  const review = new Review(set.items, detectItems(textItems(set.items)))
  review.removeAllLeft()
  const paragraphs = rebuildDocument(document, item => review.cleanedItem(item.id))

  it('keeps the order, pages and headings, and cleans the text', () => {
    expect(paragraphs.map(paragraph => [paragraph.page, paragraph.style, paragraph.text])).toEqual([
      [1, 'heading1', 'Feedback review'],
      [1, undefined, 'Anna Berger wrote to [EMAIL_1] about the export.'],
      [2, undefined, 'Second page, nothing personal.'],
    ])
  })

  it('writes plain text with a page mark and Markdown with headings, without the removed value', () => {
    const text = toDocumentText(paragraphs, page => `[Page ${page}]`)
    expect(text).toBe('Feedback review\n\nAnna Berger wrote to [EMAIL_1] about the export.\n\n[Page 2]\n\nSecond page, nothing personal.\n')
    const markdown = toDocumentMarkdown(paragraphs)
    expect(markdown).toBe('# Feedback review\n\nAnna Berger wrote to [EMAIL_1] about the export.\n\nSecond page, nothing personal.\n')
    expect(text).not.toContain('support@example.com')
    expect(markdown).not.toContain('support@example.com')
    expect(cleanedDocumentName('Notes v2.DOCX', 'md')).toBe('Notes v2_cleaned.md')
  })
})
