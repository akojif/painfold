import { compilePattern, type CustomPattern, type PatternProblem } from '~~/core/detect/custom'

// The patterns the user wrote for identifiers only their company knows
// (#287, core/detect/custom.ts). Held in memory for this visit. They are only
// stored when the person asks for it ("Remember on this device"), in this
// browser's storage under painfold.patterns, and removed again when they untick it.
const STORAGE = 'painfold.patterns'

const patterns = ref<CustomPattern[]>([])
const remember = ref(false)
let loaded = false

function isPattern(value: unknown): value is CustomPattern {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  return typeof candidate.id === 'string' && typeof candidate.name === 'string' && typeof candidate.source === 'string'
    && (candidate.kind === 'simple' || candidate.kind === 'regex')
}

function readStored(): CustomPattern[] | undefined {
  try {
    const raw = localStorage.getItem(STORAGE)
    if (!raw) return undefined
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) && parsed.every(isPattern) ? parsed : undefined
  }
  catch {
    return undefined
  }
}

function write(value: string | undefined) {
  try {
    if (value) localStorage.setItem(STORAGE, value)
    else localStorage.removeItem(STORAGE)
  }
  catch {
    // Storage blocked: the patterns stay in memory for this visit only.
  }
}

const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`)

export function usePatterns() {
  if (import.meta.client && !loaded) {
    loaded = true
    const stored = readStored()
    if (stored && stored.length > 0) {
      patterns.value = stored
      remember.value = true
    }
    // Detached, so it keeps working after the page that first asked is gone.
    effectScope(true).run(() => {
      watch([patterns, remember], ([list, keep]) => write(keep && list.length > 0 ? JSON.stringify(list) : undefined), { deep: true })
    })
  }

  /** What keeps each pattern from running, by position; undefined where it runs. */
  const problems = computed<Array<PatternProblem | undefined>>(() => patterns.value.map((pattern) => {
    const compiled = compilePattern(pattern)
    return compiled.ok ? undefined : compiled.problem
  }))

  /** The patterns that run: the ones without a problem. */
  const valid = computed(() => patterns.value.filter((_, index) => problems.value[index] === undefined))

  function add(): CustomPattern {
    const pattern: CustomPattern = { id: newId(), name: '', source: '', kind: 'simple' }
    patterns.value.push(pattern)
    return pattern
  }

  function remove(id: string) {
    patterns.value = patterns.value.filter(pattern => pattern.id !== id)
  }

  return { patterns, remember, problems, valid, add, remove }
}
