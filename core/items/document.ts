// The document adapter (#88): a Word document as items and units, and the
// cleaned items put back into paragraphs. Every paragraph is a unit and its
// text a 'main' item, id "paragraph:<index>", with its page on the source so
// the review can say "Page 3, paragraph 2". The document's metadata is never
// an item: it is counted for the cleaning report and left out of every export.
import type { Paragraph, ReadDocument } from '../import/docx.ts'
import type { Item, ItemSet, Unit } from './types.ts'

export const paragraphId = (index: number) => `paragraph:${index}`

export function itemsFromDocument(document: ReadDocument): ItemSet {
  const items: Item[] = []
  const units: Unit[] = []
  for (const paragraph of document.paragraphs) {
    const unit = paragraphId(paragraph.index)
    const source = { kind: 'paragraph' as const, index: paragraph.index, page: paragraph.page }
    units.push({ id: unit, source, attributes: {} })
    items.push({ id: unit, text: paragraph.text, source, unit, display: 'main' })
  }
  return { items, units }
}

/** The paragraphs with every item replaced by its cleaned text. `cleaned` is called once per paragraph. */
export function rebuildDocument(document: ReadDocument, cleaned: (item: Item) => string): Paragraph[] {
  const { items } = itemsFromDocument(document)
  const byId = new Map(items.map(item => [item.id, cleaned(item)]))
  return document.paragraphs.map(paragraph => ({ ...paragraph, text: byId.get(paragraphId(paragraph.index)) ?? paragraph.text }))
}
