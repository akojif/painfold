import { describe, expect, it } from 'vitest'
import { detectItems } from '../../core/detect/items'
import { cleanedTranscriptName, formatTime, toTranscriptMarkdown, toTranscriptText } from '../../core/export/transcript'
import type { Transcript } from '../../core/import/transcript'
import { detectableItems, itemsFromTranscript, rebuildTranscript, speakerDetections, speakerId, turnId } from '../../core/items/transcript'
import { textItems } from '../../core/items/table'
import { Review } from '../../core/review/review'

// The transcript adapter and export (#87), on an invented interview.
const transcript: Transcript = { format: 'vtt', turns: [
  { index: 0, speaker: 'Interviewer', start: 1, end: 4, text: 'How did the export go?' },
  { index: 1, speaker: 'Anna Berger', start: 4.5, end: 9, text: 'Slowly. I wrote to support@example.com twice.' },
  { index: 2, speaker: 'Interviewer', start: 9, end: 11, text: 'And then?' },
  { index: 3, text: 'Both laugh', start: 11, end: 13 },
] }

describe('items from a transcript', () => {
  it('make every turn a unit with a main item, and each speaker label a short item when speakers are replaced', () => {
    const { items, units } = itemsFromTranscript(transcript, 'replace')
    expect(units.map(unit => unit.id)).toEqual(['turn:0', 'turn:1', 'turn:2', 'turn:3'])
    expect(units[1]).toMatchObject({ source: { kind: 'turn', index: 1, speaker: 'Anna Berger', start: 4.5, end: 9 }, attributes: {} })
    expect(items.map(item => [item.id, item.display, item.text])).toEqual([
      ['turn:0', 'main', 'How did the export go?'], ['speaker:0', 'short', 'Interviewer'],
      ['turn:1', 'main', 'Slowly. I wrote to support@example.com twice.'], ['speaker:1', 'short', 'Anna Berger'],
      ['turn:2', 'main', 'And then?'], ['speaker:2', 'short', 'Interviewer'],
      ['turn:3', 'main', 'Both laugh'],
    ])
    expect(detectableItems({ items, units }).map(item => item.id)).toEqual(['turn:0', 'turn:1', 'turn:2', 'turn:3'])
  })

  it('keep the speaker as the unit\'s attribute instead, when speakers are kept', () => {
    const { items, units } = itemsFromTranscript(transcript, 'keep')
    expect(items.map(item => item.id)).toEqual(['turn:0', 'turn:1', 'turn:2', 'turn:3'])
    expect(units[1]!.attributes).toEqual({ speaker: 'Anna Berger' })
    expect(units[3]!.attributes).toEqual({})
  })

  it('mark each speaker label as one NAME finding over the whole label', () => {
    expect(speakerDetections(itemsFromTranscript(transcript, 'replace'))).toEqual([
      { id: 'speaker:0', detections: [{ start: 0, end: 11, type: 'NAME', value: 'Interviewer' }] },
      { id: 'speaker:1', detections: [{ start: 0, end: 11, type: 'NAME', value: 'Anna Berger' }] },
      { id: 'speaker:2', detections: [{ start: 0, end: 11, type: 'NAME', value: 'Interviewer' }] },
    ])
    expect(speakerDetections(itemsFromTranscript(transcript, 'keep'))).toEqual([])
  })
})

describe('the cleaned transcript', () => {
  const set = itemsFromTranscript(transcript, 'replace')
  const review = new Review(set.items, [...detectItems(textItems(detectableItems(set))), ...speakerDetections(set)])
  review.removeAllLeft()
  const turns = rebuildTranscript(transcript, 'replace', item => review.cleanedItem(item.id))

  it('replaces the same speaker with the same placeholder, keeps times, and cleans the text', () => {
    expect(turns.map(turn => [turn.speaker, turn.text, turn.start])).toEqual([
      ['[NAME_1]', 'How did the export go?', 1],
      ['[NAME_2]', 'Slowly. I wrote to [EMAIL_1] twice.', 4.5],
      ['[NAME_1]', 'And then?', 9],
      [undefined, 'Both laugh', 11],
    ])
    expect(turnId(1)).toBe('turn:1')
    expect(speakerId(1)).toBe('speaker:1')
  })

  it('writes plain text and Markdown in the original order, with nothing removed left in them', () => {
    const text = toTranscriptText(turns)
    expect(text).toBe('[00:01] [NAME_1]: How did the export go?\n[00:04] [NAME_2]: Slowly. I wrote to [EMAIL_1] twice.\n[00:09] [NAME_1]: And then?\n[00:11] Both laugh\n')
    const markdown = toTranscriptMarkdown(turns, 'interview.vtt')
    expect(markdown.startsWith('# interview.vtt\n\n**[NAME_1]** (00:01): How did the export go?\n\n**[NAME_2]** (00:04): Slowly.')).toBe(true)
    expect(markdown).toContain('\n (00:11): Both laugh\n')
    for (const removed of ['Anna Berger', 'Interviewer', 'support@example.com']) {
      expect(text).not.toContain(removed)
      expect(markdown).not.toContain(removed)
    }
  })

  it('formats times and names the file', () => {
    expect(formatTime(3723.9)).toBe('01:02:03')
    expect(formatTime(62)).toBe('01:02')
    expect(cleanedTranscriptName('Call with Anna.VTT', 'md')).toBe('Call with Anna_cleaned.md')
  })
})
