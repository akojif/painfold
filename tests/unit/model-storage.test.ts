import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { isCostlyConnection, isModelStored, removeModel, removeOldRuntimes, storedUrls } from '../../core/detect/model-storage'
import { MODEL_BYTES, MODEL_CACHE } from '../../deploy/model'
import { ortBytes } from '../../deploy/ort-version'

const BASE = 'https://painfold.example/'
const ORT = '/ort/1.0.0/'

/** A Cache Storage with one cache, holding responses for the given addresses. */
function fakeCaches(urls: string[], name = MODEL_CACHE) {
  const stored = new Map([[name, new Set(urls)]])
  return {
    stored,
    has: async (cache: string) => stored.has(cache),
    open: async (cache: string) => ({ match: async (url: string, options?: CacheQueryOptions) => ([...stored.get(cache) ?? []].some(key => (options?.ignoreSearch ? key.split('?')[0] : key) === url) ? new Response('') : undefined) }) as unknown as Cache,
    delete: async (cache: string) => stored.delete(cache),
  }
}
const modelUrls = storedUrls(BASE, ORT)

describe('the name model in this browser', () => {
  it('counts as stored only when every model file and the runtime are in its cache', async () => {
    expect(modelUrls).toContain('https://painfold.example/ort/1.0.0/ort-wasm-simd-threaded.wasm')
    expect(await isModelStored(fakeCaches(modelUrls), BASE, ORT)).toBe(true)
    expect(await isModelStored(fakeCaches(modelUrls.slice(0, -1)), BASE, ORT)).toBe(false)
    expect(await isModelStored(fakeCaches(modelUrls.slice(1)), BASE, ORT)).toBe(false)
    expect(await isModelStored(fakeCaches(modelUrls, 'another-cache'), BASE, ORT)).toBe(false)
  })

  it('counts as stored when transformers.js adds its own version to a file name in the cache', async () => {
    const versioned = modelUrls.map(url => (url.endsWith('/tokenizer_config.json') ? `${url}?__transformersjs_cache_version=1` : url))
    expect(versioned).not.toEqual(modelUrls)
    expect(await isModelStored(fakeCaches(versioned), BASE, ORT)).toBe(true)
  })

  it('needs the runtime of this version, and deletes only the runtimes of earlier ones', async () => {
    expect(await isModelStored(fakeCaches(storedUrls(BASE, '/ort/0.9.0/')), BASE, ORT)).toBe(false)
    const current = modelUrls.at(-1)!
    const urls = new Set([...modelUrls, 'https://painfold.example/ort/0.9.0/ort-wasm-simd-threaded.wasm'])
    await removeOldRuntimes({
      keys: async () => [...urls].map(url => new Request(url)),
      delete: async request => urls.delete((request as Request).url),
    }, current)
    expect([...urls]).toEqual(modelUrls)
  })

  it('counts as not stored where Cache Storage is missing or refuses to open', async () => {
    expect(await isModelStored(undefined, BASE, ORT)).toBe(false)
    const refusing = { ...fakeCaches(modelUrls), open: async () => Promise.reject(new DOMException('Blocked', 'SecurityError')) }
    expect(await isModelStored(refusing, BASE, ORT)).toBe(false)
  })

  it('removes its cache, and only its cache', async () => {
    const caches = fakeCaches(modelUrls)
    caches.stored.set('something-else', new Set())
    await removeModel(caches)
    expect([...caches.stored.keys()]).toEqual(['something-else'])
    await expect(removeModel(undefined)).resolves.toBeUndefined()
  })

  it('knows the size of its files', () => {
    expect(MODEL_BYTES).toBe(138_036_382)
  })

  it.each(['docs/how-it-works.md', 'docs/privacy.md', 'docs/development.md'])('%s states the size of the download', (file) => {
    expect(readFileSync(file, 'utf8')).toContain(`${Math.round((MODEL_BYTES + ortBytes()) / 1_000_000)} MB`)
  })
})

describe('isCostlyConnection', () => {
  it('is true for Save-Data or a cellular connection, and false when the browser reports nothing', () => {
    expect(isCostlyConnection({ saveData: true })).toBe(true)
    expect(isCostlyConnection({ type: 'cellular' })).toBe(true)
    expect(isCostlyConnection({ saveData: false, type: 'wifi' })).toBe(false)
    expect(isCostlyConnection({})).toBe(false)
    expect(isCostlyConnection(undefined)).toBe(false)
  })
})
