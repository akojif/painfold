// Patterns the user writes for identifiers only their company knows: customer
// numbers, contract IDs, ticket numbers. No general rule can know their shape;
// the user does. Matches are findings of the CUSTOM type carrying the
// pattern's name, reviewed and replaced like every other finding.
import { CUSTOM_TYPE } from '../pii-types.ts'
import { detection, type Detector } from './types.ts'

/**
 * `simple` is a plain example with wildcards: # stands for a digit, ? for a
 * letter, * for anything up to a space (punctuation at its end not counted);
 * everything else is taken literally,
 * case ignored, and the match must start and end at a word boundary.
 * `regex` is a regular expression for people who know them, run with the u
 * flag, case as written.
 */
export type CustomPattern = { id: string, name: string, source: string, kind: 'simple' | 'regex' }

export const MAX_PATTERN_LENGTH = 200
export const MAX_PATTERN_NAME_LENGTH = 40

/** What keeps a pattern from running; the interface says it in words before the pattern is kept. */
export type PatternProblem = 'name-missing' | 'empty' | 'too-long' | 'invalid' | 'matches-anything'

export type CompiledPattern = { ok: true, regex: RegExp } | { ok: false, problem: PatternProblem }

const NOT_A_WORD_BEFORE = '(?<![\\p{L}\\p{N}])'
const NOT_A_WORD_AFTER = '(?![\\p{L}\\p{N}])'
// What * stands for: anything up to a space, without punctuation at its end,
// so "V/2024/0917." at the end of a sentence keeps its full stop.
const ANY_RUN = '\\S*(?<![.,;:!?)\\]}\'"»”])'

// Only the characters the u flag lets an escape stand before; a dash or a
// slash is taken as it is.
const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The simple form as a regular expression source. */
export function simpleToRegExp(source: string): string {
  let out = ''
  for (const char of source.trim()) {
    if (char === '#') out += '\\p{N}'
    else if (char === '?') out += '\\p{L}'
    else if (char === '*') out += ANY_RUN
    else if (/\s/u.test(char)) out += '\\s+'
    else out += escapeRegExp(char)
  }
  return NOT_A_WORD_BEFORE + out + NOT_A_WORD_AFTER
}

/** Checks a pattern and builds its regular expression, or says what is wrong with it. */
export function compilePattern(pattern: Pick<CustomPattern, 'name' | 'source' | 'kind'>): CompiledPattern {
  if (pattern.name.trim() === '' || pattern.name.length > MAX_PATTERN_NAME_LENGTH) return { ok: false, problem: 'name-missing' }
  const source = pattern.source.trim()
  if (source === '') return { ok: false, problem: 'empty' }
  if (source.length > MAX_PATTERN_LENGTH) return { ok: false, problem: 'too-long' }
  const flags = pattern.kind === 'simple' ? 'giu' : 'gu'
  let regex: RegExp
  try {
    regex = new RegExp(pattern.kind === 'simple' ? simpleToRegExp(source) : source, flags)
  }
  catch {
    return { ok: false, problem: 'invalid' }
  }
  // A pattern that matches nothing at all would mark every position.
  if (new RegExp(regex.source, flags.replace('g', '')).test('')) return { ok: false, problem: 'matches-anything' }
  return { ok: true, regex }
}

/** A detector for one pattern; its detections carry the pattern's name. */
export function customDetector(pattern: CustomPattern, regex: RegExp): Detector {
  return {
    type: CUSTOM_TYPE,
    detect: text => [...text.matchAll(regex)]
      .filter(match => match[0].length > 0)
      .map(match => detection(CUSTOM_TYPE, text, match.index, match.index + match[0].length, pattern.name.trim())),
  }
}

/** Detectors for every pattern that compiles; a pattern with a problem is left out, the interface has already said so. */
export function patternDetectors(patterns: readonly CustomPattern[]): Detector[] {
  return patterns.flatMap((pattern) => {
    const compiled = compilePattern(pattern)
    return compiled.ok ? [customDetector(pattern, compiled.regex)] : []
  })
}
