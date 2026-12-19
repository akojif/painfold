import { readFileSync } from 'node:fs'
import { expect, openSample, test } from './fixtures'

// The fonts and the page colours are read from the stylesheet and the documented
// palette (docs/design/palette.md), so a design change lands in those two places
// and this test keeps checking that the site shows what they say.
const css = readFileSync(new URL('../../app/assets/css/main.css', import.meta.url), 'utf8')
const palette = readFileSync(new URL('../../docs/design/palette.md', import.meta.url), 'utf8')
/** Every family declared with @font-face, once. */
const declaredFamilies = [...new Set([...css.matchAll(/@font-face\s*{[^}]*font-family:\s*"([^"]+)"/g)].map(([, family]) => family!))]
const firstFamily = (variable: string) => /"([^"]+)"/.exec(new RegExp(`${variable}:\\s*([^;]+);`).exec(css)![1]!)![1]!
const displayFamily = firstFamily('--font-display')
const bodyFamily = firstFamily('--font-sans')
/** A documented role's colour as the browser reports it, e.g. rgb(246, 245, 240). */
function documented(role: string, theme: 'light' | 'dark'): string {
  const row = new RegExp(`^\\| ${role} \\| (#[0-9A-Fa-f]{6}) \\| (#[0-9A-Fa-f]{6}) \\|$`, 'm').exec(palette)!
  const hex = theme === 'light' ? row[1]! : row[2]!
  return `rgb(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`
}

test('the interface fonts are self-hosted and load, and the headings and the body use the declared families', async ({ page }) => {
  const fontRequests: string[] = []
  page.on('request', (request) => {
    if (request.resourceType() === 'font') fontRequests.push(request.url())
  })

  await page.goto('/')
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].filter(face => face.status === 'loaded').map(face => face.family.replaceAll('"', ''))
  })

  expect(declaredFamilies.length).toBeGreaterThanOrEqual(2)
  for (const family of declaredFamilies) expect(loaded, family).toContain(family)
  expect(await page.locator('h1').evaluate(element => getComputedStyle(element).fontFamily)).toMatch(new RegExp(`^"?${displayFamily}`))
  expect(await page.locator('body').evaluate(element => getComputedStyle(element).fontFamily)).toMatch(new RegExp(`^"?${bodyFamily}"?,`))
  expect(fontRequests.length).toBeGreaterThan(0)
  // The foreign-request fixture already fails on other origins; this states the intent.
  for (const url of fontRequests) expect(url).toMatch(/\.woff2$/)
})

for (const scheme of ['light', 'dark'] as const) {
  test(`the ${scheme} system theme applies its page and text colours`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/')
    const body = page.locator('body')
    await expect(body).toHaveCSS('background-color', documented('canvas', scheme))
    await expect(body).toHaveCSS('color', documented('fg', scheme))
  })
}

// The website's header has one button that flips the theme (the design of 2026-12-19); the workspace keeps System, Light and Dark.
test('the theme button overrides the system and is remembered; the workspace\'s System forgets it', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  const body = page.locator('body')
  await expect(body).toHaveCSS('background-color', documented('canvas', 'dark'))
  await page.reload()
  await expect(body).toHaveCSS('background-color', documented('canvas', 'dark'))
  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await expect(body).toHaveCSS('background-color', documented('canvas', 'light'))
  expect(await page.evaluate(() => ({ ...localStorage }))).toEqual({ 'painfold-theme': 'light' })
  await page.goto('/app/')
  await openSample(page)
  await page.getByRole('button', { name: 'System' }).click()
  await expect(body).toHaveCSS('background-color', documented('canvas', 'light'))
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
})
