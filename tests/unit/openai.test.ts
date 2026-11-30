import { describe, expect, it } from 'vitest'
import { ANSWER_SCHEMA, answerText, openAiJsonRequest, openAiTaggingRequest, usageOf } from '../../core/ai/tagging'
import { MERGE_SCHEMA } from '../../core/ai/merge'
import { buildPayload } from '../../core/ai/payload'
import { AZURE, authHeaders, azureProvider, classifyFailure, MISTRAL, OPENAI, openAiBase, openAiModels, openAiModelsRequest, openAiRequest, PROVIDERS, providerOf, XAI } from '../../core/ai/providers'

// The OpenAI-compatible providers (#181): OpenAI, xAI, Mistral and the
// person's own Azure OpenAI resource, through one request shape. Keys and
// texts here are invented.

const KEY = 'not-a-real-key'

describe('the providers', () => {
  it('are the presets, each with its terms link, how it is called and whether it documents browser access', () => {
    expect(PROVIDERS.map(provider => provider.id)).toEqual(['anthropic', 'ollama', 'openai', 'xai', 'mistral', 'azure'])
    for (const provider of PROVIDERS) {
      expect(provider.terms.url).toMatch(/^https:\/\//)
      expect(provider.needsKey).toBe(provider.auth !== 'none')
    }
    expect(providerOf('anthropic').browserAccess).toBe('supported')
    expect(providerOf('ollama').browserAccess).toBe('local')
    for (const id of ['openai', 'xai', 'mistral', 'azure'] as const) expect(providerOf(id).browserAccess).toBe('undocumented')
  })

  it('builds the Azure provider from the person\'s resource name only, and refuses anything else', () => {
    expect(azureProvider('My-Resource')?.endpoint).toBe('https://my-resource.openai.azure.com')
    expect(openAiBase(azureProvider('my-resource')!)).toBe('https://my-resource.openai.azure.com/openai/v1')
    for (const bad of ['', 'a.b', 'evil.com/', '-x', 'x_y', 'a'.repeat(65)]) expect(azureProvider(bad), bad).toBeUndefined()
    expect(AZURE.models).toBe('typed')
  })

  it('sends the key the way each provider expects', () => {
    expect(authHeaders(OPENAI, KEY)).toEqual({ authorization: `Bearer ${KEY}` })
    expect(authHeaders(XAI, KEY)).toEqual({ authorization: `Bearer ${KEY}` })
    expect(authHeaders(azureProvider('r')!, KEY)).toEqual({ 'api-key': KEY })
    expect(authHeaders(providerOf('ollama'), KEY)).toEqual({})
  })

  it('lists the models from /v1/models, sorted, and nothing from a strange answer', () => {
    expect(openAiModelsRequest(MISTRAL, KEY)).toEqual({ url: 'https://api.mistral.ai/v1/models', method: 'GET', headers: { authorization: `Bearer ${KEY}` } })
    expect(openAiModels({ data: [{ id: 'b-model' }, { id: 'a-model' }, { object: 'model' }] })).toEqual([{ id: 'a-model', name: 'a-model' }, { id: 'b-model', name: 'b-model' }])
    expect(openAiModels({ error: 'x' })).toEqual([])
    expect(openAiModels(null)).toEqual([])
  })
})

describe('the OpenAI-compatible request', () => {
  it('sends only "Hello" for the connection test', () => {
    const request = openAiRequest(OPENAI, KEY, 'some-model', 'Hello')
    expect(request.url).toBe('https://api.openai.com/v1/chat/completions')
    expect(JSON.parse(request.body!)).toEqual({ model: 'some-model', max_tokens: 16, messages: [{ role: 'user', content: 'Hello' }] })
    expect(request.headers.authorization).toBe(`Bearer ${KEY}`)
  })

  it('holds the answer to the schema in strict mode, with the instructions as the system message', () => {
    const { payload } = buildPayload([{ item: 'a', text: 'The export is slow.' }], 'xai', 'grok-model')
    const request = openAiTaggingRequest(XAI, KEY, payload, payload.texts)
    const body = JSON.parse(request.body!)
    expect(request.url).toBe('https://api.x.ai/v1/chat/completions')
    expect(body.model).toBe('grok-model')
    expect(body.messages[0]).toEqual({ role: 'system', content: payload.instructions })
    expect(body.messages[1].role).toBe('user')
    expect(body.messages[1].content).toContain('The export is slow.')
    expect(body.response_format).toEqual({ type: 'json_schema', json_schema: { name: 'tagging', strict: true, schema: ANSWER_SCHEMA } })
  })

  it('uses the deployment name as the model on Azure, on the v1 path without an api-version', () => {
    const request = openAiJsonRequest(azureProvider('my-resource')!, KEY, 'my-deployment', 'system', 'content', MERGE_SCHEMA, 'merge')
    expect(request.url).toBe('https://my-resource.openai.azure.com/openai/v1/chat/completions')
    expect(JSON.parse(request.body!).model).toBe('my-deployment')
    expect(request.headers['api-key']).toBe(KEY)
  })

  it('both schemas are strict already: every property required, no additional ones', () => {
    const check = (schema: unknown) => {
      const node = schema as { type?: string, properties?: Record<string, unknown>, required?: string[], additionalProperties?: boolean, items?: unknown }
      if (node.type === 'object') {
        expect(node.additionalProperties).toBe(false)
        expect(node.required).toEqual(Object.keys(node.properties ?? {}))
        for (const child of Object.values(node.properties ?? {})) check(child)
      }
      if (node.items) check(node.items)
    }
    check(ANSWER_SCHEMA)
    check(MERGE_SCHEMA)
  })
})

describe('the OpenAI-compatible answer', () => {
  const body = (choice: object, usage = { prompt_tokens: 12, completion_tokens: 34 }) => JSON.stringify({ choices: [choice], usage })

  it('reads the message, and says when it was cut off or refused', () => {
    expect(answerText('openai', body({ finish_reason: 'stop', message: { content: '{"texts":[]}' } }))).toBe('{"texts":[]}')
    expect(answerText('mistral', body({ finish_reason: 'length', message: { content: '{"te' } }))).toBe('cutOff')
    expect(answerText('xai', body({ finish_reason: 'content_filter', message: { content: null } }))).toBe('refused')
    expect(answerText('azure', body({ finish_reason: 'stop', message: { content: null, refusal: 'no' } }))).toBe('refused')
    expect(answerText('openai', JSON.stringify({ choices: [] }))).toBe('invalid')
    expect(answerText('openai', 'not json')).toBe('invalid')
  })

  it('reports the tokens used', () => {
    expect(usageOf('openai', body({ finish_reason: 'stop', message: { content: 'x' } }))).toEqual({ input: 12, output: 34 })
    expect(usageOf('anthropic', JSON.stringify({ usage: { input_tokens: 1, output_tokens: 2 } }))).toEqual({ input: 1, output: 2 })
  })

  it('classifies a wrong key on xAI (a 400) like a wrong key elsewhere, and a blocked request as unreachable', () => {
    expect(classifyFailure(400, '{"code":"invalid-argument","error":"Incorrect API key provided."}')).toBe('invalidKey')
    expect(classifyFailure(400, '{"error":"bad request"}')).toBe('other')
    expect(classifyFailure(401, '')).toBe('invalidKey')
    expect(classifyFailure(undefined, '')).toBe('unreachable')
  })
})
