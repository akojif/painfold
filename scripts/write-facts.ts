// The facts the start page shows (docs/design/redesign-brief.md, "a band of
// verifiable facts"), generated from the code and the stored results, never
// typed: the kinds of personal data the detectors find, the interface
// languages, the hosts the browser may call besides the site, the number of
// end-to-end and unit tests, the licence. Written to data/facts.json by
// `npm run generate` and checked current by tests/unit/facts.test.ts.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { DETECTED_TYPES } from '../core/detect/index.ts'
import { AI_ENDPOINTS } from '../deploy/headers.ts'
import { AREAS } from '../i18n/messages.ts'

export const FACTS_PATH = new URL('../data/facts.json', import.meta.url)

const count = (dir: URL, pattern: RegExp) => readdirSync(dir).filter(name => /\.(spec|test)\.ts$/.test(name)).reduce((sum, name) => sum + (readFileSync(new URL(name, dir), 'utf8').match(pattern) ?? []).length, 0)

export function facts() {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { license: string, version: string }
  const languages = readdirSync(new URL('../i18n/locales/', import.meta.url)).filter(name => !name.startsWith('.'))
  return {
    /** Kinds of personal data found by the rules, plus names and places from the model. */
    kinds: DETECTED_TYPES.length + 2,
    kindsByRules: DETECTED_TYPES.length,
    languages: languages.length,
    /** Hosts the browser may call for the analysis; the site itself is the only other one. */
    aiHosts: AI_ENDPOINTS.length,
    serversReceivingTheFile: 0,
    e2eTests: count(new URL('../tests/e2e/', import.meta.url), /^\s*test\(/gm),
    unitTests: count(new URL('../tests/unit/', import.meta.url), /^\s*(it|test)\(/gm),
    areas: AREAS.length,
    license: pkg.license,
    version: pkg.version,
  }
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop()!)) {
  const current = facts()
  writeFileSync(FACTS_PATH, `${JSON.stringify(current, null, 2)}\n`)
  console.log(`data/facts.json: ${current.kinds} kinds, ${current.languages} languages, ${current.e2eTests} e2e tests, ${current.unitTests} unit tests, ${current.license}`)
}
