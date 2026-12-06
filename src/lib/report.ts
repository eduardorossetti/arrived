import { translate } from '../i18n'
import { localizedReport } from '../i18n/lesson'
import { BLOOM_LEVELS, STATION1, STATION2, STATION3 } from './content'
import { e1Mistakes, e2MistakeNotes, formatE1MistakeShort, reviewGuess, reviewObserverModel } from './feedback'
import {
  buildLeaderboard,
  formatDelay,
  scoreR1,
  scoreR2,
  scoreR3,
  scoreStudentGame,
  summarizeR1,
  summarizeR2,
  summarizeR3,
  TARGET_PRODUCT_ID,
} from './game'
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

const tr = (key: string, options?: Record<string, unknown>) => translate(`report:${key}`, options)

export type ReportRow = { step: string; payload: unknown; user_id?: string }

export function scoreE1(payload: unknown): number {
  const ans = station1(payload)
  return STATION1.questions.filter((q) => ans[q.id] === q.answerKey).length
}

export const correctE1 = (payload: unknown) => scoreE1(payload) === STATION1.questions.length

function sameSet(a: readonly string[], b: readonly string[]) {
  if (a.length !== b.length) return false
  const sa = [...a].sort()
  const sb = [...b].sort()
  return sa.every((v, i) => v === sb[i])
}

export function gradeE2(payload: unknown) {
  const ans = station2(payload)
  const round3Ok = sameSet(ans.round3, STATION2.answerKey)
  return { round3Ok, ok: round3Ok }
}

export const correctE2 = (payload: unknown) => gradeE2(payload).ok

export const correctE3 = (payload: unknown) => station3(payload).choice === STATION3.answerKey

/* ---------- full lesson scoring (game + stations + Observer model) ---------- */

export type ScoringStep = 'r1' | 'r2' | 'r3' | 'e1' | 'e2' | 'e3' | 'order'

export const SCORING_STEPS: readonly ScoringStep[] = ['r1', 'r2', 'r3', 'e1', 'e2', 'e3', 'order']

export function scoreE1Points(payload: unknown): number {
  return scoreE1(payload) * 25
}

export function scoreE2Points(payload: unknown): number {
  return gradeE2(payload).ok ? 100 : 0
}

export function scoreE3Points(payload: unknown): number {
  return correctE3(payload) ? 100 : 0
}

export function scoreOrderPoints(payload: unknown): number {
  const o = orderPayload(payload)
  return o.publisher && o.event && o.subscribers.length >= 1 ? 50 : 0
}

export type StudentLessonScore = {
  r1: number | null
  r2: number | null
  r3: number | null
  game: number
  e1: number | null
  e2: number | null
  e3: number | null
  order: number | null
  total: number
}

export function scoreStudentLesson(
  rows: readonly { step: string; payload: unknown }[],
  upTo: ScoringStep = 'order',
): StudentLessonScore {
  const maxIdx = SCORING_STEPS.indexOf(upTo)
  const allowed = new Set<string>(SCORING_STEPS.slice(0, maxIdx + 1))

  let r1: number | null = null
  let r2: number | null = null
  let r3: number | null = null
  let e1: number | null = null
  let e2: number | null = null
  let e3: number | null = null
  let order: number | null = null

  for (const row of rows) {
    if (!allowed.has(row.step)) continue
    if (row.step === 'r1') r1 = scoreR1(row.payload)
    else if (row.step === 'r2') r2 = scoreR2(row.payload)
    else if (row.step === 'r3') r3 = scoreR3(row.payload)
    else if (row.step === 'e1') e1 = scoreE1Points(row.payload)
    else if (row.step === 'e2') e2 = scoreE2Points(row.payload)
    else if (row.step === 'e3') e3 = scoreE3Points(row.payload)
    else if (row.step === 'order') order = scoreOrderPoints(row.payload)
  }

  const game = (r1 ?? 0) + (r2 ?? 0) + (r3 ?? 0)
  const total = game + (e1 ?? 0) + (e2 ?? 0) + (e3 ?? 0) + (order ?? 0)
  return { r1, r2, r3, game, e1, e2, e3, order, total }
}

export type LessonLeaderboardEntry = {
  userId: string
  name: string
} & StudentLessonScore

export function scoreLesson(
  rows: readonly { user_id: string; step: string; payload: unknown }[],
  names: ReadonlyMap<string, string>,
): LessonLeaderboardEntry[] {
  const allowed = new Set<string>(SCORING_STEPS)
  const byUser = new Map<string, { step: string; payload: unknown }[]>()

  for (const row of rows) {
    if (!allowed.has(row.step)) continue
    const list = byUser.get(row.user_id)
    if (list) list.push(row)
    else byUser.set(row.user_id, [row])
  }

  const entries: LessonLeaderboardEntry[] = []
  for (const [userId, userRows] of byUser) {
    entries.push({
      userId,
      name: names.get(userId) ?? 'Customer',
      ...scoreStudentLesson(userRows),
    })
  }

  return entries.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'en'))
}

export function formatLessonBreakdown(s: StudentLessonScore): string {
  const fmt = (v: number | null) => (v === null ? '—' : String(v))
  return tr('breakdown', {
    game: s.game,
    r1: fmt(s.r1),
    r2: fmt(s.r2),
    r3: fmt(s.r3),
    e1: fmt(s.e1),
    e2: fmt(s.e2),
    e3: fmt(s.e3),
    order: fmt(s.order),
  })
}

export function studentReport(rows: ReportRow[]) {
  const REPORT = localizedReport()
  const by = Object.fromEntries(rows.map((s) => [s.step, s]))
  const r1 = by.r1 ? round1(by.r1.payload) : null
  const r2 = by.r2 ? round2(by.r2.payload) : null
  const r3 = by.r3 ? round3(by.r3.payload) : null
  const vote = by.vote ? votePayload(by.vote.payload) : null
  const e1Hits = by.e1 ? scoreE1(by.e1.payload) : null
  const e2Grade = by.e2 ? gradeE2(by.e2.payload) : null
  const e3 = by.e3 ? station3(by.e3.payload) : null
  const order = by.order ? orderPayload(by.order.payload) : null

  const completed = [!!by.word, ['r1', 'r2', 'r3', 'vote'].some((s) => !!by[s]), !!by.e1, !!by.e2, !!by.e3, !!by.order]

  const gameScore = scoreStudentGame(rows, 'r3')
  const lessonScore = scoreStudentLesson(rows)
  const hasAnyRound = Boolean(r1 || r2 || r3)

  const gameParts = [
    r1
      ? tr('r1_part', {
          visits: r1.visits,
          visitWord: r1.visits === 1 ? tr('visit_one') : tr('visit_other'),
          outcome:
            r1.delay_ms !== null
              ? tr('delay_val', { delay: formatDelay(r1.delay_ms) })
              : r1.sold_out
                ? tr('sold_out_late')
                : tr('did_not_buy'),
          pts: gameScore.r1,
        })
      : '',
    r2
      ? tr('r2_part', {
          wasted: r2.wasted,
          alertWord: r2.wasted === 1 ? tr('alert_one') : tr('alert_other'),
          outcome: r2.correct
            ? tr('delay_val', { delay: formatDelay(r2.delay_ms) })
            : r2.bought
              ? tr('wrong_purchase')
              : tr('did_not_buy'),
          pts: gameScore.r2,
        })
      : '',
    r3
      ? tr('r3_part', {
          outcome:
            r3.subscribed === TARGET_PRODUCT_ID
              ? r3.delay_ms !== null
                ? tr('sub_nebula_delay', { delay: formatDelay(r3.delay_ms) })
                : tr('sub_nebula_no_buy')
              : tr('not_sub_nebula'),
          pts: gameScore.r3,
        })
      : '',
    hasAnyRound ? tr('game_total_part', { total: gameScore.total }) : '',
    vote?.round ? REPORT.vote(vote.round) : '',
  ].filter(Boolean)

  const texts = [
    REPORT.word(payloadString(by.word?.payload, 'text')),
    gameParts.join(' · '),
    e1Hits !== null ? `${REPORT.e1(e1Hits, STATION1.questions.length)} (${lessonScore.e1} pts)` : '',
    e2Grade ? `${REPORT.e2(e2Grade.ok)} (${lessonScore.e2} pts)` : '',
    e3 ? `${REPORT.e3(e3.choice, correctE3(by.e3.payload), !!e3.justification.trim())} (${lessonScore.e3} pts)` : '',
    order ? `${REPORT.order(order.scenario, order.subscribers.length)} (${lessonScore.order} pts)` : '',
  ]

  const guess = payloadString(by.guess?.payload, 'text')
  const guessFeedback = reviewGuess(guess)
  const e1ErrorNotes = by.e1 ? e1Mistakes(by.e1.payload).map(formatE1MistakeShort) : []
  const e2ErrorNotes = by.e2 ? e2MistakeNotes(by.e2.payload) : []
  const orderReview = order ? reviewObserverModel(order) : []
  const orderNotes = orderReview.map((item) => `${item.icon} ${item.text}`)
  const notesByLevel: string[][] = [[], [], e1ErrorNotes, e2ErrorNotes, [], orderNotes]

  return {
    r1,
    r2,
    r3,
    gameScore,
    lessonScore,
    vote,
    e1:
      e1Hits === null
        ? null
        : { hits: e1Hits, total: STATION1.questions.length, ratio: e1Hits / STATION1.questions.length },
    e2: e2Grade ? e2Grade.ok : null,
    e3: by.e3 ? correctE3(by.e3.payload) : null,
    word: payloadString(by.word?.payload, 'text'),
    guess,
    guessFeedback,
    order,
    orderReview,
    bloom: BLOOM_LEVELS.map((level, i) => ({
      level,
      done: completed[i],
      text: completed[i] ? texts[i] : REPORT.missing,
      notes: completed[i] ? notesByLevel[i] : [],
    })),
  }
}

const avg = (nums: number[]) => (nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null)

export function classReport(rows: ReportRow[], names: ReadonlyMap<string, string> = new Map()) {
  const entries = (step: string) => rows.filter((s) => s.step === step)
  const named = (step: string) =>
    entries(step).map((s, i) => ({
      userId: s.user_id ?? String(i),
      name: names.get(s.user_id ?? '') ?? '',
      payload: s.payload,
    }))

  const r1 = summarizeR1(named('r1'))
  const r2 = summarizeR2(named('r2'))
  const r3 = summarizeR3(named('r3'))
  const gameRowsWithUser = rows.filter((r): r is ReportRow & { user_id: string } => Boolean(r.user_id))
  const gameScores = {
    r1Mean: avg(entries('r1').map((s) => scoreR1(s.payload))),
    r2Mean: avg(entries('r2').map((s) => scoreR2(s.payload))),
    r3Mean: avg(entries('r3').map((s) => scoreR3(s.payload))),
    leaderboard: buildLeaderboard(gameRowsWithUser, names, 'r3'),
  }

  const votes = entries('vote').map((s) => votePayload(s.payload))
  const voteCounts = [1, 2, 3].map((n) => votes.filter((v) => v.round === n).length)

  const e1Entries = entries('e1')
  const e1Mean = e1Entries.length
    ? e1Entries.reduce((acc, s) => acc + scoreE1(s.payload) / STATION1.questions.length, 0) / e1Entries.length
    : null
  const e1Full = e1Entries.length ? e1Entries.filter((s) => correctE1(s.payload)).length / e1Entries.length : null

  const lessonScores = {
    e1Mean: avg(e1Entries.map((s) => scoreE1Points(s.payload))),
    e2Mean: avg(entries('e2').map((s) => scoreE2Points(s.payload))),
    e3Mean: avg(entries('e3').map((s) => scoreE3Points(s.payload))),
    orderMean: avg(entries('order').map((s) => scoreOrderPoints(s.payload))),
    leaderboard: scoreLesson(gameRowsWithUser, names),
  }

  const rate = (step: string, test: (payload: unknown) => boolean) => {
    const selected = entries(step)
    return {
      count: selected.length,
      correct: selected.length ? selected.filter((s) => test(s.payload)).length / selected.length : null,
    }
  }

  return {
    r1,
    r2,
    r3,
    gameScores,
    lessonScores,
    votes: { total: votes.length, counts: voteCounts },
    e1: { count: e1Entries.length, mean: e1Mean, correct: e1Full },
    e2: rate('e2', correctE2),
    e3: rate('e3', correctE3),
    orders: entries('order').length,
  }
}
