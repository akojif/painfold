// Kinds of personal data Painfold labels and removes.
// NAME and PLACE are found by the name model (core/detect/names.ts, from Stage 2).
export const PII_TYPES = [
  'EMAIL',
  'PHONE',
  'IBAN',
  'CARD',
  'SVNR',
  'VAT_ID',
  'URL',
  'IP',
  'DATE_OF_BIRTH',
  'ADDRESS',
  'POSTCODE',
  'NAME',
  'PLACE',
] as const

/**
 * A pattern the user wrote for an identifier only their company knows
 * (core/detect/custom.ts). Its findings carry the pattern's name as `label`,
 * which is the word in the placeholder. Not on the Accuracy page: a pattern
 * matches exactly what the user wrote.
 */
export const CUSTOM_TYPE = 'CUSTOM' as const

export type PiiType = typeof PII_TYPES[number] | typeof CUSTOM_TYPE

/** The order the types are listed in; custom patterns come after the built-in kinds. */
export function typeOrder(type: PiiType): number {
  return type === CUSTOM_TYPE ? PII_TYPES.length : PII_TYPES.indexOf(type)
}
