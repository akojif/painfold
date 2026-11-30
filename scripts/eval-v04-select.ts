// Selects the English v0.4 test texts from the CFPB complaint narratives, by
// the rules pre-registered in data/eval/analysis/runs-log.md, and writes them
// only into the git-ignored PRIVATE_DIR, then the English labelling sheet
// there. It prints counts, never a text.
//
//   node scripts/eval-v04-select.ts
//
// The CFPB stopped publishing narratives in September 2026; the ones it had
// published are in its FOIA reading room (public domain for FOIA purposes),
// as export files, so this reads the six 2025 files (about 414 MB, cached in
// PRIVATE_DIR/archive) instead of the API. The selection rules are the
// pre-registered ones: 120 days of 2025 drawn with the seed, up to 100
// narratives per day, then length, duplicates, companies and products.
// No key is needed. Run once, after the plan is committed and pushed.
import { createWriteStream, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { execFileSync, spawn } from 'node:child_process'
import Papa from 'papaparse'
import { detect } from '../core/detect/index.ts'
import { ARCHIVE_FILES, archiveRecord, cfpbDays, cfpbMasked, itemLine, perDay, PRIVATE_DIR, selectCfpb, type CfpbRecord } from './eval-v04.ts'

const ARCHIVE_DIR = `${PRIVATE_DIR}/archive`
mkdirSync(ARCHIVE_DIR, { recursive: true })

/** Downloads one export file unless it is already there. */
async function fetchArchive(file: typeof ARCHIVE_FILES[number]): Promise<string> {
  const path = `${ARCHIVE_DIR}/${file.name}.zip`
  if (existsSync(path) && statSync(path).size > 0) return path
  const response = await fetch(file.url)
  if (!response.ok || !response.body) throw new Error(`The archive answered ${response.status} for ${file.name}`)
  await pipeline(Readable.fromWeb(response.body as import('node:stream/web').ReadableStream), createWriteStream(path))
  return path
}

/** Streams the CSV inside a zip (unzip -p) through papaparse, keeping only rows with a narrative on a sampled day. */
function readArchive(path: string, days: ReadonlySet<string>): Promise<{ kept: CfpbRecord[], rows: number, withNarrative: number }> {
  return new Promise((resolve, reject) => {
    const unzip = spawn('unzip', ['-p', path])
    const kept: CfpbRecord[] = []
    let rows = 0
    let withNarrative = 0
    Papa.parse<Record<string, string>>(unzip.stdout, {
      header: true,
      skipEmptyLines: true,
      step: ({ data }) => {
        rows++
        const record = archiveRecord(data)
        if (!record) return
        withNarrative++
        if (days.has(record.date)) kept.push(record)
      },
      complete: () => resolve({ kept, rows, withNarrative }),
      error: reject,
    })
    unzip.on('error', reject)
  })
}

const days = cfpbDays()
const wanted = new Set(days)
let candidates: CfpbRecord[] = []
let rows = 0
let withNarrative = 0
for (const file of ARCHIVE_FILES) {
  const path = await fetchArchive(file)
  const result = await readArchive(path, wanted)
  rows += result.rows
  withNarrative += result.withNarrative
  candidates.push(...perDay(result.kept, days))
  console.log(`${file.name}: ${result.rows} rows, ${result.withNarrative} with a narrative, ${result.kept.length} on sampled days`)
}
candidates = perDay(candidates, days)

const { test, reserve } = selectCfpb(candidates)
const id = (index: number) => `en-cfpb-${String(index + 1).padStart(3, '0')}`
const reserveId = (index: number) => `en-cfpb-r${String(index + 1).padStart(2, '0')}`
writeFileSync(`${PRIVATE_DIR}/items-en.jsonl`, `${test.map((record, index) => itemLine(id(index), 'en', record.text)).join('\n')}\n`)
writeFileSync(`${PRIVATE_DIR}/reserve-en.jsonl`, `${reserve.map((record, index) => itemLine(reserveId(index), 'en', record.text)).join('\n')}\n`)
// The way back to the CFPB, kept private until the texts are committed.
writeFileSync(`${PRIVATE_DIR}/source-en.json`, `${JSON.stringify({
  source: 'CFPB Consumer Complaint Database Narratives Archive (FOIA reading room), 2025 export files 9 to 14',
  terms: 'Previously published narratives, declared public domain for FOIA purposes by the CFPB (announcement of 2026-08-14)',
  downloaded: new Date().toISOString(),
  days,
  items: [...test.map((record, index) => ({ id: id(index), complaint: record.id, product: record.product, date: record.date })), ...reserve.map((record, index) => ({ id: reserveId(index), complaint: record.id, product: record.product, date: record.date }))],
}, null, 2)}\n`)

// Personal data Painfold's rules still find, outside the CFPB's own masks: counts by type only.
const byType = new Map<string, number>()
let textsWithFindings = 0
for (const record of test) {
  const findings = detect(record.text).filter(finding => !cfpbMasked(record.text, finding.start, finding.end))
  if (findings.length > 0) textsWithFindings++
  for (const finding of findings) byType.set(finding.type, (byType.get(finding.type) ?? 0) + 1)
}

execFileSync('python3', ['scripts/labelling/make_sheets.py', `${PRIVATE_DIR}/items-en.jsonl`, PRIVATE_DIR, 'labelling-v04'], { stdio: 'inherit' })

const products = new Map<string, number>()
for (const record of test) products.set(record.product, (products.get(record.product) ?? 0) + 1)
const lengths = test.map(record => record.text.length).sort((a, b) => a - b)
console.log(`\nArchive rows: ${rows}; with a narrative: ${withNarrative}; on the ${days.length} sampled days after the per-day cap: ${candidates.length}`)
console.log(`Selected: ${test.length} test, ${reserve.length} reserve; companies in the test set: ${new Set(test.map(record => record.company)).size}`)
console.log(`Lengths (characters): min ${lengths[0]}, median ${lengths[Math.floor(lengths.length / 2)]}, max ${lengths[lengths.length - 1]}`)
console.log(`Products: ${[...products].map(([product, count]) => `${product} ${count}`).join('; ')}`)
console.log(`Texts with personal data found by the rules: ${textsWithFindings}; by type: ${[...byType].map(([type, count]) => `${type} ${count}`).join(', ') || 'none'}`)
console.log('Names are checked by the labeller in the sheet. Nothing else is printed.')
