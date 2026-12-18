import { describe, expect, it } from 'vitest'
import { openFile } from '../../core/import'
import { parseSrt, parseTextTranscript, parseTime, parseVtt, readTranscript, speakersOf } from '../../core/import/transcript'

// Interview transcripts (#87), all invented: names, times and texts.
const bytes = (text: string) => new TextEncoder().encode(text)

describe('times', () => {
  it('reads hh:mm:ss, mm:ss and fractions with a dot or a comma', () => {
    expect(parseTime('00:01:02.500')).toBe(62.5)
    expect(parseTime('01:02,250')).toBe(62.25)
    expect(parseTime('1:02:03')).toBe(3723)
    expect(parseTime('12:03')).toBe(723)
    expect(parseTime('twelve')).toBeUndefined()
  })
})

describe('VTT', () => {
  const vtt = `WEBVTT

NOTE invented interview

00:00:01.000 --> 00:00:04.000
<v Interviewer>How did the export go?

00:00:04.500 --> 00:00:09.000
<v Anna Berger>Slowly. I wrote to support@example.com
twice, no answer.

00:00:09.000 --> 00:00:11.000
Interviewer: And the invoice?

00:00:11.000 --> 00:00:13.000
<i>Both laugh</i>
`
  it('reads cues as turns with the speaker from the voice tag or the prefix, times in seconds, tags dropped', () => {
    const turns = parseVtt(vtt)
    expect(turns.map(turn => [turn.speaker, turn.text, turn.start, turn.end])).toEqual([
      ['Interviewer', 'How did the export go?', 1, 4],
      ['Anna Berger', 'Slowly. I wrote to support@example.com twice, no answer.', 4.5, 9],
      ['Interviewer', 'And the invoice?', 9, 11],
      [undefined, 'Both laugh', 11, 13],
    ])
    expect(turns.map(turn => turn.index)).toEqual([0, 1, 2, 3])
    expect(speakersOf({ format: 'vtt', turns })).toEqual(['Interviewer', 'Anna Berger'])
  })

  it('drops only WebVTT tags and keeps other angle brackets, such as an address, as text', () => {
    const turns = parseVtt('WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n<v Anna>Write to <anna@example.com>, <b>today</b> <00:00:01.500>please <c.red>now</c>')
    expect(turns[0]).toMatchObject({ speaker: 'Anna', text: 'Write to <anna@example.com>, today please now' })
  })

  it('reads SRT blocks the same way, with comma fractions and CRLF', () => {
    const srt = '1\r\n00:00:00,000 --> 00:00:02,500\r\nModeratorin: Wie war der Anruf?\r\n\r\n2\r\n00:00:02,500 --> 00:00:06,000\r\nHerr Huber: Lang. Meine Nummer ist +43 660 1234567.\r\n'
    expect(parseSrt(srt).map(turn => [turn.speaker, turn.text, turn.start, turn.end])).toEqual([
      ['Moderatorin', 'Wie war der Anruf?', 0, 2.5],
      ['Herr Huber', 'Lang. Meine Nummer ist +43 660 1234567.', 2.5, 6],
    ])
  })
})

describe('plain text', () => {
  it('starts a turn at each speaker label, keeps continuation lines, and reads leading times', () => {
    const text = '\uFEFF[00:00:03] Interviewer: Wie läuft der Export?\nAnna: Langsam.\nUnd dann bricht er ab.\n\n[00:01:10] Interviewer: Danke.\n'
    expect(parseTextTranscript(text).map(turn => [turn.speaker, turn.text, turn.start])).toEqual([
      ['Interviewer', 'Wie läuft der Export?', 3],
      ['Anna', 'Langsam. Und dann bricht er ab.', undefined],
      ['Interviewer', 'Danke.', 70],
    ])
  })

  it('does not take a link, a note or a sentence for a speaker', () => {
    const text = 'Anna: See https://example.com/x: it fails.\nNote: this is an aside.\nAnna: Fine then.'
    expect(parseTextTranscript(text).map(turn => [turn.speaker, turn.text])).toEqual([
      ['Anna', 'See https://example.com/x: it fails. Note: this is an aside.'],
      ['Anna', 'Fine then.'],
    ])
  })

  it('makes every paragraph a turn when no line has a speaker', () => {
    expect(parseTextTranscript('First paragraph\nstill first.\n\nSecond one.\n').map(turn => [turn.speaker, turn.text])).toEqual([[undefined, 'First paragraph still first.'], [undefined, 'Second one.']])
  })
})

describe('opening a file', () => {
  it('opens .vtt, .srt and a spoken .txt as transcripts, and a .txt that reads as a table as a table', async () => {
    expect(await openFile({ name: 'call.vtt', bytes: bytes('WEBVTT\n\n00:00.000 --> 00:02.000\n<v A>Hi') })).toMatchObject({ kind: 'transcript', transcript: { format: 'vtt' } })
    expect(await openFile({ name: 'call.srt', bytes: bytes('1\n00:00:00,000 --> 00:00:02,000\nA: Hi') })).toMatchObject({ kind: 'transcript', transcript: { format: 'srt', turns: [{ speaker: 'A', text: 'Hi' }] } })
    expect(await openFile({ name: 'interview.txt', bytes: bytes('Anna: Hallo\nBen: Servus') })).toMatchObject({ kind: 'transcript', transcript: { format: 'text' } })
    expect(await openFile({ name: 'export.txt', bytes: bytes('id;text\n1;Hallo\n2;Servus') })).toMatchObject({ kind: 'table' })
    expect(readTranscript('x.txt', bytes('WEBVTT\n\n00:00.000 --> 00:01.000\nHi')).format).toBe('vtt')
  })
})
