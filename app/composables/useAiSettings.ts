import { ANTHROPIC_MODELS, providerOf, type ModelChoice, type Provider, type ProviderId } from '~~/core/ai/providers'

// Where the analysis runs (Stage 3, #181): one of the preset providers with
// the person's own key, or Ollama on this computer. Held for this visit in
// memory. A key is only stored when the person asks for it ("Remember on this
// device"), per provider, in this browser's storage under painfold.<provider>-key,
// and removed again when they untick it.
const KEY_PROVIDERS: readonly ProviderId[] = ['anthropic', 'openai', 'xai', 'mistral']
const storageKey = (provider: ProviderId) => `painfold.${provider}-key`

const provider = ref<ProviderId>('anthropic')
const model = ref(ANTHROPIC_MODELS[0]!.id)
const keys = reactive<Record<ProviderId, string>>({ anthropic: '', ollama: '', openai: '', xai: '', mistral: '' })
const remember = reactive<Record<ProviderId, boolean>>({ anthropic: false, ollama: false, openai: false, xai: false, mistral: false })
/** The model chosen from a provider's own list (OpenAI, xAI, Mistral), and the lists as last fetched. */
const listedModel = reactive<Partial<Record<ProviderId, string>>>({})
const listedModels = reactive<Partial<Record<ProviderId, ModelChoice[]>>>({})
const ollamaModel = ref<string>()
// Whether the connection test worked for the current settings: Analyze shows the
// step that sends only then (#141). Any change of settings clears it.
const tested = ref(false)
let loaded = false

function read(name: string): string | undefined {
  try {
    return localStorage.getItem(name) ?? undefined
  }
  catch {
    return undefined
  }
}

function write(name: string, value: string | undefined) {
  try {
    if (value) localStorage.setItem(name, value)
    else localStorage.removeItem(name)
  }
  catch {
    // Storage blocked: the value stays in memory for this visit only.
  }
}

export function useAiSettings() {
  if (import.meta.client && !loaded) {
    loaded = true
    for (const id of KEY_PROVIDERS) {
      const stored = read(storageKey(id))
      if (stored) {
        keys[id] = stored
        remember[id] = true
      }
    }
    // Detached, so it keeps working after the page that first asked is gone.
    effectScope(true).run(() => {
      for (const id of KEY_PROVIDERS) watch([() => keys[id], () => remember[id]], ([current, keep]) => write(storageKey(id), keep ? current.trim() : undefined))
    })
  }

  /** The chosen provider. */
  const activeProvider = computed<Provider | undefined>(() => providerOf(provider.value))
  /** The chosen model's id: a fixed one, a listed one, or Ollama's. */
  const activeModel = computed<string>(() => {
    switch (provider.value) {
      case 'anthropic': return model.value
      case 'ollama': return ollamaModel.value ?? ''
      default: return listedModel[provider.value] ?? ''
    }
  })
  /** The chosen model's name for people: Anthropic's names, else the id. */
  const activeModelName = computed<string>(() => {
    if (provider.value === 'anthropic') return ANTHROPIC_MODELS.find(choice => choice.id === model.value)?.name ?? model.value
    return activeModel.value
  })
  /** The key of the chosen provider. */
  const key = computed({ get: () => keys[provider.value], set: (value: string) => (keys[provider.value] = value) })
  const rememberKey = computed({ get: () => remember[provider.value], set: (value: boolean) => (remember[provider.value] = value) })

  /** Forgets the keys from memory; a key the person chose to remember stays stored. */
  function forgetKey() {
    for (const id of KEY_PROVIDERS) if (!remember[id]) keys[id] = ''
  }

  return { provider, model, keys, remember, key, rememberKey, listedModel, listedModels, ollamaModel, tested, activeProvider, activeModel, activeModelName, forgetKey }
}
