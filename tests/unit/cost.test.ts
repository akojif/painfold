import { describe, expect, it } from 'vitest'
import { PRICES } from '../../core/ai/cost'

// The stored prices (#210): every entry is typed from a provider's price list
// with the date it was checked; nothing is guessed, so each is positive and dated.
describe('the stored prices', () => {
  it('cover models of Anthropic, OpenAI, xAI and Mistral, each positive and dated', () => {
    for (const [model, price] of Object.entries(PRICES)) {
      expect(price.input, model).toBeGreaterThan(0)
      expect(price.output, model).toBeGreaterThan(0)
      expect(price.checked, model).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
    for (const prefix of ['claude-', 'gpt-', 'grok-', 'mistral-', 'ministral-']) expect(Object.keys(PRICES).some(model => model.startsWith(prefix)), prefix).toBe(true)
  })
})
