import { describe, expect, it } from 'vitest'

import {
  buildNamesMap,
  extractTextAnswers,
  listPublishedOrders,
  mergeRoomSubmissions,
  namedSubs,
  summarizeE1,
  summarizeE2,
  summarizeE3,
  summarizeVotes,
} from './classStats'

import type { Submission } from './room'

const makeSub = (
  overrides: Partial<Submission> & Pick<Submission, 'id' | 'user_id' | 'step' | 'payload'>,
): Submission => ({
  room_code: 'ABCDE',
  created_at: '2026-12-03T10:00:00.000Z',
  updated_at: '2026-12-03T10:00:00.000Z',
  ...overrides,
})

describe('room submission merge and player names', () => {
  it('includes the current student in the names map and prioritizes the room list', () => {
    const names = buildNamesMap(
      [
        { user_id: 'u1', name: 'Ana Silva' },
        { user_id: 'u2', name: 'Bia' },
      ],
      { user_id: 'u1', name: 'Ana' },
    )
    expect(names.get('u1')).toBe('Ana Silva')
    expect(names.get('u2')).toBe('Bia')

    const onlyMe = buildNamesMap([], { user_id: 'u3', name: 'Caio' })
    expect(onlyMe.get('u3')).toBe('Caio')
  })

  it('merges room submissions with local cache keeping the newest and filtering by room_code', () => {
    const oldAna = makeSub({
      id: 's1',
      user_id: 'u1',
      step: 'word',
      payload: { text: 'tracking' },
      updated_at: '2026-12-03T10:00:01.000Z',
    })
    const newAna = makeSub({
      id: 's1',
      user_id: 'u1',
      step: 'word',
      payload: { text: 'alert' },
      updated_at: '2026-12-03T10:00:05.000Z',
    })
    const bia = makeSub({
      id: 's2',
      user_id: 'u2',
      step: 'word',
      payload: { text: 'bell' },
    })
    const otherRoom = makeSub({
      id: 's3',
      room_code: 'ZZZZZ',
      user_id: 'u9',
      step: 'word',
      payload: { text: 'outsider' },
    })
    const myVote = makeSub({
      id: 's4',
      user_id: 'u1',
      step: 'vote',
      payload: { round: 3, justification: 'No spam.' },
    })

    const merged = mergeRoomSubmissions([oldAna, bia, otherRoom], { word: newAna, vote: myVote }, 'ABCDE')
    expect(merged).toHaveLength(3)
    expect(merged.find((s) => s.user_id === 'u1' && s.step === 'word')?.payload).toEqual({ text: 'alert' })
    expect(merged.find((s) => s.user_id === 'u1' && s.step === 'vote')?.id).toBe('s4')
    expect(merged.find((s) => s.room_code === 'ZZZZZ')).toBeUndefined()
  })

  it('does not overwrite a newer server submission with a stale local copy', () => {
    const serverRow = makeSub({
      id: 's1',
      user_id: 'u1',
      step: 'guess',
      payload: { text: 'newer version' },
      updated_at: '2026-12-03T10:05:00.000Z',
    })
    const staleMine = makeSub({
      id: 's1',
      user_id: 'u1',
      step: 'guess',
      payload: { text: 'older version' },
      updated_at: '2026-12-03T10:01:00.000Z',
    })
    const merged = mergeRoomSubmissions([serverRow], { guess: staleMine }, 'ABCDE')
    expect(merged[0].payload).toEqual({ text: 'newer version' })
  })
})

describe('shared class aggregations (projector and mobile)', () => {
  const names = new Map([
    ['u1', 'Ana'],
    ['u2', 'Bia'],
    ['u3', 'Caio'],
  ])

  it('extracts namedSubs and non-empty text answers', () => {
    const subs = [
      makeSub({ id: '1', user_id: 'u1', step: 'guess', payload: { text: 'Observer pattern' } }),
      makeSub({ id: '2', user_id: 'u2', step: 'guess', payload: { text: '   ' } }),
      makeSub({ id: '3', user_id: 'u9', step: 'guess', payload: { text: 'Alerts without spam' } }),
      makeSub({ id: '4', user_id: 'u1', step: 'r1', payload: { visits: 3, delay_ms: 1000 } }),
    ]
    expect(namedSubs(subs, 'r1', names)).toEqual([
      { userId: 'u1', name: 'Ana', payload: { visits: 3, delay_ms: 1000 } },
    ])
    expect(extractTextAnswers(subs, 'guess', names, 'text')).toEqual([
      { id: '1', who: 'Ana', text: 'Observer pattern' },
      { id: '3', who: 'Customer', text: 'Alerts without spam' },
    ])
  })

  it('aggregates Round 3 vote results', () => {
    const empty = summarizeVotes([])
    expect(empty.total).toBe(0)
    expect(empty.options.every((o) => o.count === 0 && o.ratio === 0)).toBe(true)

    const summary = summarizeVotes([
      makeSub({ id: 'v1', user_id: 'u1', step: 'vote', payload: { round: 3, justification: 'Best' } }),
      makeSub({ id: 'v2', user_id: 'u2', step: 'vote', payload: { round: 3, justification: 'No spam' } }),
      makeSub({ id: 'v3', user_id: 'u3', step: 'vote', payload: { round: 1, justification: 'Simple' } }),
      makeSub({ id: 'x1', user_id: 'u1', step: 'word', payload: { text: 'alert' } }),
    ])
    expect(summary.total).toBe(3)
    expect(summary.options.map((o) => [o.id, o.count, o.correct])).toEqual([
      [1, 1, false],
      [2, 0, false],
      [3, 2, true],
    ])
    expect(summary.options[2].ratio).toBeCloseTo(2 / 3)
  })

  it('aggregates Station 1 (full scores and per-question distribution)', () => {
    const subs = [
      makeSub({
        id: 'e1-1',
        user_id: 'u1',
        step: 'e1',
        payload: {
          publisher: 'channel',
          subscriber: 'subscribers',
          event: 'video_published',
          subscribe: 'subscribe_button',
        },
      }),
      makeSub({
        id: 'e1-2',
        user_id: 'u2',
        step: 'e1',
        payload: {
          publisher: 'channel',
          subscriber: 'channel',
          event: 'video_published',
          subscribe: 'publish',
        },
      }),
    ]
    const s = summarizeE1(subs)
    expect(s.total).toBe(2)
    expect(s.allCorrect).toBe(1)
    expect(s.allCorrectRatio).toBe(0.5)
    expect(s.questions[0].correctCount).toBe(2)
    expect(s.questions[0].correctRatio).toBe(1)
    expect(s.questions[1].correctCount).toBe(1)
    expect(s.questions[1].correctRatio).toBe(0.5)
    expect(s.questions[3].options.find((o) => o.id === 'publish')?.count).toBe(1)
  })

  it('aggregates Station 2 (selections for the single question)', () => {
    const subs = [
      makeSub({
        id: 'e2-1',
        user_id: 'u1',
        step: 'e2',
        payload: {
          dimensions: [],
          round3: ['space', 'synchronization'],
          justification: 'No time decoupling',
        },
      }),
      makeSub({
        id: 'e2-2',
        user_id: 'u2',
        step: 'e2',
        payload: {
          dimensions: [],
          round3: ['space', 'time'],
          justification: 'I think time applies',
        },
      }),
    ]
    const s = summarizeE2(subs)
    expect(s.total).toBe(2)
    expect(s.allCorrect).toBe(1)
    expect(s.options.find((o) => o.id === 'space')).toMatchObject({ count: 2, ratio: 1, correct: true })
    expect(s.options.find((o) => o.id === 'time')).toMatchObject({ count: 1, ratio: 0.5, correct: false })
    expect(s.options.find((o) => o.id === 'synchronization')).toMatchObject({ count: 1, ratio: 0.5, correct: true })
    expect(s.options.find((o) => o.id === 'performance')).toMatchObject({ count: 0, ratio: 0, correct: false })
  })

  it('aggregates Station 3 (Proposal A vs B)', () => {
    const subs = [
      makeSub({ id: 'e3-1', user_id: 'u1', step: 'e3', payload: { choice: 'B', justification: 'Decoupled' } }),
      makeSub({ id: 'e3-2', user_id: 'u2', step: 'e3', payload: { choice: 'B', justification: 'No polling' } }),
      makeSub({ id: 'e3-3', user_id: 'u3', step: 'e3', payload: { choice: 'A', justification: 'Shorter' } }),
    ]
    const s = summarizeE3(subs)
    expect(s.total).toBe(3)
    expect(s.options.map((o) => [o.id, o.count, o.correct])).toEqual([
      ['A', 1, false],
      ['B', 2, true],
    ])
    expect(s.options[1].ratio).toBeCloseTo(2 / 3)
  })

  it('sorts published gallery models by created_at with author names', () => {
    const subs = [
      makeSub({
        id: 'm2',
        user_id: 'u2',
        step: 'order',
        created_at: '2026-12-03T10:15:00.000Z',
        payload: { scenario: 'Flight price', publisher: 'Flights', event: 'dropped', subscribers: ['App'] },
      }),
      makeSub({
        id: 'm1',
        user_id: 'u1',
        step: 'order',
        created_at: '2026-12-03T10:10:00.000Z',
        payload: { scenario: 'Book stock', publisher: 'Bookstore', event: 'arrived', subscribers: ['Email'] },
      }),
    ]
    const list = listPublishedOrders(subs, names)
    expect(list.map((item) => [item.id, item.author, item.order.scenario])).toEqual([
      ['m1', 'Ana', 'Book stock'],
      ['m2', 'Bia', 'Flight price'],
    ])
  })
})
