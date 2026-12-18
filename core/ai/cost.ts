// A cost estimate before anything is sent (#125), computed here, never with a
// provider's token counter (that would already send the text). Tokens are
// estimated from characters: about 3.5 characters per token for German and
// English text, with a ±30% range.
//
// Calibrated on one real run (#126, 2026-11-14): the sample file, 200 texts in
// 8 batches, with Claude Haiku 5.5. Anthropic reported 21,652 tokens in and
// 53,580 out ($0.0290). Two costs the characters alone miss:
// - each request carries the answer schema, which Anthropic adds to the prompt
//   for structured output: about 1,700 tokens per batch on top of the
//   instructions;
// - the answer includes the model's thinking (adaptive, on by default), about
//   270 tokens per text instead of the ~80 the JSON alone needs.
// Claude Sonnet 5.5 is not measured yet; it may think more per text.
//
// Merging (#127) adds one request per kind with the labels found: about 20
// tokens in per text (the labels as sent), and about 2,500 tokens of thinking
// per request plus 8 per text in the answer. Measured on a second run with
// Haiku 5.5 (sample file, 2026-11-14): 9,801 tokens in and 9,181 out for the
// merging, 31,453 in and 62,750 out ($0.0345) in all.
import { BATCH_SIZE, type AnalysisPayload } from './payload.ts'
import { apiOf, type ProviderApi } from './providers.ts'

export type Price = { input: number, output: number, checked: string }
/**
 * US dollars per million tokens, standard tier, typed from each provider's own
 * price list on the date checked (#210), never guessed. A model without an
 * entry shows no estimate. The lists:
 * - Anthropic: https://www.anthropic.com/pricing (2026-11-13)
 * - OpenAI: https://developers.openai.com/api/docs/pricing (2026-12-01), the
 *   prices for prompts under 272K tokens; a batch here is far smaller.
 * - xAI: https://docs.grok.com/docs/models (2026-12-01), the prices for
 *   prompts under 200K tokens.
 * - Mistral: https://docs.mistral.ai/inference/pricing (2026-12-01), with the
 *   aliases its model pages list. Magistral and Medium have no published price.
 */
const anthropic = '2026-11-13'
const checked = '2026-12-01'
export const PRICES: Record<string, Price> = {
  'claude-haiku-5-5': { input: 0.10, output: 0.50, checked: anthropic },
  'claude-sonnet-5-5': { input: 2, output: 10, checked: anthropic },
  // OpenAI
  'gpt-5.5': { input: 5, output: 30, checked },
  'gpt-5.4': { input: 2.5, output: 15, checked },
  'gpt-5.4-mini': { input: 0.75, output: 4.5, checked },
  'gpt-5.4-nano': { input: 0.2, output: 1.25, checked },
  'gpt-5.2': { input: 1.75, output: 14, checked },
  'gpt-5.1': { input: 1.25, output: 10, checked },
  'gpt-5': { input: 1.25, output: 10, checked },
  'gpt-5-mini': { input: 0.25, output: 2, checked },
  'gpt-5-nano': { input: 0.05, output: 0.4, checked },
  'gpt-4.1': { input: 2, output: 8, checked },
  'gpt-4.1-mini': { input: 0.4, output: 1.6, checked },
  'gpt-4o': { input: 2.5, output: 10, checked },
  'gpt-4o-mini': { input: 0.15, output: 0.6, checked },
  'gpt-6.2-astra': { input: 8, output: 40, checked },
  'gpt-6.2-sol': { input: 2, output: 10, checked },
  'gpt-6-astra': { input: 10, output: 50, checked },
  'gpt-6.1-sol': { input: 2, output: 10, checked },
  'gpt-6.1-terra': { input: 1, output: 5, checked },
  'gpt-6-luna': { input: 0.1, output: 0.5, checked },
  'gpt-6-sol': { input: 2, output: 10, checked },
  'gpt-5.6-sol': { input: 5, output: 30, checked },
  'gpt-5.6-terra': { input: 2, output: 12, checked },
  'gpt-5.6-luna': { input: 0.2, output: 1.2, checked },
  // xAI
  'grok-4.7': { input: 2, output: 6, checked },
  'grok-4.6': { input: 2, output: 6, checked },
  'grok-4.5': { input: 2, output: 6, checked },
  'grok-4.3': { input: 1.25, output: 2.5, checked },
  'grok-4.20-0309-reasoning': { input: 1.25, output: 2.5, checked },
  'grok-4.20-0309-non-reasoning': { input: 1.25, output: 2.5, checked },
  'grok-4.20-multi-agent-0309': { input: 1.25, output: 2.5, checked },
  // Mistral
  'mistral-large-4-0': { input: 0.7, output: 2.1, checked },
  'mistral-large': { input: 0.7, output: 2.1, checked },
  'mistral-small-latest': { input: 0.15, output: 0.6, checked },
  'mistral-small-4-0-26-03': { input: 0.15, output: 0.6, checked },
  'mistral-small-2603': { input: 0.15, output: 0.6, checked },
  'ministral-14b-latest': { input: 0.2, output: 0.2, checked },
  'ministral-3-14b-25-12': { input: 0.2, output: 0.2, checked },
  'ministral-14b-2512': { input: 0.2, output: 0.2, checked },
  'ministral-8b-latest': { input: 0.15, output: 0.15, checked },
  'ministral-3-8b-25-12': { input: 0.15, output: 0.15, checked },
  'ministral-8b-2512': { input: 0.15, output: 0.15, checked },
  'ministral-3b-latest': { input: 0.1, output: 0.1, checked },
  'ministral-3-3b-25-12': { input: 0.1, output: 0.1, checked },
  'ministral-3b-2512': { input: 0.1, output: 0.1, checked },
}

const CHARACTERS_PER_TOKEN = 3.5
const RANGE = 0.3

/** Per request shape: tokens added to every batch beyond the instructions, and answer tokens per text. */
const OVERHEAD: Record<ProviderApi, { perBatch: number, outputPerText: number }> = {
  // Measured: the structured-output schema, and thinking plus the JSON.
  anthropic: { perBatch: 1700, outputPerText: 270 },
  // Not measured: Ollama constrains the answer without adding a prompt, and small local models do not think. Free either way.
  ollama: { perBatch: 0, outputPerText: 80 },
  // Not measured (#210): strict JSON schema answers, counted as the JSON alone; a model that reasons before answering costs more than this estimate says.
  openai: { perBatch: 0, outputPerText: 80 },
}

// Merging: one request per kind (jobs, pains, gains).
const MERGE_REQUESTS = 3
const MERGE_INPUT_PER_TEXT = 20
const MERGE_OUTPUT_PER_TEXT = 8
// Thinking before each merge answer.
const MERGE_OUTPUT_PER_REQUEST: Record<ProviderApi, number> = { anthropic: 2500, ollama: 0, openai: 0 }

export type Estimate = { inputTokens: number, outputTokens: number, cost?: { low: number, high: number, checked: string } }

/** Tokens in and out for the whole payload, and the cost range where the model has a price (Ollama has none). */
export function estimate(payload: AnalysisPayload): Estimate {
  const { perBatch, outputPerText } = OVERHEAD[apiOf(payload.provider)]
  const batches = Math.ceil(payload.texts.length / BATCH_SIZE)
  const characters = payload.texts.reduce((sum, { id, text }) => sum + id.length + text.length, 0) + batches * payload.instructions.length
  const merge = payload.texts.length === 0 ? 0 : MERGE_REQUESTS
  const inputTokens = Math.round(characters / CHARACTERS_PER_TOKEN) + batches * perBatch
    + merge * (Math.round(payload.mergeInstructions.length / CHARACTERS_PER_TOKEN) + perBatch) + payload.texts.length * MERGE_INPUT_PER_TEXT
  const outputTokens = payload.texts.length * (outputPerText + MERGE_OUTPUT_PER_TEXT) + merge * MERGE_OUTPUT_PER_REQUEST[apiOf(payload.provider)]
  const price = PRICES[payload.model]
  if (!price) return { inputTokens, outputTokens }
  const dollars = (inputTokens * price.input + outputTokens * price.output) / 1_000_000
  return { inputTokens, outputTokens, cost: { low: dollars * (1 - RANGE), high: dollars * (1 + RANGE), checked: price.checked } }
}
