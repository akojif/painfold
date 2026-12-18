import { deflateRawSync } from 'node:zlib'

// A ZIP writer for tests only: stored or deflated entries with a CRC, the central directory and the end record.
function crc32(data: Uint8Array): number {
  let crc = 0xFFFFFFFF
  for (const byte of data) {
    crc ^= byte
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1))
  }
  return (crc ^ 0xFFFFFFFF) >>> 0
}

export function zip(files: Record<string, string | Uint8Array>, options: { deflate?: boolean } = {}): Uint8Array {
  const encoder = new TextEncoder()
  const locals: Uint8Array[] = []
  const centrals: Uint8Array[] = []
  let offset = 0
  for (const [name, content] of Object.entries(files)) {
    const data = typeof content === 'string' ? encoder.encode(content) : content
    const stored = options.deflate ? new Uint8Array(deflateRawSync(data)) : data
    const nameBytes = encoder.encode(name)
    const method = options.deflate ? 8 : 0
    const local = new Uint8Array(30 + nameBytes.length + stored.length)
    const lv = new DataView(local.buffer)
    lv.setUint32(0, 0x04034B50, true)
    lv.setUint16(8, method, true)
    lv.setUint32(14, crc32(data), true)
    lv.setUint32(18, stored.length, true)
    lv.setUint32(22, data.length, true)
    lv.setUint16(26, nameBytes.length, true)
    local.set(nameBytes, 30)
    local.set(stored, 30 + nameBytes.length)
    const central = new Uint8Array(46 + nameBytes.length)
    const cv = new DataView(central.buffer)
    cv.setUint32(0, 0x02014B50, true)
    cv.setUint16(10, method, true)
    cv.setUint32(16, crc32(data), true)
    cv.setUint32(20, stored.length, true)
    cv.setUint32(24, data.length, true)
    cv.setUint16(28, nameBytes.length, true)
    cv.setUint32(42, offset, true)
    central.set(nameBytes, 46)
    locals.push(local)
    centrals.push(central)
    offset += local.length
  }
  const directoryOffset = offset
  const directorySize = centrals.reduce((sum, part) => sum + part.length, 0)
  const end = new Uint8Array(22)
  const ev = new DataView(end.buffer)
  ev.setUint32(0, 0x06054B50, true)
  ev.setUint16(8, locals.length, true)
  ev.setUint16(10, locals.length, true)
  ev.setUint32(12, directorySize, true)
  ev.setUint32(16, directoryOffset, true)
  const out = new Uint8Array(offset + directorySize + 22)
  let at = 0
  for (const part of [...locals, ...centrals, end]) {
    out.set(part, at)
    at += part.length
  }
  return out
}

/** A minimal .docx: the document body, and optionally properties, comments, a header and an image. */
export function docx(bodyXml: string, extras: Record<string, string | Uint8Array> = {}, options: { deflate?: boolean } = {}): Uint8Array {
  return zip({
    '[Content_Types].xml': '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
    'word/document.xml': `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${bodyXml}</w:body></w:document>`,
    ...extras,
  }, options)
}
export const p = (text: string, style?: string) => `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}<w:r><w:t>${text}</w:t></w:r></w:p>`
export { docxFile, zipStored } from '../../scripts/zip-write'
