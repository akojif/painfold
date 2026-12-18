import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// The demo assets (#223): every image the README and docs/how-it-works.md show
// exists, nothing lies in docs/media unreferenced, and the GIF stays small
// enough for the README. The files are made by scripts/demo-media.ts.
const DOCS = ['README.md', 'docs/how-it-works.md']
const referenced = new Set(DOCS.flatMap(file => [...readFileSync(file, 'utf8').matchAll(/\(((?:docs\/)?media\/[\w.-]+)\)|srcset="(media\/[\w.-]+)"/g)].map(match => (match[1] ?? match[2])!.replace(/^docs\//, ''))))

describe('the demo assets', () => {
  it('exist for every reference in the README and docs/how-it-works.md', () => {
    expect(referenced.size).toBeGreaterThan(5)
    for (const path of referenced) expect(existsSync(`docs/${path}`), path).toBe(true)
  })

  it('leave no unreferenced image in docs/media', () => {
    const files = readdirSync('docs/media').filter(name => /\.(png|gif)$/.test(name)).map(name => `media/${name}`)
    expect(files.filter(file => !referenced.has(file))).toEqual([])
  })

  it('keep the GIF under 5 MB', () => {
    expect(statSync('docs/media/demo.gif').size).toBeLessThan(5 * 1024 * 1024)
  })
})
