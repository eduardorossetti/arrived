import { describe, expect, it } from 'vitest'

import { localizedStation1, localizedVote } from '../i18n/lesson'
import {
  e1Mistakes,
  e2MistakeNotes,
  formatE1MistakeShort,
  getVoteFeedback,
  looksLikePastEvent,
  reviewGuess,
  reviewObserverModel,
} from './feedback'

describe('reviewObserverModel (Create)', () => {
  it('returns no items when the form is empty', () => {
    expect(reviewObserverModel({ scenario: '', publisher: '', event: '', subscribers: ['', '', ''] })).toEqual([])
    expect(reviewObserverModel(null)).toEqual([])
  })

  it('warns when publisher and subscriber are equal ignoring accents, case, and whitespace', () => {
    const items = reviewObserverModel({
      scenario: 'Rain alert',
      publisher: 'Weather Station',
      event: 'rain_detected',
      subscribers: ['weatherstation'],
    })
    expect(items).toHaveLength(1)
    expect(items[0].icon).toBe('💡')
    expect(items[0].text).toContain('should not also be a subscriber to itself')
  })

  it('warns when there are duplicate subscribers (normalized)', () => {
    const items = reviewObserverModel({
      scenario: 'Price drop',
      publisher: 'FlightMonitor',
      event: 'price_dropped',
      subscribers: ['Mobile App', 'mobileapp'],
    })
    expect(items.some((i) => i.icon === '💡' && i.text.includes('duplicate'))).toBe(true)
    expect(items.some((i) => i.kind === 'ok')).toBe(false)
  })

  it('flags action-style events and accepts past tense or snake_case names', () => {
    expect(looksLikePastEvent('price_dropped')).toBe(true)
    expect(looksLikePastEvent('arrived')).toBe(true)
    expect(looksLikePastEvent('dropped')).toBe(true)
    expect(looksLikePastEvent('published')).toBe(true)
    expect(looksLikePastEvent('message received')).toBe(true)
    expect(looksLikePastEvent('priceChanged')).toBe(true)
    expect(looksLikePastEvent('statusUpdated')).toBe(true)
    expect(looksLikePastEvent('orderCreated')).toBe(true)
    expect(looksLikePastEvent('invoice expired')).toBe(true)

    expect(looksLikePastEvent('notify')).toBe(false)
    expect(looksLikePastEvent('notify customer')).toBe(false)
    expect(looksLikePastEvent('send order')).toBe(false)
    expect(looksLikePastEvent('promo')).toBe(false)
    expect(looksLikePastEvent('___')).toBe(false)

    const items = reviewObserverModel({
      scenario: 'Sale',
      publisher: 'Store',
      event: 'notify customer',
      subscribers: ['App', 'Email'],
    })
    expect(items).toHaveLength(1)
    expect(items[0].icon).toBe('💡')
    expect(items[0].text).toContain('something that happened')
  })

  it('gives ✔ and an encouraging tip (not an error) when there is only 1 valid subscriber', () => {
    const items = reviewObserverModel({
      scenario: 'Price drop',
      publisher: 'FlightMonitor',
      event: 'price_dropped',
      subscribers: ['MobileApp'],
    })
    expect(items).toHaveLength(2)
    expect(items[0].icon).toBe('✔')
    expect(items[0].text).toContain('Roles are cleanly separated')
    expect(items[1].icon).toBe('💡')
    expect(items[1].text).toContain('It works!')
  })

  it('returns only ✔ when roles are well separated with 2 or more subscribers', () => {
    const items = reviewObserverModel({
      scenario: 'Price drop',
      publisher: 'FlightMonitor',
      event: 'price_dropped',
      subscribers: ['MobileApp', 'EmailService'],
    })
    expect(items).toEqual([
      {
        kind: 'ok',
        icon: '✔',
        text: 'Roles are cleanly separated: the publisher does not need to know concrete subscriber classes.',
      },
    ])
  })
})

describe('Station 1 — explanation for every wrong option', () => {
  it('every wrong Station 1 option has a non-empty explanation and correct options do not', () => {
    for (const q of localizedStation1().questions) {
      for (const opt of q.options) {
        if (opt.id === q.answerKey) {
          expect(opt.why).toBeUndefined()
        } else {
          expect(opt.why, `${q.id}/${opt.id} should have an explanation`).toBeTruthy()
        }
      }
    }
  })

  it('lists only mistakes with their explanation and correct answer', () => {
    expect(
      e1Mistakes({
        publisher: 'channel',
        subscriber: 'subscribers',
        event: 'video_published',
        subscribe: 'subscribe_button',
      }),
    ).toEqual([])

    const mistakes = e1Mistakes({
      publisher: 'subscribers',
      subscriber: 'subscribers',
      event: 'watch',
      subscribe: 'subscribe_button',
    })
    expect(mistakes).toHaveLength(2)
    expect(mistakes[0]).toMatchObject({
      id: 'publisher',
      role: 'Publisher',
      selected: 'The channel subscribers',
      correct: 'The video channel',
    })
    expect(mistakes[0].why).toContain('The channel is the publisher')
    expect(mistakes[1]).toMatchObject({
      id: 'event',
      role: 'Event',
      selected: 'Watching the video',
      correct: 'A new video being published',
    })
    expect(mistakes[1].why).toContain('Watching happens after the notification')
    expect(formatE1MistakeShort(mistakes[0])).toContain('Publisher')
    expect(formatE1MistakeShort(mistakes[0])).toContain('The channel is the publisher')
  })

  it('handles blank answers (partial submission) without crashing', () => {
    const mistakes = e1Mistakes({ publisher: 'channel', subscriber: '', event: '', subscribe: '' })
    expect(mistakes).toHaveLength(3)
    expect(mistakes[0].selected).toBeNull()
    expect(mistakes[0].why).toBeNull()
    expect(formatE1MistakeShort(mistakes[0])).toContain('no answer selected')
  })
})

describe('e2MistakeNotes (Station 2)', () => {
  it('returns no notes when the answer matches the key', () => {
    expect(
      e2MistakeNotes({
        dimensions: [],
        round3: ['space', 'synchronization'],
        justification: '',
      }),
    ).toEqual([])
  })

  it('explains Time and distractors when selected', () => {
    const notes = e2MistakeNotes({
      dimensions: [],
      round3: ['space', 'time', 'performance'],
      justification: '',
    })
    expect(notes).toHaveLength(2)
    expect(notes[0]).toMatch(/do not need to be connected at the same time/i)
    expect(notes[0]).toMatch(/not stored/i)
    expect(notes[1]).toMatch(/not forms of decoupling/i)
  })
})

describe('reviewGuess (Guess vs objective)', () => {
  it('returns null when empty or whitespace only', () => {
    expect(reviewGuess('')).toBeNull()
    expect(reviewGuess('   ')).toBeNull()
  })

  it('matches normalized keywords regardless of case', () => {
    for (const phrase of [
      'Learn the Observer pattern in practice',
      'Receive NOTIFICATION when a product arrives',
      'Send an alert to the customer',
      'Use a subscription at the store',
      'Reduce coupling between classes',
      'Trigger stock events',
      'Learn a software design pattern',
    ]) {
      const res = reviewGuess(phrase)
      expect(res?.matched, `expected match for "${phrase}"`).toBe(true)
      expect(res?.text).toContain('✔ Your guess came close')
      expect(res?.text).toContain('without coupling the sender to the receivers')
    }
  })

  it('returns default encouragement when the guess mentions no keywords', () => {
    const res = reviewGuess('Make a faster shopping game')
    expect(res).toEqual({
      matched: false,
      term: null,
      text: 'The objective was: notify objects about events without coupling them. Keep your guess in mind — we will see where it shows up in the stations.',
    })
  })
})

describe('getVoteFeedback (Vote in r3_result)', () => {
  it('returns feedback for each vote option and null for invalid values', () => {
    for (const opt of localizedVote().options) {
      expect(opt.feedback).toBeTruthy()
      const fb = getVoteFeedback(opt.id)
      expect(fb?.text).toBe(opt.feedback)
      expect(fb?.correct).toBe(opt.id === 3)
    }
    expect(getVoteFeedback(0)).toBeNull()
    expect(getVoteFeedback(4)).toBeNull()
  })
})
