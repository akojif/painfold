import { ANTHROPIC_MODELS, azureProvider, providerOf, type ModelChoice, type Provider, type ProviderId } from '~~/core/ai/providers'

// Where the analysis runs (Stage 3, #181): one of the preset providers with
// the person's own key, or Ollama on this computer. Held for this visit in
// memory. A key is only stored when the person asks for it ("Remember on this
// device"), per provider, in this browser's storage under painfold.<provider>-key,
// and removed again when they untick it. Azure's resource and deployment names
// are stored with its key, the same way.
const KEY_PROVIDERS: readonly ProviderId[] = ['anthropic', 'openai', 'xai', 'mistral', 'azure']
const storageKey = (provider: ProviderId) => `painfold.${provider}-key`
const AZURE_STORAGE = 'painfold.azure-settings'

const provider = ref<ProviderId>('anthropic')
const model = ref(ANTHROPIC_MODELS[0]!.id)
const keys = reactive<Record<ProviderId, string>>({ anthropic: '', ollama: '', openai: '', xai: '', mistral: '', azure: '' })
const remember = reactive<Record<ProviderId, boolean>>({ anthropic: false, ollama: false, openai: false, xai: false, mistral: false, azure: false })
/** The model chosen from a provider's own list (OpenAI, xAI, Mistral), and the lists as last fetched. */
const listedModel = reactive<Partial<Record<ProviderId, string>>>({})
const listedModels = reactive<Partial<Record<ProviderId, ModelChoice[]>>>({})
const ollamaModel = ref<string>()
/** Azure OpenAI: the person's resource, the deployment to call, and the model it runs (for the label and the cost). */
const azure = reactive({ resource: '', deployment: '', model: '' })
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
    try {
      const storedAzure = read(AZURE_STORAGE)
      if (storedAzure) Object.assign(azure, JSON.parse(storedAzure) as Partial<typeof azure>)
    }
    catch {
      // An unreadable value is ignored.
    }
    // Detached, so it keeps working after the page that first asked is gone.
    effectScope(true).run(() => {
      for (const id of KEY_PROVIDERS) watch([() => keys[id], () => remember[id]], ([current, keep]) => write(storageKey(id), keep ? current.trim() : undefined))
      watch([() => remember.azure, () => azure.resource, () => azure.deployment, () => azure.model], ([keep]) => write(AZURE_STORAGE, keep ? JSON.stringify({ resource: azure.resource.trim(), deployment: azure.deployment.trim(), model: azure.model.trim() }) : undefined))
    })
  }

  /** The chosen provider, with Azure's endpoint from the person's resource; nothing while Azure has no valid resource name yet. */
  const activeProvider = computed<Provider | undefined>(() => (provider.value === 'azure' ? azureProvider(azure.resource) : providerOf(provider.value)))
  /** The chosen model's id: a fixed one, a listed one, Ollama's, or Azure's deployment name. */
  const activeModel = computed<string>(() => {
    switch (provider.value) {
      case 'anthropic': return model.value
      case 'ollama': return ollamaModel.value ?? ''
      case 'azure': return azure.deployment.trim()
      default: return listedModel[provider.value] ?? ''
    }
  })
  /** The chosen model's name for people: Anthropic's names, Azure's deployment with the model it runs, else the id. */
  const activeModelName = computed<string>(() => {
    if (provider.value === 'anthropic') return ANTHROPIC_MODELS.find(choice => choice.id === model.value)?.name ?? model.value
    if (provider.value === 'azure') return azure.model.trim() ? `${azure.deployment.trim()} (${azure.model.trim()})` : azure.deployment.trim()
    return activeModel.value
  })
  /** The key of the chosen provider. */
  const key = computed({ get: () => keys[provider.value], set: (value: string) => (keys[provider.value] = value) })
  const rememberKey = computed({ get: () => remember[provider.value], set: (value: boolean) => (remember[provider.value] = value) })

  /** Forgets the keys from memory; a key the person chose to remember stays stored. */
  function forgetKey() {
    for (const id of KEY_PROVIDERS) if (!remember[id]) keys[id] = ''
  }

  return { provider, model, keys, remember, key, rememberKey, listedModel, listedModels, ollamaModel, azure, tested, activeProvider, activeModel, activeModelName, forgetKey }
}
