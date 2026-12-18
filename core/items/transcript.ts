// The transcript adapter (#87): a transcript as items and units, and the
// cleaned items put back into turns. The only code after the import step
// that knows about turns, speakers and times.
//
// - Every turn is a unit and its text a 'main' item, id "turn:<index>".
// - With speakers set to 'replace', each turn's speaker label is a 'short'
//   item of its own ("speaker:<index>"), and speakerDetections() marks the
//   whole label as one NAME finding, so the review shows it like any other
//   value and the same label always gets the same placeholder. The label
//   never goes through the detectors: it is a name by definition.
// - With speakers set to 'keep', the label is the unit's "speaker" attribute,
//   kept as it is like a table column kept as is, so the report can segment
//   by speaker.
// - Times are never items: they stay on the source and come back unchanged.
import type { ItemDetections } from '../detect/items.ts'
import type { Transcript, Turn } from '../import/transcript.ts'
import type { Item, ItemSet, Unit } from './types.ts'

export type SpeakerRole = 'replace' | 'keep'
export const SPEAKER_LABEL = 'speaker'

export const turnId = (index: number) => `turn:${index}`
export const speakerId = (index: number) => `speaker:${index}`

export function itemsFromTranscript(transcript: Transcript, speakers: SpeakerRole): ItemSet {
  const items: Item[] = []
  const units: Unit[] = []
  for (const turn of transcript.turns) {
    const unit = turnId(turn.index)
    const source = { kind: 'turn' as const, index: turn.index, ...(turn.speaker === undefined ? {} : { speaker: turn.speaker }), ...(turn.start === undefined ? {} : { start: turn.start }), ...(turn.end === undefined ? {} : { end: turn.end }) }
    units.push({ id: unit, source, attributes: speakers === 'keep' && turn.speaker ? { [SPEAKER_LABEL]: turn.speaker } : {} })
    items.push({ id: unit, text: turn.text, source, unit, display: 'main' })
    if (speakers === 'replace' && turn.speaker) items.push({ id: speakerId(turn.index), text: turn.speaker, source, unit, label: SPEAKER_LABEL, display: 'short' })
  }
  return { items, units }
}

/** The items the detectors read: the turns' text, never the speaker labels. */
export const detectableItems = (set: ItemSet): Item[] => set.items.filter(item => item.label !== SPEAKER_LABEL)

/** One NAME finding per speaker item, over the whole label. */
export function speakerDetections(set: ItemSet): ItemDetections[] {
  return set.items.filter(item => item.label === SPEAKER_LABEL && item.text.trim() !== '').map(item => ({ id: item.id, detections: [{ start: 0, end: item.text.length, type: 'NAME' as const, value: item.text }] }))
}

/**
 * The transcript with every item replaced by its cleaned text: the turns'
 * text always, the speakers when they were replaced. `cleaned` is called
 * once per item.
 */
export function rebuildTranscript(transcript: Transcript, speakers: SpeakerRole, cleaned: (item: Item) => string): Turn[] {
  const { items } = itemsFromTranscript(transcript, speakers)
  const byId = new Map(items.map(item => [item.id, cleaned(item)]))
  return transcript.turns.map(turn => ({
    ...turn,
    text: byId.get(turnId(turn.index)) ?? turn.text,
    ...(turn.speaker === undefined ? {} : { speaker: speakers === 'replace' ? byId.get(speakerId(turn.index)) ?? turn.speaker : turn.speaker }),
  }))
}
