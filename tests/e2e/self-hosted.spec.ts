import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from './fixtures'

// Everything the site loads ships from the site itself (docs/design.md,
// "Never": external fonts, images or scripts). This reads the built output and
// fails on any resource loaded from another origin: fonts and images in CSS,
// scripts, stylesheets, preloads, images and media in HTML. Links to other
// sites (<a href>) are allowed; what the page fetches is not.
const OUTPUT = new URL('../../.output/public/', import.meta.url).pathname

function* files(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) yield* files(path)
    else if (/\.(html|css|js|mjs)$/.test(name)) yield path
  }
}

const OFF_ORIGIN = /https?:\/\/[^\s"')]+/g

test('the build loads no font, image, script or style from another origin', () => {
  const found: string[] = []
  for (const path of files(OUTPUT)) {
    const text = readFileSync(path, 'utf8')
    const relative = path.slice(OUTPUT.length)
    if (path.endsWith('.css')) {
      for (const match of text.matchAll(/url\(\s*["']?(https?:\/\/[^"')]+)/g)) found.push(`${relative}: ${match[1]}`)
    }
    else if (path.endsWith('.html')) {
      for (const tag of text.matchAll(/<(link|script|img|source|video|audio|iframe|object|embed)\b[^>]*>/g)) {
        const attributes = tag[0]
        if (tag[1] === 'link' && !/rel=["'](stylesheet|preload|modulepreload|prefetch|icon|manifest)["']/.test(attributes)) continue
        for (const url of attributes.match(OFF_ORIGIN) ?? []) found.push(`${relative}: <${tag[1]}> ${url}`)
      }
    }
  }
  expect(found, 'off-origin resources in the build').toEqual([])
})
