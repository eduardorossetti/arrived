import { BLOOM_LEVELS, ESTACAO1, ESTACAO2, ESTACAO3, RELATORIO } from './content'
import { e1Mistakes, formatE1MistakeShort, reviewGuess, reviewObserverModel } from './feedback'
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

export type ReportRow = { step: string; payload: unknown; user_id?: string }

export function scoreE1(payload: unknown): number {
  const ans = station1(payload)
  return ESTACAO1.perguntas.filter((q) => ans[q.id] === q.gabarito).length
}

export const correctE1 = (payload: unknown) => scoreE1(payload) === ESTACAO1.perguntas.length

function sameSet(a: readonly string[], b: readonly string[]) {
  if (a.length !== b.length) return false
  const sa = [...a].sort()
  const sb = [...b].sort()
  return sa.every((v, i) => v === sb[i])
}

export function gradeE2(payload: unknown) {
  const ans = station2(payload)
  const dimensoesOk = sameSet(ans.dimensoes, ESTACAO2.gabarito.dimensoes)
  const rodada3Ok = sameSet(ans.rodada3, ESTACAO2.gabarito.rodada3)
  return { dimensoesOk, rodada3Ok, ok: dimensoesOk && rodada3Ok }
}

export const correctE2 = (payload: unknown) => gradeE2(payload).ok

export const correctE3 = (payload: unknown) => station3(payload).escolha === ESTACAO3.gabarito

/* ---------- pontuação da aula inteira (jogo + estações + encomenda) ---------- */

export type ScoringStep = 'r1' | 'r2' | 'r3' | 'e1' | 'e2' | 'e3' | 'encomenda'

export const SCORING_STEPS: readonly ScoringStep[] = ['r1', 'r2', 'r3', 'e1', 'e2', 'e3', 'encomenda']

export function scoreE1Points(payload: unknown): number {
  return scoreE1(payload) * 25
}

export function scoreE2Points(payload: unknown): number {
  const g = gradeE2(payload)
  return (g.dimensoesOk ? 50 : 0) + (g.rodada3Ok ? 50 : 0)
}

export function scoreE3Points(payload: unknown): number {
  return correctE3(payload) ? 100 : 0
}

export function scoreEncomendaPoints(payload: unknown): number {
  const o = orderPayload(payload)
  return o.publicadora && o.evento && o.assinantes.length >= 1 ? 50 : 0
}

export type StudentLessonScore = {
  r1: number | null
  r2: number | null
  r3: number | null
  jogo: number
  e1: number | null
  e2: number | null
  e3: number | null
  encomenda: number | null
  total: number
}

export function scoreStudentLesson(
  rows: readonly { step: string; payload: unknown }[],
  upTo: ScoringStep = 'encomenda',
): StudentLessonScore {
  const maxIdx = SCORING_STEPS.indexOf(upTo)
  const allowed = new Set<string>(SCORING_STEPS.slice(0, maxIdx + 1))

  let r1: number | null = null
  let r2: number | null = null
  let r3: number | null = null
  let e1: number | null = null
  let e2: number | null = null
  let e3: number | null = null
  let encomenda: number | null = null

  for (const row of rows) {
    if (!allowed.has(row.step)) continue
    if (row.step === 'r1') r1 = scoreR1(row.payload)
    else if (row.step === 'r2') r2 = scoreR2(row.payload)
    else if (row.step === 'r3') r3 = scoreR3(row.payload)
    else if (row.step === 'e1') e1 = scoreE1Points(row.payload)
    else if (row.step === 'e2') e2 = scoreE2Points(row.payload)
    else if (row.step === 'e3') e3 = scoreE3Points(row.payload)
    else if (row.step === 'encomenda') encomenda = scoreEncomendaPoints(row.payload)
  }

  const jogo = (r1 ?? 0) + (r2 ?? 0) + (r3 ?? 0)
  const total = jogo + (e1 ?? 0) + (e2 ?? 0) + (e3 ?? 0) + (encomenda ?? 0)
  return { r1, r2, r3, jogo, e1, e2, e3, encomenda, total }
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
      name: names.get(userId) ?? 'Cliente',
      ...scoreStudentLesson(userRows),
    })
  }

  return entries.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'pt-BR'))
}

export function formatLessonBreakdown(s: StudentLessonScore): string {
  const fmt = (v: number | null) => (v === null ? '—' : String(v))
  return `Jogo ${s.jogo} (${fmt(s.r1)}/${fmt(s.r2)}/${fmt(s.r3)}) · E1 ${fmt(s.e1)} · E2 ${fmt(s.e2)} · E3 ${fmt(s.e3)} · Encomenda ${fmt(s.encomenda)}`
}

export function studentReport(rows: ReportRow[]) {
  const by = Object.fromEntries(rows.map((s) => [s.step, s]))
  const r1 = by.r1 ? round1(by.r1.payload) : null
  const r2 = by.r2 ? round2(by.r2.payload) : null
  const r3 = by.r3 ? round3(by.r3.payload) : null
  const voto = by.voto ? votePayload(by.voto.payload) : null
  const e1Hits = by.e1 ? scoreE1(by.e1.payload) : null
  const e2Grade = by.e2 ? gradeE2(by.e2.payload) : null
  const e3 = by.e3 ? station3(by.e3.payload) : null
  const order = by.encomenda ? orderPayload(by.encomenda.payload) : null

  const completed = [
    !!by.palavra,
    ['r1', 'r2', 'r3', 'voto'].some((s) => !!by[s]),
    !!by.e1,
    !!by.e2,
    !!by.e3,
    !!by.encomenda,
  ]

  const gameScore = scoreStudentGame(rows, 'r3')
  const lessonScore = scoreStudentLesson(rows)
  const hasAnyRound = Boolean(r1 || r2 || r3)

  const gameParts = [
    r1
      ? `R1: ${r1.visitas} ${r1.visitas === 1 ? 'visita' : 'visitas'}, ${r1.atraso_ms !== null ? `atraso ${formatDelay(r1.atraso_ms)}` : r1.esgotado ? 'esgotado (chegou tarde)' : 'não comprou'} (${gameScore.r1} pts)`
      : '',
    r2
      ? `R2: ${r2.inuteis} ${r2.inuteis === 1 ? 'aviso inútil' : 'avisos inúteis'}, ${r2.certo ? `atraso ${formatDelay(r2.atraso_ms)}` : r2.comprou ? 'comprou errado' : 'não comprou'} (${gameScore.r2} pts)`
      : '',
    r3
      ? `R3: ${r3.assinou === TARGET_PRODUCT_ID ? (r3.atraso_ms !== null ? `assinou Nébula, atraso ${formatDelay(r3.atraso_ms)}` : 'assinou Nébula, não comprou') : 'não assinou o Nébula'} (${gameScore.r3} pts)`
      : '',
    hasAnyRound ? `Total no jogo: ${gameScore.total} pts` : '',
    voto?.rodada ? RELATORIO.voto(voto.rodada) : '',
  ].filter(Boolean)

  const texts = [
    RELATORIO.palavra(payloadString(by.palavra?.payload, 'texto')),
    gameParts.join(' · '),
    e1Hits !== null ? `${RELATORIO.e1(e1Hits, ESTACAO1.perguntas.length)} (${lessonScore.e1} pts)` : '',
    e2Grade ? `${RELATORIO.e2(e2Grade.ok, e2Grade.dimensoesOk, e2Grade.rodada3Ok)} (${lessonScore.e2} pts)` : '',
    e3
      ? `${RELATORIO.e3(e3.escolha, correctE3(by.e3.payload), !!e3.justificativa.trim())} (${lessonScore.e3} pts)`
      : '',
    order ? `${RELATORIO.encomenda(order.cenario, order.assinantes.length)} (${lessonScore.encomenda} pts)` : '',
  ]

  const guess = payloadString(by.palpite?.payload, 'texto')
  const guessFeedback = reviewGuess(guess)
  const e1ErrorNotes = by.e1 ? e1Mistakes(by.e1.payload).map(formatE1MistakeShort) : []
  const orderReview = order ? reviewObserverModel(order) : []
  const orderNotes = orderReview.map((item) => `${item.icon} ${item.text}`)
  const notesByLevel: string[][] = [[], [], e1ErrorNotes, [], [], orderNotes]

  return {
    r1,
    r2,
    r3,
    gameScore,
    lessonScore,
    voto,
    e1:
      e1Hits === null
        ? null
        : { hits: e1Hits, total: ESTACAO1.perguntas.length, ratio: e1Hits / ESTACAO1.perguntas.length },
    e2: e2Grade ? e2Grade.ok : null,
    e3: by.e3 ? correctE3(by.e3.payload) : null,
    word: payloadString(by.palavra?.payload, 'texto'),
    guess,
    guessFeedback,
    order,
    orderReview,
    bloom: BLOOM_LEVELS.map((level, i) => ({
      level,
      done: completed[i],
      text: completed[i] ? texts[i] : RELATORIO.ausente,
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

  const votes = entries('voto').map((s) => votePayload(s.payload))
  const voteCounts = [1, 2, 3].map((n) => votes.filter((v) => v.rodada === n).length)

  const e1Entries = entries('e1')
  const e1Mean = e1Entries.length
    ? e1Entries.reduce((acc, s) => acc + scoreE1(s.payload) / ESTACAO1.perguntas.length, 0) / e1Entries.length
    : null
  const e1Full = e1Entries.length ? e1Entries.filter((s) => correctE1(s.payload)).length / e1Entries.length : null

  const lessonScores = {
    e1Mean: avg(e1Entries.map((s) => scoreE1Points(s.payload))),
    e2Mean: avg(entries('e2').map((s) => scoreE2Points(s.payload))),
    e3Mean: avg(entries('e3').map((s) => scoreE3Points(s.payload))),
    encomendaMean: avg(entries('encomenda').map((s) => scoreEncomendaPoints(s.payload))),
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
    orders: entries('encomenda').length,
  }
}
