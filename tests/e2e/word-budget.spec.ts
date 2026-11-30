import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

// The word budget of the public pages (docs/design.md): visible words in the
// page's main content, with disclosures collapsed and screen-reader-only text
// left out, in both languages. Public pages show and link; the docs explain.
const BUDGET = { start: 370 }

/** The visible words inside the main landmark, as a reader sees them. */
async function visibleWords(page: Page): Promise<number> {
  return page.locator('main').evaluate((main) => {
    const shown = (element: Element) => {
      const style = getComputedStyle(element)
      return style.display !== 'none' && style.visibility !== 'hidden' && !element.classList.contains('sr-only')
    }
    const words: string[] = []
    const walk = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        if (node.parentElement && shown(node.parentElement)) words.push(...(node.textContent ?? '').trim().split(/\s+/).filter(Boolean))
        return
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return
      const element = node as Element
      if (['SCRIPT', 'STYLE', 'TEMPLATE'].includes(element.tagName) || !shown(element)) return
      if (element.tagName === 'DETAILS' && !(element as HTMLDetailsElement).open) {
        const summary = element.querySelector('summary')
        if (summary) walk(summary)
        return
      }
      for (const child of element.childNodes) walk(child)
    }
    walk(main)
    return words.length
  })
}

for (const [lang, path] of [['English', '/'], ['German', '/de/']] as const) {
  test(`the ${lang} start page stays within its word budget (${BUDGET.start})`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const words = await visibleWords(page)
    expect(words, `${words} visible words in main`).toBeLessThanOrEqual(BUDGET.start)
  })
}
