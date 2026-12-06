import { describe, expect, it } from 'vitest'

import {
  orderPayload,
  payloadString,
  round1,
  round2,
  round3,
  station1,
  station2,
  station3,
  votePayload,
} from './payload'

describe('defensive payload parsing', () => {
  it.each([null, undefined, 42, 'text', [], {}])('tolerates %j across all parsers', (value) => {
    expect(payloadString(value, 'text', 'fallback')).toBe('fallback')
    expect(round1(value)).toEqual({ visits: 0, delay_ms: null, sold_out: false })
    expect(round2(value)).toEqual({ wasted: 0, delay_ms: null, correct: false, bought: false })
    expect(round3(value)).toEqual({ subscribed: '', delay_ms: null })
    expect(votePayload(value)).toEqual({ round: 0, justification: '' })
    expect(station1(value)).toEqual({ publisher: '', subscriber: '', event: '', subscribe: '' })
    expect(station2(value)).toEqual({ dimensions: [], round3: [], justification: '' })
    expect(station3(value)).toEqual({ choice: '', justification: '' })
    expect(orderPayload(value)).toEqual({ scenario: '', publisher: '', event: '', subscribers: [] })
  })

  it('validates ranges and types for the game rounds', () => {
    expect(round1({ visits: 7, delay_ms: 1450 })).toEqual({ visits: 7, delay_ms: 1450, sold_out: false })
    expect(round1({ visits: 3, delay_ms: null, sold_out: true })).toEqual({
      visits: 3,
      delay_ms: null,
      sold_out: true,
    })
    expect(round1({ visits: 3, delay_ms: 500, sold_out: true })).toEqual({
      visits: 3,
      delay_ms: 500,
      sold_out: false,
    })
    expect(round1({ visits: -1, delay_ms: 12.5 })).toEqual({ visits: 0, delay_ms: null, sold_out: false })
    expect(round2({ wasted: 5, delay_ms: 900, correct: true })).toEqual({
      wasted: 5,
      delay_ms: 900,
      correct: true,
      bought: true,
    })
    expect(round2({ wasted: 4, delay_ms: 900, correct: false, bought: true })).toEqual({
      wasted: 4,
      delay_ms: null,
      correct: false,
      bought: true,
    })
    expect(round3({ subscribed: ' nebula ', delay_ms: 700 })).toEqual({ subscribed: 'nebula', delay_ms: 700 })
  })

  it('discards out-of-domain values in stations and vote', () => {
    expect(votePayload({ round: 4, justification: 'ok' })).toEqual({ round: 0, justification: 'ok' })
    expect(votePayload({ round: 3, justification: 'no spam' })).toEqual({ round: 3, justification: 'no spam' })
    expect(
      station1({
        publisher: 'channel',
        subscriber: 'invalid',
        event: 'video_published',
        subscribe: 'subscribe_button',
      }),
    ).toEqual({
      publisher: 'channel',
      subscriber: '',
      event: 'video_published',
      subscribe: 'subscribe_button',
    })
    expect(
      station2({
        dimensions: ['time', 'space', 'space', 'unknown', 42],
        round3: ['synchronization', 'space'],
        justification: 'no time decoupling',
      }),
    ).toEqual({
      dimensions: ['space', 'time'],
      round3: ['space', 'synchronization'],
      justification: 'no time decoupling',
    })
    expect(station3({ choice: 'C', justification: 42 })).toEqual({ choice: '', justification: '' })
  })

  it('normalizes Observer model filtering empty subscribers and truncating to limit', () => {
    expect(
      orderPayload({
        scenario: '  Rain alert  ',
        publisher: 'Station',
        event: 'heavy_rain',
        subscribers: [' App ', '', 123, 'Siren', 'Dashboard', 'Fourth'],
      }),
    ).toEqual({
      scenario: 'Rain alert',
      publisher: 'Station',
      event: 'heavy_rain',
      subscribers: ['App', 'Siren', 'Dashboard'],
    })
  })
})
