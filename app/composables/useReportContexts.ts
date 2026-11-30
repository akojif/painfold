import type { ItemContext } from '~~/core/ai/segments'

/**
 * The analysed texts with their rows' values for the report's segments and
 * trends (#187): the columns kept as they are (a date, a rating), and the
 * checked short columns (channel, plan, country) by their cleaned value, so a
 * removed finding is a placeholder there and lands in Other, never a heading.
 * From the open file's review, or from the demo's stored items when no file
 * is open. Counted in the browser; nothing here is sent.
 */
export function useReportContexts() {
  const tagging = useTagging()
  const session = useSession()
  return computed<ItemContext[]>(() => {
    const tagged = tagging.result.value?.tagged
    if (!tagged) return []
    const demo = tagging.demo.value
    const review = (session.revision.value, session.review.value)
    const contexts: ItemContext[] = []
    for (const shortId of tagged.keys()) {
      const item = tagging.itemOf.value.get(shortId) ?? shortId
      if (demo) {
        contexts.push({ item, attributes: demo.items[item]?.attributes ?? {} })
        continue
      }
      const unit = session.itemById(item)?.unit ?? ''
      const attributes: Record<string, string> = { ...session.attributesOfUnit(unit) }
      for (const other of session.itemsOfUnit(unit)) {
        if (other.display === 'short' && other.label && review) attributes[other.label] = review.cleanedItem(other.id)
      }
      contexts.push({ item, attributes })
    }
    return contexts
  })
}
