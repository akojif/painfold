// The AI providers Painfold can send cleaned text to (Stage 3), as plain data
// and functions, so requests and errors are tested without a browser. What was
// checked about each provider, and why these: docs/ai-providers.md. Every
// endpoint here must also be in the pages' CSP (deploy/headers.ts).

export type ProviderId = 'anthropic' | 'ollama' | 'openai' | 'xai' | 'mistral' | 'azure'

/** The request shape a provider speaks: Anthropic's Messages API, Ollama's chat API, or the OpenAI chat completions API. */
export type ProviderApi = 'anthropic' | 'ollama' | 'openai'

export type ModelChoice = { id: string, name: string }

export type Provider = {
  id: ProviderId
  name: string
  api: ProviderApi
  /** Where requests go: the provider's API, Ollama on this computer, or the person's own Azure resource. */
  endpoint: string
  /** Whether it needs the person's API key. */
  needsKey: boolean
  /** How the key is sent. */
  auth: 'x-api-key' | 'bearer' | 'api-key' | 'none'
  /**
   * Whether the provider says a browser may call it with the person's key:
   * supported (Anthropic, by its header), undocumented (works when checked,
   * docs/ai-providers.md, but the provider says nothing), or local (Ollama).
   */
  browserAccess: 'supported' | 'undocumented' | 'local'
  /** The provider's terms on training and retention, linked from the consent step and the docs. */
  terms: { name: string, url: string }
  /** Where the models come from: a fixed list, the provider's list, or a deployment name the person types (Azure). */
  models: 'fixed' | 'listed' | 'typed'
}

export const ANTHROPIC: Provider = { id: 'anthropic', name: 'Anthropic', api: 'anthropic', endpoint: 'https://api.anthropic.com', needsKey: true, auth: 'x-api-key', browserAccess: 'supported', terms: { name: 'Anthropic, how long data is stored', url: 'https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data' }, models: 'fixed' }
export const OLLAMA: Provider = { id: 'ollama', name: 'Ollama', api: 'ollama', endpoint: 'http://localhost:11434', needsKey: false, auth: 'none', browserAccess: 'local', terms: { name: 'Ollama FAQ', url: 'https://docs.ollama.com/faq' }, models: 'listed' }
export const OPENAI: Provider = { id: 'openai', name: 'OpenAI', api: 'openai', endpoint: 'https://api.openai.com', needsKey: true, auth: 'bearer', browserAccess: 'undocumented', terms: { name: 'OpenAI, data controls in the API', url: 'https://developers.openai.com/api/docs/guides/your-data' }, models: 'listed' }
export const XAI: Provider = { id: 'xai', name: 'xAI', api: 'openai', endpoint: 'https://api.x.ai', needsKey: true, auth: 'bearer', browserAccess: 'undocumented', terms: { name: 'xAI, API security FAQ', url: 'https://docs.x.ai/developers/faq/security' }, models: 'listed' }
export const MISTRAL: Provider = { id: 'mistral', name: 'Mistral', api: 'openai', endpoint: 'https://api.mistral.ai', needsKey: true, auth: 'bearer', browserAccess: 'undocumented', terms: { name: 'Mistral, training opt-out', url: 'https://help.mistral.ai/en/articles/455207-can-i-opt-out-of-my-input-or-output-data-being-used-for-training' }, models: 'listed' }
/** Azure OpenAI: the endpoint is the person's own resource (azureProvider); the model is a deployment name they type. */
export const AZURE: Provider = { id: 'azure', name: 'Azure OpenAI', api: 'openai', endpoint: 'https://example.openai.azure.com', needsKey: true, auth: 'api-key', browserAccess: 'undocumented', terms: { name: 'Microsoft, data, privacy and security for Azure OpenAI', url: 'https://learn.microsoft.com/en-us/azure/foundry/responsible-ai/openai/data-privacy' }, models: 'typed' }

/** The providers in the order offered. Azure's endpoint is set per person (azureProvider). */
export const PROVIDERS: readonly Provider[] = [ANTHROPIC, OLLAMA, OPENAI, XAI, MISTRAL, AZURE]
export const providerOf = (id: ProviderId): Provider => PROVIDERS.find(provider => provider.id === id)!
export const apiOf = (id: ProviderId): ProviderApi => providerOf(id).api

/** An Azure OpenAI resource name: the first label of <resource>.openai.azure.com. */
export const AZURE_RESOURCE = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/
/** The Azure provider for the person's own resource, or nothing when the name is not a resource name. */
export function azureProvider(resource: string): Provider | undefined {
  const name = resource.trim().toLowerCase()
  if (!AZURE_RESOURCE.test(name)) return undefined
  return { ...AZURE, endpoint: `https://${name}.openai.azure.com` }
}

/** The request's URL for an OpenAI-compatible provider: Azure's v1 API needs no api-version. */
export const openAiBase = (provider: Provider) => (provider.id === 'azure' ? `${provider.endpoint}/openai/v1` : `${provider.endpoint}/v1`)

/** The headers that carry the key for a provider. */
export function authHeaders(provider: Provider, key: string): Record<string, string> {
  switch (provider.auth) {
    case 'x-api-key': return { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }
    case 'bearer': return { authorization: `Bearer ${key}` }
    case 'api-key': return { 'api-key': key }
    case 'none': return {}
  }
}

/** The list of a provider's models (OpenAI-compatible: GET /v1/models). */
export function openAiModelsRequest(provider: Provider, key: string): AiRequest {
  return { url: `${openAiBase(provider)}/models`, method: 'GET', headers: authHeaders(provider, key) }
}

/** The model ids in an OpenAI-compatible /v1/models answer, sorted. */
export function openAiModels(answer: unknown): ModelChoice[] {
  const data = (answer as { data?: Array<{ id?: unknown }> } | null)?.data
  if (!Array.isArray(data)) return []
  return data.flatMap(model => (typeof model.id === 'string' ? [{ id: model.id, name: model.id }] : [])).sort((a, b) => a.id.localeCompare(b.id))
}

/** A one-message chat with an OpenAI-compatible provider, for the connection test. */
export function openAiRequest(provider: Provider, key: string, model: string, text: string, maxTokens = 16): AiRequest {
  return {
    url: `${openAiBase(provider)}/chat/completions`,
    method: 'POST',
    headers: { 'content-type': 'application/json', ...authHeaders(provider, key) },
    body: JSON.stringify({ model, max_tokens: maxTokens, messages: [{ role: 'user', content: text }] }),
  }
}

/** Anthropic's models offered, the cheapest first: the default until the evaluation decides (#129). */
export const ANTHROPIC_MODELS: readonly ModelChoice[] = [
  { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5' },
  { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5' },
]

/** The only text a connection test sends: never feedback. */
export const TEST_TEXT = 'Hello'

export type AiRequest = { url: string, method: 'GET' | 'POST', headers: Record<string, string>, body?: string }

/** A one-message request to Anthropic's Messages API, straight from the browser. */
export function anthropicRequest(key: string, model: string, text: string, maxTokens = 16): AiRequest {
  return {
    url: `${ANTHROPIC.endpoint}/v1/messages`,
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      // Anthropic answers browsers only with this header (docs/ai-providers.md).
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({ model, max_tokens: maxTokens, messages: [{ role: 'user', content: text }] }),
  }
}

/** Ollama's list of installed models. */
export function ollamaModelsRequest(): AiRequest {
  return { url: `${OLLAMA.endpoint}/api/tags`, method: 'GET', headers: {} }
}

/** A one-message chat with a model in Ollama. */
export function ollamaRequest(model: string, text: string): AiRequest {
  return {
    url: `${OLLAMA.endpoint}/api/chat`,
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model, stream: false, messages: [{ role: 'user', content: text }] }),
  }
}

/** The names of the models in Ollama's answer to ollamaModelsRequest(). */
export function ollamaModels(answer: unknown): ModelChoice[] {
  const models = (answer as { models?: Array<{ name?: unknown }> } | null)?.models
  if (!Array.isArray(models)) return []
  return models.flatMap(model => (typeof model.name === 'string' ? [{ id: model.name, name: model.name }] : []))
}

/**
 * Why a request failed, in terms the interface can explain with a next step:
 * - unreachable: no answer at all. For Ollama: not running, not allowing this
 *   site (OLLAMA_ORIGINS), or the browser's local network permission refused.
 * - browserBlocked: the provider refuses browser calls for this key's
 *   organisation (an Anthropic organisation setting).
 * - invalidKey, noAccess, rateLimited, overloaded, modelMissing, other.
 */
export type AiProblem = 'unreachable' | 'browserBlocked' | 'invalidKey' | 'noAccess' | 'rateLimited' | 'overloaded' | 'modelMissing' | 'other'

/** Classifies a failed answer from its status and body; never returns or keeps the body. */
export function classifyFailure(status: number | undefined, body: string): AiProblem {
  if (status === undefined) return 'unreachable'
  if (status === 401 && /CORS requests are not allowed/i.test(body)) return 'browserBlocked'
  if (status === 401) return 'invalidKey'
  // xAI answers a wrong key with 400 "Incorrect API key provided".
  if (status === 400 && /incorrect api key/i.test(body)) return 'invalidKey'
  if (status === 403) return 'noAccess'
  if (status === 404) return 'modelMissing'
  if (status === 429) return 'rateLimited'
  if (status === 529 || status === 503 || status === 502) return 'overloaded'
  return 'other'
}
