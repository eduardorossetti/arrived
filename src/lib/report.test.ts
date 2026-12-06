import { expect, it } from 'vitest'

import {
  classReport,
  correctE1,
  correctE2,
  correctE3,
  formatLessonBreakdown,
  gradeE2,
  scoreE1,
  scoreE1Points,
  scoreE2Points,
  scoreE3Points,
  scoreLesson,
  scoreOrderPoints,
  scoreStudentLesson,
  studentReport,
} from './report'

const s = (step: string, payload: unknown) => ({ step, payload })

const E1_CERTA = {
  publisher: 'channel',
  subscriber: 'subscribers',
  event: 'video_published',
  subscribe: 'subscribe_button',
}

const E2_CERTA = {
  dimensions: [],
  round3: ['space', 'synchronization'],
  justification: 'Anyone offline at the time missed it.',
}

it('grades stations 1, 2, and 3 accurately', () => {
  expect(scoreE1(E1_CERTA)).toBe(4)
  expect(correctE1(E1_CERTA)).toBe(true)
  expect(scoreE1({ ...E1_CERTA, event: 'watch' })).toBe(3)
  expect(correctE1({ ...E1_CERTA, event: 'watch' })).toBe(false)

  expect(gradeE2(E2_CERTA)).toEqual({ round3Ok: true, ok: true })
  expect(correctE2(E2_CERTA)).toBe(true)
  // Selecting "time" as well is incorrect
  expect(gradeE2({ ...E2_CERTA, round3: ['space', 'time', 'synchronization'] })).toEqual({
    round3Ok: false,
    ok: false,
  })
  // dimensions in the payload is ignored when grading (only round3 counts)
  expect(gradeE2({ ...E2_CERTA, dimensions: ['space', 'time', 'performance'] })).toEqual({
    round3Ok: true,
    ok: true,
  })

  expect(correctE3({ choice: 'B', justification: 'Avoids polling' })).toBe(true)
  expect(correctE3({ choice: 'A', justification: 'Simpler' })).toBe(false)
})

it('distinguishes missing submissions from zero and does not invent completed steps', () => {
  const r = studentReport([])
  expect(r.r1).toBeNull()
  expect(r.r2).toBeNull()
  expect(r.r3).toBeNull()
  expect(r.e1).toBeNull()
  expect(r.e2).toBeNull()
  expect(r.e3).toBeNull()
  expect(r.order).toBeNull()
  expect(r.bloom.every((b) => !b.done)).toBe(true)

  const c = classReport([])
  expect(c.r1.total).toBe(0)
  expect(c.r1.meanVisits).toBeNull()
  expect(c.e1).toEqual({ count: 0, mean: null, correct: null })
})

it('builds individual report with real data, grading, and Bloom levels', () => {
  const r = studentReport([
    s('word', { text: 'alert' }),
    s('r1', { visits: 9, delay_ms: 2100 }),
    s('r2', { wasted: 6, delay_ms: 1400, correct: true, bought: true }),
    s('r3', { subscribed: 'nebula', delay_ms: 700 }),
    s('vote', { round: 3, justification: 'No spam and no wasted trips.' }),
    s('guess', { text: 'Learn the Observer pattern.' }),
    s('e1', E1_CERTA),
    s('e2', E2_CERTA),
    s('e3', { choice: 'A', justification: '' }),
    s('order', {
      scenario: 'Invoice due date alert',
      publisher: 'BillingSystem',
      event: 'due_date_approaching',
      subscribers: ['App', 'Email'],
    }),
  ])

  expect(r.word).toBe('alert')
  expect(r.guess).toBe('Learn the Observer pattern.')
  expect(r.e1).toEqual({ hits: 4, total: 4, ratio: 1 })
  expect(r.e2).toBe(true)
  expect(r.e3).toBe(false)
  expect(r.order?.subscribers).toEqual(['App', 'Email'])
  // Game points:
  // R1: 100 + round(50*(1 - 2.1/10)) - 5*9 = 100 + 40 - 45 = 95
  // R2: 100 + round(50*(1 - 1.4/10)) - 5*6 = 100 + 43 - 30 = 113
  // R3: 100 + round(50*(1 - 0.7/10)) = 100 + 47 = 147
  // Game total: 355; S1: 100; S2: 100; S3: 0; Model: 50 → Lesson total: 605
  expect(r.gameScore).toEqual({ r1: 95, r2: 113, r3: 147, total: 355 })
  expect(r.lessonScore).toEqual({
    r1: 95,
    r2: 113,
    r3: 147,
    game: 355,
    e1: 100,
    e2: 100,
    e3: 0,
    order: 50,
    total: 605,
  })
  expect(r.bloom.every((b) => b.done)).toBe(true)
  expect(r.bloom[0].text).toContain('alert')
  expect(r.bloom[1].text).toContain('355 pts')
  expect(r.bloom[1].text).toContain('solution 3 (Subscription) for the store ✔')
  expect(r.bloom[2].text).toContain('4/4')
  expect(r.bloom[2].text).toContain('100 pts')
  expect(r.bloom[3].text).toContain('✔')
  expect(r.bloom[3].text).toContain('100 pts')
  expect(r.bloom[4].text).toContain('✘')
  expect(r.bloom[4].text).toContain('no justification recorded')
  expect(r.bloom[4].text).toContain('0 pts')
  expect(r.bloom[5].text).toContain('Invoice due date alert')
  expect(r.bloom[5].text).toContain('50 pts')
})

it('aggregates class report with denominators and tolerates malformed payloads', () => {
  const c = classReport([
    s('r1', { visits: 10, delay_ms: 2000 }),
    s('r1', { visits: 6, delay_ms: null }),
    s('r2', { wasted: 5, delay_ms: 1000, correct: true, bought: true }),
    s('r2', { wasted: 3, delay_ms: null, correct: false, bought: true }),
    s('r3', { subscribed: 'nebula', delay_ms: 800 }),
    s('vote', { round: 3, justification: 'Best' }),
    s('vote', { round: 2, justification: 'Simpler' }),
    s('e1', E1_CERTA),
    s('e1', { publisher: 'channel', subscriber: 'channel', event: 'watch', subscribe: 'publish' }),
    s('e2', E2_CERTA),
    s('e2', null),
    s('e3', { choice: 'B', justification: 'Decoupled' }),
    s('order', { scenario: 'X', publisher: 'P', event: 'ev', subscribers: ['A'] }),
  ])

  expect(c.r1.meanVisits).toBe(8)
  expect(c.r1.boughtCount).toBe(1)
  expect(c.r2.boughtWrongCount).toBe(1)
  expect(c.r3.meanDelayMs).toBe(800)
  expect(c.votes).toEqual({ total: 2, counts: [0, 1, 1] })
  expect(c.e1).toEqual({ count: 2, mean: 0.625, correct: 0.5 })
  expect(c.e2).toEqual({ count: 2, correct: 0.5 })
  expect(c.e3).toEqual({ count: 1, correct: 1 })
  expect(c.orders).toBe(1)
  // Average game points:
  // R1: (100+40-50=90 and 0) -> avg 45
  // R2: (100+45-25=120 and 0) -> avg 60
  // R3: (100+46=146) -> avg 146
  expect(c.gameScores.r1Mean).toBe(45)
  expect(c.gameScores.r2Mean).toBe(60)
  expect(c.gameScores.r3Mean).toBe(146)

  const withUsers = classReport(
    [
      { user_id: 'u1', step: 'r1', payload: { visits: 2, delay_ms: 0 } },
      { user_id: 'u1', step: 'r3', payload: { subscribed: 'nebula', delay_ms: 0 } },
      { user_id: 'u2', step: 'r1', payload: { visits: 4, delay_ms: 2000 } },
    ],
    new Map([
      ['u1', 'Ana'],
      ['u2', 'Bia'],
    ]),
  )
  expect(withUsers.gameScores.leaderboard.map((e) => [e.name, e.total])).toEqual([
    ['Ana', 290],
    ['Bia', 120],
  ])
  expect(withUsers.lessonScores.leaderboard.map((e) => [e.name, e.total])).toEqual([
    ['Ana', 290],
    ['Bia', 120],
  ])
})

it('scores stations 1, 2, 3, and Observer model according to full lesson rules', () => {
  // Station 1: +25 per correct role (max 100)
  expect(scoreE1Points(E1_CERTA)).toBe(100)
  expect(scoreE1Points({ ...E1_CERTA, event: 'watch' })).toBe(75)
  expect(scoreE1Points({ ...E1_CERTA, event: 'watch', subscribe: 'publish' })).toBe(50)
  expect(scoreE1Points({ publisher: 'channel', subscriber: '', event: '', subscribe: '' })).toBe(25)
  expect(scoreE1Points({})).toBe(0)

  // Station 2: +100 if round3 is exact
  expect(scoreE2Points(E2_CERTA)).toBe(100)
  expect(scoreE2Points({ ...E2_CERTA, round3: ['space', 'time', 'synchronization'] })).toBe(0)
  expect(scoreE2Points({ ...E2_CERTA, round3: ['space'] })).toBe(0)
  expect(scoreE2Points({ dimensions: [], round3: ['security'], justification: '' })).toBe(0)
  expect(scoreE2Points(null)).toBe(0)

  // Station 3: +100 for Proposal B
  expect(scoreE3Points({ choice: 'B', justification: 'Decoupled' })).toBe(100)
  expect(scoreE3Points({ choice: 'B', justification: '' })).toBe(100)
  expect(scoreE3Points({ choice: 'A', justification: 'Polling' })).toBe(0)
  expect(scoreE3Points(null)).toBe(0)

  // Observer model: +50 if valid with publisher, event, and >=1 subscriber
  expect(scoreOrderPoints({ scenario: 'Sale', publisher: 'Store', event: 'discount', subscribers: ['App'] })).toBe(50)
  expect(scoreOrderPoints({ scenario: '', publisher: 'Store', event: 'discount', subscribers: ['App'] })).toBe(50)
  expect(scoreOrderPoints({ scenario: 'X', publisher: '', event: 'ev', subscribers: ['App'] })).toBe(0)
  expect(scoreOrderPoints({ scenario: 'X', publisher: 'Store', event: '', subscribers: ['App'] })).toBe(0)
  expect(scoreOrderPoints({ scenario: 'X', publisher: 'Store', event: 'ev', subscribers: [] })).toBe(0)
  expect(scoreOrderPoints(null)).toBe(0)
})

it('computes individual and class lesson leaderboards while ignoring word, guess, and vote', () => {
  const anaRows = [
    s('word', { text: 'alert' }),
    s('r1', { visits: 4, delay_ms: 2000 }), // 100 + 40 - 20 = 120
    s('r2', { wasted: 6, delay_ms: 2000, correct: true, bought: true }), // 100 + 40 - 30 = 110
    s('r3', { subscribed: 'nebula', delay_ms: 1000 }), // 100 + 45 = 145 -> game 375
    s('vote', { round: 3, justification: 'Best' }),
    s('guess', { text: 'Observer' }),
    s('e1', { ...E1_CERTA, event: 'watch' }), // 75
    s('e2', { ...E2_CERTA, round3: ['space'] }), // 0 (partial)
    s('e3', { choice: 'B', justification: 'Observer' }), // 100
    s('order', { scenario: 'Flights', publisher: 'Monitor', event: 'dropped', subscribers: ['App'] }), // 50
  ]
  const anaScore = scoreStudentLesson(anaRows)
  expect(anaScore).toEqual({
    r1: 120,
    r2: 110,
    r3: 145,
    game: 375,
    e1: 75,
    e2: 0,
    e3: 100,
    order: 50,
    total: 600,
  })
  expect(formatLessonBreakdown(anaScore)).toBe('Game 375 (120/110/145) · S1 75 · S2 0 · S3 100 · Model 50')
  // Partial cumulative score up to e1 (excludes e2/e3/order)
  expect(scoreStudentLesson(anaRows, 'e1').total).toBe(450)
  // Word/guess/vote only → 0 pts
  expect(
    scoreStudentLesson([
      s('word', { text: 'bell' }),
      s('guess', { text: 'something' }),
      s('vote', { round: 3, justification: 'yes' }),
    ]).total,
  ).toBe(0)

  const names = new Map([
    ['u1', 'Ana'],
    ['u2', 'Bia'],
    ['u3', 'Caio'],
    ['u4', 'Duda'],
  ])
  const allRows = [
    ...anaRows.map((r) => ({ user_id: 'u1', ...r })), // Ana: 600
    // Bia: game 300 (r1=100, r2=100, r3=100) + e1=100 + e2=100 + e3=100 + model=50 = 650
    { user_id: 'u2', step: 'r1', payload: { visits: 0, delay_ms: 10000 } }, // 100
    { user_id: 'u2', step: 'r2', payload: { wasted: 0, delay_ms: 10000, correct: true, bought: true } }, // 100
    { user_id: 'u2', step: 'r3', payload: { subscribed: 'nebula', delay_ms: 10000 } }, // 100
    { user_id: 'u2', step: 'e1', payload: E1_CERTA }, // 100
    { user_id: 'u2', step: 'e2', payload: E2_CERTA }, // 100
    { user_id: 'u2', step: 'e3', payload: { choice: 'B', justification: 'ok' } }, // 100
    {
      user_id: 'u2',
      step: 'order',
      payload: { scenario: 'Books', publisher: 'Bookstore', event: 'arrived', subscribers: ['Email'] },
    }, // 50
    // Caio: only e1=100 + e3=100 = 200
    { user_id: 'u3', step: 'e1', payload: E1_CERTA },
    { user_id: 'u3', step: 'e3', payload: { choice: 'B', justification: 'ok' } },
    // Duda: word only (excluded from score leaderboard)
    { user_id: 'u4', step: 'word', payload: { text: 'email' } },
  ]
  const board = scoreLesson(allRows, names)
  expect(board.map((e) => [e.name, e.game, e.e1, e.e2, e.e3, e.order, e.total])).toEqual([
    ['Bia', 300, 100, 100, 100, 50, 650],
    ['Ana', 375, 75, 0, 100, 50, 600],
    ['Caio', 0, 100, null, 100, null, 200],
  ])
})

it('includes formative feedback for vote, guess, S1 mistakes, and Observer model in individual report', () => {
  const r = studentReport([
    s('vote', { round: 1, justification: 'Easier to build.' }),
    s('guess', { text: 'Learn about event notifications.' }),
    s('e1', {
      publisher: 'subscribers',
      subscriber: 'subscribers',
      event: 'watch',
      subscribe: 'subscribe_button',
    }),
    s('order', {
      scenario: 'Flight alert',
      publisher: 'FlightMonitor',
      event: 'price_dropped',
      subscribers: ['MobileApp'],
    }),
  ])

  expect(r.guessFeedback?.matched).toBe(true)
  expect(r.guessFeedback?.text).toContain('✔ Your guess came close')
  expect(r.bloom[1].text).toContain('Simple to implement, but the customer wastes trips (polling)')
  expect(r.bloom[2].text).toContain('Got 2 of 4')
  expect(r.bloom[2].notes).toHaveLength(2)
  expect(r.bloom[2].notes[0]).toContain('The channel is the publisher')
  expect(r.bloom[2].notes[1]).toContain('Watching happens after the notification')
  expect(r.bloom[5].notes).toHaveLength(2)
  expect(r.bloom[5].notes[0]).toContain('✔ Roles are cleanly separated')
  expect(r.bloom[5].notes[1]).toContain('💡 It works!')

  const empty = studentReport([])
  expect(empty.guessFeedback).toBeNull()
  expect(empty.orderReview).toEqual([])
  expect(empty.bloom.every((b) => b.notes.length === 0)).toBe(true)

  const soldOutR1 = studentReport([s('r1', { visits: 2, delay_ms: null, sold_out: true })])
  expect(soldOutR1.gameScore.r1).toBe(0)
  expect(soldOutR1.bloom[1].text).toContain('sold out')
})
