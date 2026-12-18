import type { PiiType } from '~~/core/pii-types'

type Form = 'typeOne' | 'typeMany' | 'typeShort' | 'typeOneLower' | 'typeManyLower'

/**
 * The name of a finding's kind for people: a custom pattern's own name for its
 * findings ("Customer number"), otherwise the type's word in the asked form
 * (typeOne.EMAIL, typeMany.PHONE, ...).
 */
export function useTypeName() {
  const { t } = useI18n()
  const name = (found: { type: PiiType | string, label?: string }, form: Form = 'typeOne'): string =>
    (found.type === 'CUSTOM' && found.label ? found.label : t(`${form}.${found.type}`))
  return { name }
}
