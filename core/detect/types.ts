import type { PiiType } from '../pii-types.ts'

/** A piece of personal data found in a text, by character offsets. */
export type Detection = {
  start: number
  end: number
  type: PiiType
  value: string
  /** For a custom pattern: its name, which is the word in the placeholder. */
  label?: string
}

export type Detector = {
  type: PiiType
  detect: (text: string) => Detection[]
}

export function detection(type: PiiType, text: string, start: number, end: number, label?: string): Detection {
  return { type, start, end, value: text.slice(start, end), ...(label ? { label } : {}) }
}
