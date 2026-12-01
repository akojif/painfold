import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { FACTS_PATH, facts } from '../../scripts/write-facts'

// The facts the start page shows are generated, never typed: data/facts.json
// must equal what the code and the repository say today (run `node
// scripts/write-facts.ts` after adding a detector, a language or a test).
describe('the facts of the start page', () => {
  it('are current in data/facts.json', () => {
    const stored = JSON.parse(readFileSync(FACTS_PATH, 'utf8')) as ReturnType<typeof facts>
    expect(stored).toEqual(facts())
  })

  it('say what the code says', () => {
    const current = facts()
    expect(current.serversReceivingTheFile).toBe(0)
    expect(current.languages).toBe(2)
    expect(current.kinds).toBeGreaterThanOrEqual(13)
    expect(current.license).toBe('MIT')
    expect(current.e2eTests).toBeGreaterThan(100)
    expect(current.unitTests).toBeGreaterThan(100)
  })
})
