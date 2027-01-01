// The name model inside the names worker. transformers.js is imported only
// when the model is first loaded, so nothing is downloaded before the user
// agrees. Everything is loaded from this site: the model from /models/
// (deploy/model.ts) and the ONNX Runtime WebAssembly files from ortPath;
// remote models are off.
//
// Everything downloaded is kept in one Cache Storage cache (MODEL_CACHE): the
// large model files, stored here; the small ones, stored by transformers.js; and the
// runtime's WebAssembly file, stored here and handed to ONNX Runtime as bytes,
// so each is downloaded once and works offline. A later visit opens both without downloading, and
// removing the model deletes exactly that cache. Only the runtime's 24 kB
// loader script is imported by its address and kept in the HTTP cache.
import { removeOldRuntimes } from '../../core/detect/model-storage'
import type { ModelToken } from '../../core/detect/names'
import type { NameModel } from '../../core/detect/worker-protocol'
import { MODEL_CACHE, MODEL_PATH, NAME_MODEL, ORT_WASM } from '../../deploy/model'

type TokenClassifier = ((text: string, options: { ignore_labels: string[] }) => Promise<unknown>) & { tokenizer: { encode: (text: string) => number[], model_max_length: number } }
type ProgressInfo = { status: string, file?: string, loaded?: number }

// Characters below which a text always fits the model's 512 tokens, without counting.
const SURE_TO_FIT = 250

// Threads need cross-origin isolation (deploy/headers.ts); without it, one thread.
const THREADS = 4

// The model and its vocabulary; the other files are under a kilobyte.
const LARGE_FILES = Object.entries(NAME_MODEL.files).filter(([, { bytes }]) => bytes > 1_000_000).map(([file]) => file)

let classifier: Promise<TokenClassifier> | undefined
// The loaded classifier, for the synchronous length check.
let ready: TokenClassifier | undefined

/** Reads a response to the end, reporting the bytes read so far. */
async function readAll(response: Response, onProgress: (loaded: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  const chunks: Uint8Array[] = []
  let loaded = 0
  const reader = response.body!.getReader()
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    chunks.push(chunk.value)
    loaded += chunk.value.byteLength
    onProgress(loaded)
  }
  const bytes = new Uint8Array(loaded)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

/** The runtime's WebAssembly file, from the model's cache or downloaded and stored there. */
async function runtimeBinary(url: string, onProgress: (loaded: number) => void): Promise<ArrayBuffer> {
  const cache = await caches.open(MODEL_CACHE).catch(() => undefined)
  const cached = await cache?.match(url)
  if (cached) return await cached.arrayBuffer()
  const response = await fetch(url)
  if (!response.ok || !response.body) throw new Error(`Loading ${url} failed: ${response.status}`)
  const bytes = await readAll(response, onProgress)
  // A full cache is not an error: the runtime still works for this visit.
  await cache?.put(url, new Response(bytes, { headers: { 'Content-Type': 'application/wasm' } }))
    .then(() => removeOldRuntimes(cache, url)).catch(() => undefined)
  return bytes.buffer
}

/**
 * Downloads a large model file into the model's cache, where transformers.js
 * then finds it. Left to the library, it is requested twice: once only to read
 * its size, which for the model costs up to another half of it. Where the cache has no
 * room or cannot be opened, the library downloads the file for this visit.
 */
async function storeModelFile(url: string, onProgress: (loaded: number) => void): Promise<void> {
  const cache = await caches.open(MODEL_CACHE).catch(() => undefined)
  if (!cache || await cache.match(url)) return
  const response = await fetch(url)
  if (!response.ok || !response.body) throw new Error(`Loading ${url} failed: ${response.status}`)
  let loaded = 0
  const counted = response.body.pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
    transform(chunk, controller) {
      loaded += chunk.byteLength
      onProgress(loaded)
      controller.enqueue(chunk)
    },
  }))
  try {
    await cache.put(url, new Response(counted, { headers: response.headers }))
  }
  catch (error) {
    if ((error as Error).name !== 'QuotaExceededError') throw error
  }
}

export function nameModel(ortPath: string): NameModel {
  return {
    async load(onProgress) {
      classifier ??= (async () => {
        // One count for everything downloaded: the runtime first, then the model files.
        const loaded = new Map<string, number>()
        const update = (file: string, bytes: number) => {
          // The library reports a stored file again while it reads it; the count never goes back.
          loaded.set(file, Math.max(bytes, loaded.get(file) ?? 0))
          onProgress([...loaded.values()].reduce((sum, value) => sum + value, 0))
        }

        const wasmBinary = await runtimeBinary(new URL(`${ortPath}${ORT_WASM}`, location.href).href, bytes => update(ORT_WASM, bytes))

        for (const file of LARGE_FILES) await storeModelFile(new URL(`${MODEL_PATH}${file}`, location.href).href, bytes => update(file, bytes))

        const { env, pipeline } = await import('@huggingface/transformers')
        env.allowRemoteModels = false
        env.allowLocalModels = true
        env.localModelPath = '/models/'
        env.cacheKey = MODEL_CACHE
        env.backends.onnx.wasm!.wasmPaths = ortPath
        env.backends.onnx.wasm!.wasmBinary = wasmBinary
        env.backends.onnx.wasm!.numThreads = self.crossOriginIsolated ? Math.min(THREADS, navigator.hardwareConcurrency || 1) : 1

        const progress = (info: ProgressInfo) => {
          if (info.status === 'progress' && info.file) update(info.file, info.loaded ?? 0)
        }
        return await pipeline('token-classification', `${NAME_MODEL.id}/${NAME_MODEL.revision}`, {
          dtype: NAME_MODEL.dtype,
          device: 'wasm',
          progress_callback: progress as never,
        }) as unknown as TokenClassifier
      })()
      try {
        ready = await classifier
      }
      catch (error) {
        classifier = undefined
        throw error
      }
    },
    // Counted with the model's own tokenizer, special tokens included, so the limit is exact for every script.
    // Short texts are not counted: the tokenizer makes at most about one token per
    // character, so SURE_TO_FIT characters (twice over, plus the special tokens) always fit.
    fits(text) {
      if (text.length <= SURE_TO_FIT) return true
      return ready!.tokenizer.encode(text).length <= ready!.tokenizer.model_max_length
    },
    async label(text) {
      const classify = await classifier!
      return await classify(text, { ignore_labels: ['O'] }) as ModelToken[]
    },
  }
}
