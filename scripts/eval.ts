// Measures how well Painfold finds the personal data labelled in data/eval/,
// per data type and language, for each evaluation set separately. Every text
// is checked by the rules (here) and the name model (measured in the browser
// and stored, see scripts/name-detections.ts), as in the app.
//
//   node scripts/eval.ts            print the tables as Markdown
//   node scripts/eval.ts --write    also update the numbers in docs/accuracy.md
//   node scripts/eval.ts --misses   list every missed value and wrong detection
//
// Rules:
// - A labelled value is found when detections of the same type cover all of
//   it: a value that is only partly removed still leaks.
// - A detection is correct when it overlaps a labelled value of its type.
// - "Removed by any type" counts a labelled value as removed when detections
//   of any type cover it, which is what matters for the cleaned file.
import { readFileSync, writeFileSync } from 'node:fs'
import { evaluateIndirect, indirectTable, readIndirect } from './eval-indirect.ts'
import { isFirstName } from '../core/detect/first-names.ts'
import { detect } from '../core/detect/index.ts'
import { combined } from '../core/detect/merge.ts'
import type { Detection } from '../core/detect/types.ts'
import { PII_TYPES, type PiiType } from '../core/pii-types.ts'
import { asDetections, readStoredDetections, STORED_SETS, type StoredDetections, type StoredSet } from './name-detections.ts'
import { NAME_MODEL } from '../deploy/model.ts'
import { readMessages, type Messages } from '../i18n/messages.ts'
import { composeTranscripts, evaluateTranscripts, transcriptLines, type TranscriptScores } from './eval-transcripts.ts'
import { composeDocuments, documentLines, evaluateDocuments, readAsPdfs, type DocumentScores } from './eval-documents.ts'
import type { IndirectReason } from '../core/detect/indirect/index.ts'

export type Lang = 'de' | 'en'
// group and split exist only in the name set (see scripts/fake-data/names.ts).
export type EvalItem = { id: string, lang: Lang, group?: string, split?: 'dev' | 'test', text: string, spans: Array<{ start: number, end: number, type: PiiType, text: string }> }
export type Score = { labelled: number, found: number, detected: number, correct: number }
export type SetScores = { byType: Map<PiiType, Record<Lang, Score>>, anyType: Record<Lang, Score> }
export type Mistake = { id: string, kind: 'missed' | 'wrong', type: PiiType, text: string }

// The published sets and where their name detections are stored. The name
// set's dev split may be used to tune the detectors; only its test split is reported.
export const SETS: ReadonlyArray<{ name: string, stored: StoredSet }> = [
  { name: 'Generated', stored: 'generated' },
  { name: 'Hard cases', stored: 'hard-cases' },
  { name: 'Long texts', stored: 'long-texts' },
  { name: 'Names (test split)', stored: 'names-test' },
]
export const NAMES_PATH = 'data/eval/names.jsonl'

// Labels for the name-origin groups in the published table, in the order of scripts/fake-data/names.ts.
export const GROUP_NAMES: Record<string, string> = {
  'german-speaking': 'German-speaking',
  'english': 'English',
  'bosnian-serbian-croatian': 'Bosnian, Serbian, Croatian',
  'turkish': 'Turkish',
  'romanian': 'Romanian',
  'hungarian': 'Hungarian',
  'polish': 'Polish',
  'ukrainian': 'Ukrainian',
  'arabic': 'Arabic',
  'afghan': 'Afghan',
  'african': 'African',
  'south-asian': 'South Asian',
  'east-asian': 'East Asian',
}
export const LANGS: readonly Lang[] = ['de', 'en']
// The Stage 2 target, for removal recall of names in every name-origin group.
export const NAME_RECALL_TARGET = 0.9

const emptyScore = (): Score => ({ labelled: 0, found: 0, detected: 0, correct: 0 })
const perLang = (): Record<Lang, Score> => ({ de: emptyScore(), en: emptyScore() })

/** Whether the ranges together cover start to end without a gap. */
export function covers(ranges: ReadonlyArray<{ start: number, end: number }>, start: number, end: number): boolean {
  let reached = start
  for (const range of [...ranges].sort((a, b) => a.start - b.start)) {
    if (range.start > reached) break
    reached = Math.max(reached, range.end)
    if (reached >= end) return true
  }
  return reached >= end
}

const overlaps = (a: { start: number, end: number }, b: { start: number, end: number }) => a.start < b.end && b.start < a.end

export function evaluate(items: readonly EvalItem[], find: (text: string) => Detection[] = detect, mistakes: Mistake[] = []): SetScores {
  // Keyed by every type a detector can return; a custom pattern's type never appears in an evaluation (the user writes those).
  const byType = new Map<PiiType, ReturnType<typeof perLang>>(PII_TYPES.map(type => [type, perLang()]))
  const anyType = perLang()
  for (const item of items) {
    const detections = find(item.text)
    for (const span of item.spans) {
      const score = byType.get(span.type)![item.lang]
      score.labelled++
      if (covers(detections.filter(found => found.type === span.type), span.start, span.end)) score.found++
      else mistakes.push({ id: item.id, kind: 'missed', type: span.type, text: span.text })
      anyType[item.lang].labelled++
      if (covers(detections, span.start, span.end)) anyType[item.lang].found++
    }
    for (const found of detections) {
      const score = byType.get(found.type)![item.lang]
      score.detected++
      if (item.spans.some(span => span.type === found.type && overlaps(span, found))) score.correct++
      else mistakes.push({ id: item.id, kind: 'wrong', type: found.type, text: found.value })
      anyType[item.lang].detected++
      if (item.spans.some(span => overlaps(span, found))) anyType[item.lang].correct++
    }
  }
  return { byType, anyType }
}

const ratio = (part: number, whole: number) => (whole === 0 ? '–' : (part / whole).toFixed(2))

function row(label: string, scores: Record<Lang, Score>): string {
  const cells = LANGS.flatMap(lang => [ratio(scores[lang].found, scores[lang].labelled), ratio(scores[lang].correct, scores[lang].detected), String(scores[lang].labelled)])
  return `| ${label} | ${cells.join(' | ')} |`
}

/** One Markdown table per set: recall, precision and the number of labelled values, per language. */
export function toMarkdown(results: ReadonlyArray<{ name: string, scores: SetScores }>, typeNames: Record<PiiType, string>): string {
  return results.map(({ name, scores }) => [
    `**${name}**`,
    '',
    '| Data type | DE recall | DE precision | DE values | EN recall | EN precision | EN values |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...PII_TYPES
      .filter(type => LANGS.some(lang => scores.byType.get(type)![lang].labelled + scores.byType.get(type)![lang].detected > 0))
      .map(type => row(typeNames[type], scores.byType.get(type)!)),
    row('**Removed by any type**', scores.anyType),
  ].join('\n')).join('\n\n')
}

export function readItems(path: string, split?: 'dev' | 'test'): EvalItem[] {
  const items = readFileSync(path, 'utf8').trim().split('\n').map(line => JSON.parse(line) as EvalItem)
  return split ? items.filter(item => item.split === split) : items
}

export type GroupRecall = { group: string, scores: Record<Lang, Pick<Score, 'labelled' | 'found'>> }

/**
 * Name recall per name-origin group and language: the share of labelled names
 * that NAME detections cover completely (type-correct), or, with anyType, that
 * detections of any type cover (removal recall: the name is removed even if it
 * was labelled a place).
 */
export function nameRecallByGroup(items: readonly EvalItem[], find: (text: string) => Detection[] = detect, { anyType = false }: { anyType?: boolean } = {}): GroupRecall[] {
  const groups = new Map<string, Record<Lang, Pick<Score, 'labelled' | 'found'>>>()
  for (const item of items) {
    if (!item.group) continue
    const scores = groups.get(item.group) ?? { de: { labelled: 0, found: 0 }, en: { labelled: 0, found: 0 } }
    const names = find(item.text).filter(found => anyType || found.type === 'NAME')
    for (const span of item.spans.filter(span => span.type === 'NAME')) {
      scores[item.lang].labelled++
      if (covers(names, span.start, span.end)) scores[item.lang].found++
    }
    groups.set(item.group, scores)
  }
  return [...groups].map(([group, scores]) => ({ group, scores }))
}

type Counts = Pick<Score, 'labelled' | 'found'>
const sum = (...counts: Counts[]): Counts => ({ labelled: counts.reduce((total, c) => total + c.labelled, 0), found: counts.reduce((total, c) => total + c.found, 0) })
const both = (scores: Record<Lang, Counts>) => sum(scores.de, scores.en)
const belowTarget = (counts: Counts) => (counts.labelled > 0 && counts.found / counts.labelled < NAME_RECALL_TARGET ? ' (below target)' : '')

/**
 * Name recall three ways, per language and per name-origin group: removal
 * recall (the name was removed, whatever type it got; the target applies to
 * this one), type-correct recall (removed and labelled a name), and removal
 * recall without the first-name list. Then how many names contain a first
 * name from the list.
 */
export function nameTables(items: readonly EvalItem[], find: (text: string) => Detection[], findWithoutList: (text: string) => Detection[]): string {
  const byGroup = (results: GroupRecall[]) => new Map(results.map(result => [result.group, result.scores]))
  const removal = byGroup(nameRecallByGroup(items, find, { anyType: true }))
  const typed = byGroup(nameRecallByGroup(items, find))
  const withoutList = byGroup(nameRecallByGroup(items, findWithoutList, { anyType: true }))
  const groups = [...removal.keys()]
  const total = (scores: Map<string, Record<Lang, Counts>>, lang?: Lang) => sum(...groups.map(group => (lang ? scores.get(group)![lang] : both(scores.get(group)!))))
  const cell = (counts: Counts) => ratio(counts.found, counts.labelled)

  const names = items.flatMap(item => item.spans.filter(span => span.type === 'NAME'))
  const onList = names.filter(span => span.text.split(/[\s-]+/).some(word => isFirstName(word)))
  return [
    `**Name recall (test split).** Removal: the name was removed, whatever type it got. Type-correct: removed and labelled a name. Without the list: removal recall without the first-name list. Target: ${NAME_RECALL_TARGET.toFixed(2)} removal recall.`,
    '',
    '| Language | Removal | Type-correct | Without the list | Names |',
    '| --- | ---: | ---: | ---: | ---: |',
    ...[...LANGS, undefined].map((lang) => {
      const counts = total(removal, lang)
      return `| ${lang ? lang.toUpperCase() : '**Both**'} | ${cell(counts)}${belowTarget(counts)} | ${cell(total(typed, lang))} | ${cell(total(withoutList, lang))} | ${counts.labelled} |`
    }),
    '',
    '**Name recall by name-origin group (test split).** The group exists only in the evaluation data; Painfold never infers anyone\'s origin.',
    '',
    '| Name-origin group | DE removal | DE type-correct | DE without the list | EN removal | EN type-correct | EN without the list | Removal | Type-correct | Without the list | Names |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...groups.map((group) => {
      const [r, t, w] = [removal.get(group)!, typed.get(group)!, withoutList.get(group)!]
      return `| ${GROUP_NAMES[group] ?? group} | ${cell(r.de)} | ${cell(t.de)} | ${cell(w.de)} | ${cell(r.en)} | ${cell(t.en)} | ${cell(w.en)} | ${cell(both(r))}${belowTarget(both(r))} | ${cell(both(t))} | ${cell(both(w))} | ${both(r).labelled} |`
    }),
    '',
    `**The first-name list (test split).** ${onList.length} of ${names.length} test names contain a first name from the list. It is used only right after a greeting, title, thank-you, sign-off or introduction.`,
  ].join('\n')
}

/**
 * Name recall in long texts by where the name is: in the first, middle or last
 * third of the text. The model reads about 512 tokens at a time, so names
 * further in are found only because long texts are checked in chunks.
 */
export function positionTable(items: readonly EvalItem[], find: (text: string) => Detection[]): string {
  const thirds = ['Start', 'Middle', 'End'] as const
  const counts = positionCounts(items, find)
  return [
    '**Names by where they are in a long text (removal recall).** Each text is far longer than the 512 tokens the name model reads at once.',
    '',
    '| Position | DE removal | DE names | EN removal | EN names |',
    '| --- | ---: | ---: | ---: | ---: |',
    ...thirds.map((third, i) => `| ${third} | ${ratio(counts[i]!.de.found, counts[i]!.de.labelled)} | ${counts[i]!.de.labelled} | ${ratio(counts[i]!.en.found, counts[i]!.en.labelled)} | ${counts[i]!.en.labelled} |`),
  ].join('\n')
}

/** Removed names in long texts, counted per third of the text (start, middle, end) and language. */
export function positionCounts(items: readonly EvalItem[], find: (text: string) => Detection[]): Array<Record<Lang, Counts>> {
  const counts = [0, 1, 2].map(() => ({ de: { labelled: 0, found: 0 }, en: { labelled: 0, found: 0 } }))
  for (const item of items) {
    const found = find(item.text)
    for (const span of item.spans.filter(span => span.type === 'NAME')) {
      const third = counts[Math.min(2, Math.floor((span.start / item.text.length) * 3))]![item.lang]
      third.labelled++
      if (covers(found, span.start, span.end)) third.found++
    }
  }
  return counts
}

/** Finds detections for a set's texts: the rules, plus the name model's stored browser detections outside them, as in the review. */
export function finderFor(set: StoredSet, items: readonly EvalItem[], stored: StoredDetections | undefined = readStoredDetections()): (text: string) => Detection[] {
  const names = stored?.sets[set]
  if (!names) throw new Error(`No stored name detections for ${set}. Run \`npm run eval:names -- --set ${set} --save\`.`)
  const byText = new Map(items.map(item => [item.text, combined(item.text, detect(item.text), asDetections(item.text, names[item.id]))]))
  return text => byText.get(text) ?? []
}

/** The items of a stored set. */
export const itemsOf = (set: StoredSet): EvalItem[] => {
  const { path, ...rest } = STORED_SETS[set]
  return readItems(path, 'split' in rest ? rest.split : undefined)
}

export const ACCURACY_PATH = 'docs/accuracy.md'
const START = '<!-- accuracy:start -->'
const END = '<!-- accuracy:end -->'

/** The accuracy page with the text between its markers replaced. */
export function withAccuracy(readme: string, tables: string): string {
  const start = readme.indexOf(START)
  const end = readme.indexOf(END)
  if (start === -1 || end < start) throw new Error(`${ACCURACY_PATH} needs ${START} and ${END}`)
  return `${readme.slice(0, start + START.length)}\n${tables}\n${readme.slice(end)}`
}

export async function currentTables(stored: StoredDetections | undefined = readStoredDetections()): Promise<string> {
  const typeNames = readMessages('en').typeMany as Record<PiiType, string>
  const sets = toMarkdown(SETS.map((set) => {
    const items = itemsOf(set.stored)
    return { name: set.name, scores: evaluate(items, finderFor(set.stored, items, stored)) }
  }), typeNames)
  const test = itemsOf('names-test')
  const long = itemsOf('long-texts')
  const kindNames = (readMessages('en').warning as Messages).kind as Record<IndirectReason, string>
  const transcripts = transcriptResults(stored)
  const transcriptTable = `${toMarkdown([{ name: 'Transcripts', scores: transcripts.vtt.scores }], typeNames)}\n\n${transcriptLines(transcripts.vtt, transcripts.text, transcripts.count, transcripts.turns)}`
  const documents = await documentResults(stored)
  const documentTable = `${toMarkdown([{ name: 'Word documents', scores: documents.results.scores }], typeNames)}\n\n${documentLines(documents.results, documents.count, documents.paragraphs)}\n\n${toMarkdown([{ name: 'PDF documents', scores: documents.pdf.scores }], typeNames)}\n\n${documentLines(documents.pdf, documents.count, documents.paragraphs, 'pdf')}`
  return `${sets}\n\n${nameTables(test, finderFor('names-test', test, stored), finderFor('names-test-without-list', test, stored))}\n\n${positionTable(long, finderFor('long-texts', long, stored))}\n\n${transcriptTable}\n\n${documentTable}\n\n${indirectTable(evaluateIndirect(readIndirect('test')), kindNames)}`
}

/**
 * The same numbers as the tables, as counts, for the in-app Accuracy page
 * (app/pages/accuracy.vue), written to ACCURACY_DATA_PATH. Counts rather than
 * ratios, so the page can show both languages together and format numbers
 * for its language.
 */
/** Word documents, and the same as PDFs, composed from the hard cases and the names test split (scripts/eval-documents.ts), read through the real reader. */
export async function documentResults(stored: StoredDetections | undefined = readStoredDetections()): Promise<{ results: DocumentScores, pdf: DocumentScores, count: number, paragraphs: number }> {
  const hard = itemsOf('hard-cases')
  const names = itemsOf('names-test')
  const findHard = finderFor('hard-cases', hard, stored)
  const findNames = finderFor('names-test', names, stored)
  const normal = (text: string) => text.replace(/\s+/g, ' ').trim()
  const original = new Map([...hard, ...names].map(item => [normal(item.text), item.text]))
  const find = (text: string) => {
    const source = original.get(normal(text)) ?? text
    const found = findHard(source)
    return found.length > 0 ? found : findNames(source)
  }
  const cases = composeDocuments([...hard, ...names])
  return { results: evaluateDocuments(cases, find), pdf: evaluateDocuments(cases, find, await readAsPdfs(cases)), count: cases.length, paragraphs: cases.reduce((sum, item) => sum + item.paragraphs.length, 0) }
}

/** Interviews composed from the hard cases and the names test split (scripts/eval-transcripts.ts), read as VTT and as plain text. */
export function transcriptResults(stored: StoredDetections | undefined = readStoredDetections()): { vtt: TranscriptScores, text: TranscriptScores, count: number, turns: number } {
  const hard = itemsOf('hard-cases')
  const names = itemsOf('names-test')
  const findHard = finderFor('hard-cases', hard, stored)
  const findNames = finderFor('names-test', names, stored)
  // The stored detections are keyed by the original text; a parser may join lines or collapse spaces, so look the text up by its words.
  const normal = (text: string) => text.replace(/\s+/g, ' ').trim()
  const original = new Map([...hard, ...names].map(item => [normal(item.text), item.text]))
  const find = (text: string) => {
    const source = original.get(normal(text)) ?? text
    const found = findHard(source)
    return found.length > 0 ? found : findNames(source)
  }
  const cases = composeTranscripts([...hard, ...names])
  return { vtt: evaluateTranscripts(cases, find, 'vtt'), text: evaluateTranscripts(cases, find, 'text'), count: cases.length, turns: cases.reduce((sum, item) => sum + item.turns.length, 0) }
}

export type AccuracyData = {
  target: number
  sets: Record<'generated' | 'hard-cases' | 'names-test' | 'long-texts' | 'transcripts' | 'documents' | 'pdfs', { types: Partial<Record<PiiType, Record<Lang, Score>>>, any: Record<Lang, Score> }>
  /** Word documents (#88): paragraphs read intact and metadata values kept out of the export, beside sets.documents. */
  documents: { count: number, paragraphs: number, intact: Record<Lang, Score>, metadataKept: Record<Lang, Score> }
  /** The same documents as PDFs, beside sets.pdfs. */
  pdfs: { count: number, paragraphs: number, intact: Record<Lang, Score>, metadataKept: Record<Lang, Score> }
  /** Transcripts (#87): speaker labels and turn integrity per format, beside sets.transcripts. */
  transcripts: { count: number, turns: number, speakers: Record<Lang, Score>, intact: Record<'vtt' | 'text', Record<Lang, Score>> }
  names: { groups: string[], removal: Record<string, Record<Lang, Counts>>, typeCorrect: Record<string, Record<Lang, Counts>>, withoutList: Record<string, Record<Lang, Counts>>, onList: number, total: number }
  positions: Array<Record<Lang, Counts>>
  /** Warnings for indirect identifiers, per kind, on the test split of data/eval/indirect.jsonl. */
  indirect: Record<string, Record<Lang, Score>>
  model: { source: string, original: string, license: string, revision: string }
}

export const ACCURACY_DATA_PATH = 'data/eval/accuracy.json'

export async function accuracyData(stored: StoredDetections | undefined = readStoredDetections()): Promise<AccuracyData> {
  const setCounts = (set: 'generated' | 'hard-cases' | 'names-test' | 'long-texts') => {
    const items = itemsOf(set)
    const scores = evaluate(items, finderFor(set, items, stored))
    const types = Object.fromEntries([...scores.byType].filter(([, score]) => LANGS.some(lang => score[lang].labelled + score[lang].detected > 0)))
    return { types, any: scores.anyType }
  }
  const test = itemsOf('names-test')
  const find = finderFor('names-test', test, stored)
  const byGroup = (results: GroupRecall[]) => Object.fromEntries(results.map(result => [result.group, result.scores]))
  const removal = byGroup(nameRecallByGroup(test, find, { anyType: true }))
  const names = test.flatMap(item => item.spans.filter(span => span.type === 'NAME'))
  const long = itemsOf('long-texts')
  const transcripts = transcriptResults(stored)
  const transcriptTypes = Object.fromEntries([...transcripts.vtt.scores.byType].filter(([, score]) => LANGS.some(lang => score[lang].labelled + score[lang].detected > 0)))
  const documents = await documentResults(stored)
  const typesOf = (scores: SetScores) => Object.fromEntries([...scores.byType].filter(([, score]) => LANGS.some(lang => score[lang].labelled + score[lang].detected > 0)))
  return {
    target: NAME_RECALL_TARGET,
    sets: { 'generated': setCounts('generated'), 'hard-cases': setCounts('hard-cases'), 'names-test': setCounts('names-test'), 'long-texts': setCounts('long-texts'), 'transcripts': { types: transcriptTypes, any: transcripts.vtt.scores.anyType }, 'documents': { types: typesOf(documents.results.scores), any: documents.results.scores.anyType }, 'pdfs': { types: typesOf(documents.pdf.scores), any: documents.pdf.scores.anyType } },
    documents: { count: documents.count, paragraphs: documents.paragraphs, intact: documents.results.intact, metadataKept: documents.results.metadataKept },
    pdfs: { count: documents.count, paragraphs: documents.paragraphs, intact: documents.pdf.intact, metadataKept: documents.pdf.metadataKept },
    transcripts: { count: transcripts.count, turns: transcripts.turns, speakers: transcripts.vtt.speakers, intact: { vtt: transcripts.vtt.intact, text: transcripts.text.intact } },
    names: {
      groups: Object.keys(removal),
      removal,
      typeCorrect: byGroup(nameRecallByGroup(test, find)),
      withoutList: byGroup(nameRecallByGroup(test, finderFor('names-test-without-list', test, stored), { anyType: true })),
      onList: names.filter(span => span.text.split(/[\s-]+/).some(word => isFirstName(word))).length,
      total: names.length,
    },
    positions: positionCounts(long, finderFor('long-texts', long, stored)),
    indirect: evaluateIndirect(readIndirect('test')),
    model: { source: NAME_MODEL.source, original: NAME_MODEL.original, license: NAME_MODEL.license, revision: NAME_MODEL.revision },
  }
}

if (import.meta.main) {
  const tables = await currentTables()
  console.log(tables)
  if (process.argv.includes('--misses')) {
    for (const set of SETS) {
      const mistakes: Mistake[] = []
      const items = itemsOf(set.stored)
      evaluate(items, finderFor(set.stored, items), mistakes)
      console.log(`\n${set.name}: ${mistakes.length} mistakes`)
      for (const { id, kind, type, text } of mistakes) console.log(`  ${id}  ${kind.padEnd(6)}  ${type.padEnd(13)}  ${text}`)
    }
  }
  if (process.argv.includes('--write')) {
    writeFileSync(ACCURACY_PATH, withAccuracy(readFileSync(ACCURACY_PATH, 'utf8'), tables))
    writeFileSync(ACCURACY_DATA_PATH, `${JSON.stringify(await accuracyData(), null, 2)}\n`)
  }
}
