// Deterministic engine for the "Arrived?" game (PRNG, arrival schedules, clock, and metrics).

import { translate } from '../i18n'
import { normalizeWord } from './cloud'
import { round1, round2, round3 } from './payload'

export type StoreProduct = {
  id: string
  name: string
  detail: string
  target?: boolean
}

export const TARGET_PRODUCT_ID = 'nebula'

export const STORE_PRODUCTS: StoreProduct[] = [
  { id: 'nebula', name: 'Nebula console', detail: 'Launch edition', target: true },
  { id: 'prisma', name: 'Prisma headphones', detail: 'Wireless Bluetooth' },
  { id: 'orbit', name: 'Orbit keyboard', detail: 'Compact mechanical' },
  { id: 'comet', name: 'Comet mouse', detail: 'Lightweight optical sensor' },
  { id: 'aurora', name: 'Aurora monitor', detail: '27-inch QHD' },
  { id: 'pulse', name: 'Pulse charger', detail: '65W fast USB-C' },
  { id: 'vertex', name: 'Vertex chair', detail: 'Adjustable lumbar support' },
  { id: 'echo', name: 'Echo speaker', detail: 'Portable 360° sound' },
  { id: 'halo', name: 'Halo webcam', detail: 'Full HD with light' },
  { id: 'star', name: 'Star controller', detail: 'Multi-platform wireless' },
  { id: 'cosmo', name: 'Cosmo backpack', detail: 'Fits laptops up to 16"' },
  { id: 'quasar', name: 'Quasar hub', detail: '7-port USB-C and HDMI' },
  { id: 'lumen', name: 'Lumen tablet', detail: 'Lightweight 11" display' },
  { id: 'orion', name: 'Orion smartwatch', detail: 'Heart rate monitor' },
  { id: 'nimbus', name: 'Nimbus SSD', detail: '1 TB NVMe' },
  { id: 'vega', name: 'Vega microphone', detail: 'USB condenser' },
  { id: 'zenith', name: 'Zenith router', detail: 'Dual-band Wi-Fi 6' },
  { id: 'astro', name: 'Astro projector', detail: 'Portable Full HD' },
  { id: 'polar', name: 'Polar camera', detail: 'Instant color print' },
  { id: 'nova', name: 'Nova keyboard', detail: 'Low-profile layout' },
]

/** The original 12 products for Round 2 — kept fixed so the notification schedule never shifts with the expanded catalog. */
export const R2_PRODUCT_IDS = [
  'nebula',
  'prisma',
  'orbit',
  'comet',
  'aurora',
  'pulse',
  'vertex',
  'echo',
  'halo',
  'star',
  'cosmo',
  'quasar',
] as const

/** Products delivered to the 6 houses on the Round 3 map (envelopes). */
export const R3_ARRIVAL_PRODUCT_IDS = ['nebula', 'prisma', 'orbit', 'aurora', 'star', 'halo'] as const

/** Full store catalog for Round 3 (subscription). */
export const R3_PRODUCT_IDS = STORE_PRODUCTS.map((p) => p.id)

export const productById = (id: string) => STORE_PRODUCTS.find((p) => p.id === id)

/** Filters products by name/detail (diacritic-insensitive, case-insensitive). */
export function filterCatalogProducts(products: readonly StoreProduct[], query: string): StoreProduct[] {
  const q = normalizeWord(query)
  if (!q) return [...products]
  return products.filter((p) => normalizeWord(p.name).includes(q) || normalizeWord(p.detail).includes(q))
}

/** 32-bit FNV-1a hash turning (room, phase, salt) into an integer seed. */
export function hashSeed(input: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Deterministic Mulberry32 PRNG returning values in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function seededRng(code: string, phase: 'r1' | 'r2' | 'r3', salt: string): () => number {
  return mulberry32(hashSeed(`${code}|${phase}|${salt}`))
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export type ArrivalEvent = {
  id: string
  product: StoreProduct
  atMs: number
}

export type Round1Schedule = {
  phase: 'r1'
  durationMs: number
  arrivalMs: number
  soldOutMs: number
}

export type Round2Schedule = {
  phase: 'r2'
  durationMs: number
  events: ArrivalEvent[]
  nebulaAtMs: number
}

export type Round3Schedule = {
  phase: 'r3'
  durationMs: number
  /** Full catalog (~20) for the subscription UI, shuffled by seed. */
  catalog: StoreProduct[]
  /** The 6 products for map houses (shuffled order); independent of the UI catalog. */
  houseCatalog: StoreProduct[]
  events: ArrivalEvent[]
  nebulaAtMs: number
}

export const R1_ARRIVAL_MIN_MS = 30000
export const R1_ARRIVAL_MAX_MS = 39000
export const R1_SOLD_OUT_MS = 40000

export function buildR1Schedule(code: string, salt: string, durationSec = 60): Round1Schedule {
  const rng = seededRng(code, 'r1', salt)
  const durationMs = Math.max(5000, Math.round(durationSec * 1000))
  const soldOutMs = Math.min(durationMs, R1_SOLD_OUT_MS)
  const maxMs = Math.min(R1_ARRIVAL_MAX_MS, Math.max(0, soldOutMs - 1000))
  const minMs = Math.min(R1_ARRIVAL_MIN_MS, maxMs)
  const arrivalMs = Math.round((minMs + rng() * (maxMs - minMs)) / 100) * 100
  return { phase: 'r1', durationMs, arrivalMs, soldOutMs }
}

export function buildR2Schedule(code: string, salt: string, durationSec = 40): Round2Schedule {
  const rng = seededRng(code, 'r2', salt)
  const durationMs = Math.max(10000, Math.round(durationSec * 1000))
  const pool = R2_PRODUCT_IDS.map((id) => productById(id)!).filter(Boolean)
  const target = pool[0]
  const distractors = shuffle(pool.slice(1), rng)
  // Place Nebula between the 5th and 9th alert (indices 4..8 of 12): several useless alerts before and a few after.
  const nebulaIndex = 4 + Math.floor(rng() * 5)
  const ordered = [...distractors.slice(0, nebulaIndex), target, ...distractors.slice(nebulaIndex)]

  const startMs = durationMs * 0.06
  const endMs = durationMs * 0.86
  const slotMs = (endMs - startMs) / ordered.length

  const events: ArrivalEvent[] = ordered.map((product, i) => {
    const raw = startMs + i * slotMs + rng() * (slotMs * 0.65)
    const atMs = Math.round(raw / 100) * 100
    return { id: `r2-${i}-${product.id}`, product, atMs }
  })

  const nebulaAtMs = events[nebulaIndex].atMs
  return { phase: 'r2', durationMs, events, nebulaAtMs }
}

export function buildR3Schedule(code: string, salt: string, durationSec = 40): Round3Schedule {
  const rng = seededRng(code, 'r3', salt)
  const durationMs = Math.max(10000, Math.round(durationSec * 1000))
  // Houses/arrivals: same 6 products and same RNG draw sequence as before the expanded catalog.
  const pool = R3_ARRIVAL_PRODUCT_IDS.map((id) => productById(id)!).filter(Boolean)
  const houseCatalog = shuffle(pool, rng)

  const target = productById(TARGET_PRODUCT_ID)!
  const others = shuffle(
    pool.filter((p) => p.id !== TARGET_PRODUCT_ID),
    rng,
  )
  // Nebula arrives between the 3rd and 5th product (indices 2..4 of 6), leaving time to choose a subscription.
  const nebulaIndex = 2 + Math.floor(rng() * 3)
  const ordered = [...others.slice(0, nebulaIndex), target, ...others.slice(nebulaIndex)]

  const startMs = durationMs * 0.14
  const endMs = durationMs * 0.84
  const slotMs = (endMs - startMs) / ordered.length

  const events: ArrivalEvent[] = ordered.map((product, i) => {
    const raw = startMs + i * slotMs + rng() * (slotMs * 0.55)
    const atMs = Math.round(raw / 100) * 100
    return { id: `r3-${i}-${product.id}`, product, atMs }
  })

  const nebulaAtMs = events[nebulaIndex].atMs
  // UI catalog (~20): shuffled after arrivals so map timings never shift.
  const catalog = shuffle(STORE_PRODUCTS, rng)
  return { phase: 'r3', durationMs, catalog, houseCatalog, events, nebulaAtMs }
}

export type TimerState = {
  timer_seconds: number | null
  timer_started_at: string | null
  timer_paused_at?: string | null
}

/**
 * Computes how many milliseconds have elapsed in the round, accounting for pause and resume.
 * Freezes while paused and returns 0 while waiting for Start.
 */
export function computeElapsedMs(room: TimerState | null, nowMs: number, baseDurationSec: number): number {
  if (!room || room.timer_seconds === null || !room.timer_started_at) return 0
  const started = Date.parse(room.timer_started_at)
  if (!Number.isFinite(started)) return 0
  const baseMs = Math.max(0, baseDurationSec * 1000)
  const totalMs = Math.max(0, room.timer_seconds * 1000)

  if (room.timer_paused_at) {
    const pausedAt = Date.parse(room.timer_paused_at)
    if (!Number.isFinite(pausedAt)) return 0
    if (pausedAt === started) return 0 // waiting for Start
    const remainingMs = Math.max(0, totalMs - Math.max(0, pausedAt - started))
    return Math.max(0, baseMs - remainingMs)
  }

  const remainingMs = Math.max(0, totalMs - Math.max(0, nowMs - started))
  return Math.max(0, baseMs - remainingMs)
}

/** Stable seed across pause/resume; changes on phase change or timer reset. */
export function roundSeedSalt(room: {
  data?: { seed?: string }
  phase_started_at?: string
  timer_started_at?: string | null
}): string {
  return room.data?.seed || room.phase_started_at || room.timer_started_at || ''
}

type RoundTimingRoom = {
  code: string
  phase: string
  timer_seconds: number | null
  timer_started_at: string | null
  timer_paused_at?: string | null
  phase_started_at?: string
  data?: {
    seed?: string
    arrivalTargetMs?: Partial<Record<RoundStep, number>>
    soldOutTargetMs?: Partial<Record<RoundStep, number>>
  }
}

/** Deterministic timestamp (ms from timer start) when the Nebula console arrives in the round. */
export function targetArrivalMs(code: string, round: RoundStep, salt: string, durationSec?: number): number {
  const sec = durationSec ?? (round === 'r1' ? 60 : 40)
  if (round === 'r1') return buildR1Schedule(code, salt, sec).arrivalMs
  if (round === 'r2') return buildR2Schedule(code, salt, sec).nebulaAtMs
  return buildR3Schedule(code, salt, sec).nebulaAtMs
}

/** Deterministic timestamp (ms from timer start) when the Nebula sells out in R1 (null in R2/R3). */
export function targetSoldOutMs(code: string, round: RoundStep, salt: string, durationSec = 60): number | null {
  if (round !== 'r1') return null
  return buildR1Schedule(code, salt, durationSec).soldOutMs
}

function adjustTargetMs(
  room: RoundTimingRoom,
  scheduleTargetMs: number,
  prevTargetMs: number | undefined,
  newSeconds: number,
  nowMs: number,
  baseDurationSec: number,
): number {
  const elapsedBefore = computeElapsedMs(room, nowMs, baseDurationSec)
  if (elapsedBefore >= scheduleTargetMs || (typeof prevTargetMs === 'number' && prevTargetMs <= 0)) {
    const started = room.timer_started_at ? Date.parse(room.timer_started_at) : Number.NaN
    const refMs = room.timer_paused_at ? Date.parse(room.timer_paused_at) : nowMs
    const rawElapsed = Number.isFinite(started) && Number.isFinite(refMs) ? Math.max(0, refMs - started) : 0
    return Math.max(
      -600000,
      Math.round((typeof prevTargetMs === 'number' ? prevTargetMs : scheduleTargetMs) - rawElapsed),
    )
  }
  if (newSeconds <= 0) return typeof prevTargetMs === 'number' ? prevTargetMs : scheduleTargetMs
  return Math.min(600000, Math.round(scheduleTargetMs + newSeconds * 1000 - baseDurationSec * 1000))
}

/**
 * Recomputes the arrival offset relative to the new timer_started_at when the instructor
 * adjusts the timer without changing the seed (+15 s or End timer) during r1/r2/r3.
 */
export function adjustedTargetArrivalMs(
  room: RoundTimingRoom,
  newSeconds: number,
  nowMs: number,
  baseDurationSec?: number,
): number | null {
  if (room.phase !== 'r1' && room.phase !== 'r2' && room.phase !== 'r3') return null
  const baseSec = baseDurationSec ?? (room.phase === 'r1' ? 60 : 40)
  const salt = roundSeedSalt(room)
  const scheduleArrival = targetArrivalMs(room.code, room.phase, salt, baseSec)
  const prevArrival = room.data?.arrivalTargetMs?.[room.phase]
  return adjustTargetMs(room, scheduleArrival, prevArrival, newSeconds, nowMs, baseSec)
}

/**
 * Recomputes the R1 sold-out offset with the same logic as `adjustedTargetArrivalMs`
 * so the purchase window stays aligned across +15 s, pause, and early finish.
 */
export function adjustedTargetSoldOutMs(
  room: RoundTimingRoom,
  newSeconds: number,
  nowMs: number,
  baseDurationSec = 60,
): number | null {
  if (room.phase !== 'r1') return null
  const salt = roundSeedSalt(room)
  const scheduleSoldOut = buildR1Schedule(room.code, salt, baseDurationSec).soldOutMs
  const prevSoldOut = room.data?.soldOutTargetMs?.r1
  return adjustTargetMs(room, scheduleSoldOut, prevSoldOut, newSeconds, nowMs, baseDurationSec)
}

/* ---------- round metrics ---------- */

export type NamedEntry = { userId: string; name: string; payload: unknown }

const mean = (nums: number[]) => (nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null)

export function summarizeR1(entries: NamedEntry[]) {
  const parsed = entries.map((e) => ({ ...e, ...round1(e.payload) }))
  const visits = parsed.map((p) => p.visits)
  const bought = parsed.filter((p): p is typeof p & { delay_ms: number } => p.delay_ms !== null)
  const soldOut = parsed.filter((p) => p.delay_ms === null && p.sold_out)
  const podium = [...bought]
    .sort((a, b) => a.delay_ms - b.delay_ms || a.visits - b.visits || a.name.localeCompare(b.name, 'en'))
    .slice(0, 3)
    .map(({ userId, name, delay_ms, visits }) => ({ userId, name, delay_ms, visits }))

  return {
    total: parsed.length,
    boughtCount: bought.length,
    notBoughtCount: parsed.length - bought.length,
    lateCount: soldOut.length,
    meanVisits: mean(visits),
    maxVisits: visits.length ? Math.max(...visits) : null,
    totalVisits: visits.reduce((a, b) => a + b, 0),
    meanDelayMs: mean(bought.map((b) => b.delay_ms)),
    podium: podium,
  }
}

export function summarizeR2(entries: NamedEntry[]) {
  const parsed = entries.map((e) => ({ ...e, ...round2(e.payload) }))
  const wasted = parsed.map((p) => p.wasted)
  const boughtRight = parsed.filter((p): p is typeof p & { delay_ms: number } => p.correct && p.delay_ms !== null)
  const boughtWrong = parsed.filter((p) => !p.correct && p.bought)
  const notBought = parsed.filter((p) => !p.correct && !p.bought)

  return {
    total: parsed.length,
    boughtRightCount: boughtRight.length,
    boughtWrongCount: boughtWrong.length,
    notBoughtCount: notBought.length,
    meanWasted: mean(wasted),
    totalWasted: wasted.reduce((a, b) => a + b, 0),
    meanDelayMs: mean(boughtRight.map((b) => b.delay_ms)),
  }
}

export function summarizeR3(entries: NamedEntry[]) {
  const parsed = entries.map((e) => ({ ...e, ...round3(e.payload) }))
  const subscribedNebula = parsed.filter((p) => p.subscribed === TARGET_PRODUCT_ID)
  const bought = parsed.filter(
    (p): p is typeof p & { delay_ms: number } => p.subscribed === TARGET_PRODUCT_ID && p.delay_ms !== null,
  )
  const subscribedOther = parsed.filter((p) => p.subscribed !== '' && p.subscribed !== TARGET_PRODUCT_ID)

  return {
    total: parsed.length,
    subscribedNebulaCount: subscribedNebula.length,
    subscribedOtherCount: subscribedOther.length,
    boughtCount: bought.length,
    notBoughtCount: parsed.length - bought.length,
    meanVisits: parsed.length ? 0 : null,
    meanWasted: parsed.length ? subscribedOther.length / parsed.length : null,
    meanDelayMs: mean(bought.map((b) => b.delay_ms)),
  }
}

export const formatDelay = (ms: number | null) => (ms === null ? '—' : `${(Math.round(ms / 100) / 10).toFixed(1)} s`)

export const formatAvg = (n: number | null) => (n === null ? '—' : Number.isInteger(n) ? String(n) : n.toFixed(1))

export const pct = (ratio: number) => `${Math.round(ratio * 100)}%`

/* ---------- game scoring (rounds 1–3) ---------- */

/**
 * Scoring rules for the "Arrived?" game (per round, floor 0):
 * - Buying the target product (Nebula): +100 points.
 * - Speed bonus: up to +50 points, decreasing linearly with delay (0 s → +50; >=10 s → 0).
 * - Round 1: -5 per wasted visit. In the `r1` payload, `visits` counts only trips to the store *before*
 *   the Nebula arrives (the trip where the student buys does not increment `visits`, per `StudentView.tsx`),
 *   so each unit of `visits` equals 1 wasted trip.
 * - Round 2: -5 per useless alert; wrong purchase: 0 purchase points and -20 (clamped at 0/round).
 * - No purchase (or subscribing to another product in R3): 0 points.
 * - Minimum score per round: 0.
 */
export type RoundStep = 'r1' | 'r2' | 'r3'

const ROUND_ORDER: readonly RoundStep[] = ['r1', 'r2', 'r3']

export function speedBonus(delayMs: number): number {
  const clamped = Math.max(0, delayMs)
  if (clamped >= 10000) return 0
  return Math.round(50 * (1 - clamped / 10000))
}

export function scoreR1(payload: unknown): number {
  const d = round1(payload)
  if (d.delay_ms === null) return 0
  return Math.max(0, 100 + speedBonus(d.delay_ms) - 5 * d.visits)
}

export function scoreR2(payload: unknown): number {
  const d = round2(payload)
  if (d.correct && d.delay_ms !== null) {
    return Math.max(0, 100 + speedBonus(d.delay_ms) - 5 * d.wasted)
  }
  if (d.bought) {
    // Wrong purchase: 0 purchase points and -20 (plus -5 per useless alert), clamped at 0 per round.
    return Math.max(0, -20 - 5 * d.wasted)
  }
  return 0
}

export function scoreR3(payload: unknown): number {
  const d = round3(payload)
  if (d.subscribed !== TARGET_PRODUCT_ID || d.delay_ms === null) return 0
  return Math.max(0, 100 + speedBonus(d.delay_ms))
}

export type StudentGameScore = {
  r1: number | null
  r2: number | null
  r3: number | null
  total: number
}

export function scoreStudentGame(
  rows: readonly { step: string; payload: unknown }[],
  upTo: RoundStep = 'r3',
): StudentGameScore {
  const maxIdx = ROUND_ORDER.indexOf(upTo)
  const allowed = new Set<string>(ROUND_ORDER.slice(0, maxIdx + 1))
  let r1: number | null = null
  let r2: number | null = null
  let r3: number | null = null

  for (const row of rows) {
    if (!allowed.has(row.step)) continue
    if (row.step === 'r1') r1 = scoreR1(row.payload)
    else if (row.step === 'r2') r2 = scoreR2(row.payload)
    else if (row.step === 'r3') r3 = scoreR3(row.payload)
  }

  return { r1, r2, r3, total: (r1 ?? 0) + (r2 ?? 0) + (r3 ?? 0) }
}

export type LeaderboardEntry = {
  userId: string
  name: string
  r1: number | null
  r2: number | null
  r3: number | null
  total: number
}

export function buildLeaderboard(
  rows: readonly { user_id: string; step: string; payload: unknown }[],
  names: ReadonlyMap<string, string>,
  upTo: RoundStep = 'r3',
): LeaderboardEntry[] {
  const maxIdx = ROUND_ORDER.indexOf(upTo)
  const allowed = new Set<string>(ROUND_ORDER.slice(0, maxIdx + 1))
  const byUser = new Map<string, { step: string; payload: unknown }[]>()

  for (const row of rows) {
    if (!allowed.has(row.step)) continue
    const list = byUser.get(row.user_id)
    if (list) list.push(row)
    else byUser.set(row.user_id, [row])
  }

  const entries: LeaderboardEntry[] = []
  for (const [userId, userRows] of byUser) {
    const sc = scoreStudentGame(userRows, upTo)
    entries.push({
      userId,
      name: names.get(userId) ?? translate('common:customer_fallback'),
      ...sc,
    })
  }

  return entries.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'en'))
}

/* ---------- round 1 trade-off (polling) ---------- */

type R1TradeoffGroup = {
  count: number
  meanVisits: number
  meanDelayMs: number
}

export type R1Tradeoff =
  | {
      hasData: false
      summary: string
    }
  | {
      hasData: true
      medianVisits: number
      moreVisits: R1TradeoffGroup
      fewerVisits: R1TradeoffGroup
      moreVisitsFaster: boolean
      summary: string
    }

export function analyzeR1Tradeoff(entries: NamedEntry[]): R1Tradeoff {
  const parsed = entries.map((e) => round1(e.payload))
  const bought = parsed
    .filter((p): p is ReturnType<typeof round1> & { delay_ms: number } => p.delay_ms !== null)
    .sort((a, b) => a.visits - b.visits)

  if (bought.length < 2 || bought[0].visits === bought[bought.length - 1].visits) {
    return { hasData: false, summary: translate('game:tradeoff_generic') }
  }

  const mid = Math.floor(bought.length / 2)
  const medianVisits = bought.length % 2 === 1 ? bought[mid].visits : (bought[mid - 1].visits + bought[mid].visits) / 2

  let low = bought.filter((b) => b.visits <= medianVisits)
  let high = bought.filter((b) => b.visits > medianVisits)
  if (high.length === 0) {
    low = bought.filter((b) => b.visits < medianVisits)
    high = bought.filter((b) => b.visits >= medianVisits)
  }

  const moreVisits: R1TradeoffGroup = {
    count: high.length,
    meanVisits: mean(high.map((b) => b.visits))!,
    meanDelayMs: mean(high.map((b) => b.delay_ms))!,
  }
  const fewerVisits: R1TradeoffGroup = {
    count: low.length,
    meanVisits: mean(low.map((b) => b.visits))!,
    meanDelayMs: mean(low.map((b) => b.delay_ms))!,
  }
  const moreVisitsFaster = moreVisits.meanDelayMs < fewerVisits.meanDelayMs
  const soldOutCount = parsed.filter((p) => p.delay_ms === null && p.sold_out).length
  const soldOutNote = soldOutCount > 0 ? translate('game:tradeoff_sold_out', { count: soldOutCount }) : ''

  const summary = translate(moreVisitsFaster ? 'game:tradeoff_faster' : 'game:tradeoff_slower', {
    moreVisits: formatAvg(moreVisits.meanVisits),
    moreDelay: formatDelay(moreVisits.meanDelayMs),
    fewerVisits: formatAvg(fewerVisits.meanVisits),
    fewerDelay: formatDelay(fewerVisits.meanDelayMs),
    soldOutNote,
  })

  return {
    hasData: true,
    medianVisits,
    moreVisits,
    fewerVisits,
    moreVisitsFaster,
    summary,
  }
}
