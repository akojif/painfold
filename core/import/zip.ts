// A small ZIP reader for Office files (#88): the central directory at the end
// names every entry and where its data starts; stored entries are copied,
// deflated ones go through the browser's own DecompressionStream, so no
// library is needed. Everything stays in memory; nothing is written anywhere.
import { ImportError } from './types.ts'

export type ZipEntry = { name: string, method: number, compressedSize: number, size: number, offset: number }

const EOCD = 0x06054B50
const CENTRAL = 0x02014B50
const LOCAL = 0x04034B50

/** The entries listed in the central directory, by name. */
export function zipEntries(bytes: Uint8Array): ZipEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let at = bytes.length - 22
  const floor = Math.max(0, bytes.length - 22 - 65_535)
  while (at >= floor && view.getUint32(at, true) !== EOCD) at--
  if (at < floor) throw new ImportError('unreadable')
  const count = view.getUint16(at + 10, true)
  let position = view.getUint32(at + 16, true)
  const entries: ZipEntry[] = []
  const decoder = new TextDecoder()
  for (let i = 0; i < count; i++) {
    if (position + 46 > bytes.length || view.getUint32(position, true) !== CENTRAL) throw new ImportError('unreadable')
    const method = view.getUint16(position + 10, true)
    const compressedSize = view.getUint32(position + 20, true)
    const size = view.getUint32(position + 24, true)
    const nameLength = view.getUint16(position + 28, true)
    const extraLength = view.getUint16(position + 30, true)
    const commentLength = view.getUint16(position + 32, true)
    const offset = view.getUint32(position + 42, true)
    const name = decoder.decode(bytes.subarray(position + 46, position + 46 + nameLength))
    entries.push({ name, method, compressedSize, size, offset })
    position += 46 + nameLength + extraLength + commentLength
  }
  return entries
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** One entry's bytes, from its local header. */
export async function zipEntry(bytes: Uint8Array, entry: ZipEntry): Promise<Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (entry.offset + 30 > bytes.length || view.getUint32(entry.offset, true) !== LOCAL) throw new ImportError('unreadable')
  const nameLength = view.getUint16(entry.offset + 26, true)
  const extraLength = view.getUint16(entry.offset + 28, true)
  const start = entry.offset + 30 + nameLength + extraLength
  const data = bytes.subarray(start, start + entry.compressedSize)
  if (entry.method === 0) return data
  if (entry.method === 8) return inflate(data)
  throw new ImportError('unreadable')
}

/** The whole archive as text entries, for the small XML parts of an Office file; binary parts are read on request. */
export async function zipText(bytes: Uint8Array, entries: readonly ZipEntry[], name: string): Promise<string | undefined> {
  const entry = entries.find(candidate => candidate.name === name)
  return entry ? new TextDecoder().decode(await zipEntry(bytes, entry)) : undefined
}
