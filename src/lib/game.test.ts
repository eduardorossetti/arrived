import { describe, expect, it } from 'vitest'

import {
  adjustedTargetArrivalMs,
  adjustedTargetSoldOutMs,
  analyzeR1Tradeoff,
  buildLeaderboard,
  buildR1Schedule,
  buildR2Schedule,
  buildR3Schedule,
  computeElapsedMs,
  filterCatalogProducts,
  formatAvg,
  formatDelay,
  hashSeed,
  mulberry32,
  R2_PRODUCT_IDS,
  R3_ARRIVAL_PRODUCT_IDS,
  R3_PRODUCT_IDS,
  roundSeedSalt,
  STORE_PRODUCTS,
  scoreR1,
  scoreR2,
  scoreR3,
  scoreStudentGame,
  speedBonus,
  summarizeR1,
  summarizeR2,
  summarizeR3,
  TARGET_PRODUCT_ID,
  targetArrivalMs,
  targetSoldOutMs,
} from './game'

describe('PRNG and deterministic schedule', () => {
  it('produces the same sequence for the same seed and different sequences for different seeds', () => {
    const a = mulberry32(hashSeed('ABCDE|r1|2026-12-03T10:00:00Z'))
    const b = mulberry32(hashSeed('ABCDE|r1|2026-12-03T10:00:00Z'))
    const c = mulberry32(hashSeed('XYZ99|r1|2026-12-03T10:00:00Z'))
    const seqA = Array.from({ length: 8 }, () => a())
    const seqB = Array.from({ length: 8 }, () => b())
    const seqC = Array.from({ length: 8 }, () => c())
    expect(seqA).toEqual(seqB)
    expect(seqA).not.toEqual(seqC)
    expect(seqA.every((n) => n >= 0 && n < 1)).toBe(true)
  })

  it('r1 draws a deterministic arrival between 30,000 and 40,000 ms and sells out at 40,000 ms', () => {
    const s1 = buildR1Schedule('SAL01', '2026-12-03T10:00:00Z', 60)
    const s2 = buildR1Schedule('SAL01', '2026-12-03T10:00:00Z', 60)
    expect(s1).toEqual(s2)
    expect(s1.durationMs).toBe(60000)
    expect(s1.soldOutMs).toBe(40000)
    for (let i = 0; i < 200; i++) {
      const s = buildR1Schedule(`S${i}`, `salt-${i}`, 60)
      expect(s.arrivalMs).toBeGreaterThanOrEqual(30000)
      expect(s.arrivalMs).toBeLessThanOrEqual(40000)
      expect(s.arrivalMs % 100).toBe(0)
      expect(s.soldOutMs).toBe(40000)
      expect(s.arrivalMs).toBeLessThan(s.soldOutMs)
    }
  })

  it('r2 generates 12 ordered alerts with exactly one Nebula and several useless ones before it', () => {
    const s1 = buildR2Schedule('SAL01', '2026-12-03T10:05:00Z', 40)
    const s2 = buildR2Schedule('SAL01', '2026-12-03T10:05:00Z', 40)
    expect(s1).toEqual(s2)
    expect(R2_PRODUCT_IDS).toHaveLength(12)
    expect(s1.events).toHaveLength(R2_PRODUCT_IDS.length)
    const targets = s1.events.filter((e) => e.product.id === TARGET_PRODUCT_ID)
    expect(targets).toHaveLength(1)
    expect(targets[0].atMs).toBe(s1.nebulaAtMs)
    const nebulaIdx = s1.events.findIndex((e) => e.product.target)
    expect(nebulaIdx).toBeGreaterThanOrEqual(4)
    expect(nebulaIdx).toBeLessThanOrEqual(8)
    for (let i = 1; i < s1.events.length; i++) {
      expect(s1.events[i].atMs).toBeGreaterThan(s1.events[i - 1].atMs)
    }
  })

  it('r2 stays identical for the same seed even with the expanded store catalog', () => {
    expect(STORE_PRODUCTS.length).toBeGreaterThan(R2_PRODUCT_IDS.length)
    const s1 = buildR2Schedule('SAL01', '2026-12-03T10:05:00Z', 40)
    expect(s1.nebulaAtMs).toBe(21800)
    expect(s1.events.map((e) => ({ id: e.id, pid: e.product.id, atMs: e.atMs }))).toEqual([
      { id: 'r2-0-quasar', pid: 'quasar', atMs: 3900 },
      { id: 'r2-1-halo', pid: 'halo', atMs: 5400 },
      { id: 'r2-2-prisma', pid: 'prisma', atMs: 7800 },
      { id: 'r2-3-echo', pid: 'echo', atMs: 10700 },
      { id: 'r2-4-comet', pid: 'comet', atMs: 13600 },
      { id: 'r2-5-aurora', pid: 'aurora', atMs: 15800 },
      { id: 'r2-6-cosmo', pid: 'cosmo', atMs: 19200 },
      { id: 'r2-7-nebula', pid: 'nebula', atMs: 21800 },
      { id: 'r2-8-pulse', pid: 'pulse', atMs: 23800 },
      { id: 'r2-9-orbit', pid: 'orbit', atMs: 27600 },
      { id: 'r2-10-vertex', pid: 'vertex', atMs: 29200 },
      { id: 'r2-11-star', pid: 'star', atMs: 31800 },
    ])
    const s2 = buildR2Schedule('XYZ99', 'seed-fixed', 40)
    expect(s2.nebulaAtMs).toBe(21500)
    expect(s2.events.map((e) => e.product.id)).toEqual([
      'comet',
      'orbit',
      'cosmo',
      'echo',
      'vertex',
      'aurora',
      'halo',
      'nebula',
      'quasar',
      'prisma',
      'pulse',
      'star',
    ])
  })

  it('r3 builds a shuffled 20-product catalog and 6 house arrivals including Nebula', () => {
    const s1 = buildR3Schedule('SAL01', '2026-12-03T10:10:00Z', 40)
    const s2 = buildR3Schedule('SAL01', '2026-12-03T10:10:00Z', 40)
    expect(s1).toEqual(s2)
    expect(STORE_PRODUCTS).toHaveLength(20)
    expect(R3_PRODUCT_IDS).toHaveLength(20)
    expect(R3_ARRIVAL_PRODUCT_IDS).toHaveLength(6)
    expect(s1.catalog).toHaveLength(20)
    expect(s1.houseCatalog).toHaveLength(6)
    expect(s1.events).toHaveLength(6)
    expect(s1.catalog.some((p) => p.id === TARGET_PRODUCT_ID)).toBe(true)
    expect(new Set(s1.catalog.map((p) => p.id)).size).toBe(20)
    const tops = Array.from({ length: 40 }, (_, i) => buildR3Schedule(`S${i}`, `salt-r3-${i}`, 40).catalog[0].id)
    expect(tops.some((id) => id !== TARGET_PRODUCT_ID)).toBe(true)
    expect(new Set(tops).size).toBeGreaterThan(1)
    expect(s1.houseCatalog.map((p) => p.id).sort()).toEqual([...R3_ARRIVAL_PRODUCT_IDS].sort())
    expect(s1.events.map((e) => e.product.id).sort()).toEqual([...R3_ARRIVAL_PRODUCT_IDS].sort())
    const nebula = s1.events.find((e) => e.product.id === TARGET_PRODUCT_ID)!
    expect(nebula.atMs).toBe(s1.nebulaAtMs)
    expect(nebula.atMs).toBeGreaterThan(5000)
    expect(nebula.atMs).toBeLessThan(35000)
    // R3 arrivals stay stable for the same seed (house RNG runs before UI catalog)
    expect(s1.events.map((e) => ({ id: e.id, pid: e.product.id, atMs: e.atMs }))).toEqual([
      { id: 'r3-0-aurora', pid: 'aurora', atMs: 7700 },
      { id: 'r3-1-orbit', pid: 'orbit', atMs: 11400 },
      { id: 'r3-2-prisma', pid: 'prisma', atMs: 16200 },
      { id: 'r3-3-nebula', pid: 'nebula', atMs: 21400 },
      { id: 'r3-4-halo', pid: 'halo', atMs: 25000 },
      { id: 'r3-5-star', pid: 'star', atMs: 31200 },
    ])
  })

  it('filters catalog by name/detail ignoring diacritics and case', () => {
    const hit = filterCatalogProducts(STORE_PRODUCTS, 'NEBULA')
    expect(hit.map((p) => p.id)).toEqual(['nebula'])
    expect(filterCatalogProducts(STORE_PRODUCTS, 'orbit').some((p) => p.id === 'orbit')).toBe(true)
    expect(filterCatalogProducts(STORE_PRODUCTS, 'ssd').some((p) => p.id === 'nimbus')).toBe(true)
    expect(filterCatalogProducts(STORE_PRODUCTS, '')).toHaveLength(STORE_PRODUCTS.length)
  })
})

describe('round clock with pause and resume', () => {
  it('freezes while waiting to start or paused and advances while running', () => {
    const start = '2026-12-03T10:00:00.000Z'
    const startMs = Date.parse(start)
    // Waiting for Start (timer_paused_at === timer_started_at)
    expect(
      computeElapsedMs({ timer_seconds: 40, timer_started_at: start, timer_paused_at: start }, startMs + 9000, 40),
    ).toBe(0)
    // Running after 12.5 s
    expect(
      computeElapsedMs({ timer_seconds: 40, timer_started_at: start, timer_paused_at: null }, startMs + 12500, 40),
    ).toBe(12500)
    // Paused at 12.5 s — even 20 s later it stays at 12.5 s
    const pausedAt = new Date(startMs + 12500).toISOString()
    expect(
      computeElapsedMs({ timer_seconds: 40, timer_started_at: start, timer_paused_at: pausedAt }, startMs + 32500, 40),
    ).toBe(12500)
    // Resumed: server shifted timer_started_at by +20 s
    const resumedStart = new Date(startMs + 20000).toISOString()
    expect(
      computeElapsedMs(
        { timer_seconds: 40, timer_started_at: resumedStart, timer_paused_at: null },
        startMs + 35000,
        40,
      ),
    ).toBe(15000)
  })

  it('uses data.seed when present and falls back to phase_started_at without changing on pause', () => {
    expect(roundSeedSalt({ data: { seed: 'S1' }, phase_started_at: 'P1', timer_started_at: 'T1' })).toBe('S1')
    expect(roundSeedSalt({ data: {}, phase_started_at: 'P1', timer_started_at: 'T2' })).toBe('P1')
    expect(roundSeedSalt({ timer_started_at: 'T3' })).toBe('T3')
  })

  it('returns target arrival/sold-out timestamps and adjusts on timer changes (+15 s / pause / end)', () => {
    const salt = '2026-12-03T10:00:00.000Z'
    const r1Arrival = targetArrivalMs('SAL01', 'r1', salt, 60)
    const r1SoldOut = targetSoldOutMs('SAL01', 'r1', salt, 60)
    const r2Arrival = targetArrivalMs('SAL01', 'r2', salt, 40)
    const r3Arrival = targetArrivalMs('SAL01', 'r3', salt, 40)
    expect(r1Arrival).toBe(buildR1Schedule('SAL01', salt, 60).arrivalMs)
    expect(r1SoldOut).toBe(40000)
    expect(targetSoldOutMs('SAL01', 'r2', salt, 40)).toBeNull()
    expect(r2Arrival).toBe(buildR2Schedule('SAL01', salt, 40).nebulaAtMs)
    expect(r3Arrival).toBe(buildR3Schedule('SAL01', salt, 40).nebulaAtMs)

    const startMs = Date.parse(salt)
    const room = {
      code: 'SAL01',
      phase: 'r1',
      timer_seconds: 60,
      timer_started_at: salt,
      timer_paused_at: null,
      data: { seed: salt, arrivalTargetMs: { r1: r1Arrival }, soldOutTargetMs: { r1: 40000 } },
    }
    // +15 s before arrival (at 5 s: remaining=55 -> newSeconds=70): arrival and sold-out shift together (+10 s)
    expect(adjustedTargetArrivalMs(room, 70, startMs + 5000, 60)).toBe(r1Arrival + 10000)
    expect(adjustedTargetSoldOutMs(room, 70, startMs + 5000, 60)).toBe(50000)
    // Paused at 10 s (remaining=50 -> newSeconds=65): shifts +5 s for arrival and sold-out
    const pausedRoom = {
      ...room,
      timer_paused_at: new Date(startMs + 10000).toISOString(),
    }
    expect(adjustedTargetArrivalMs(pausedRoom, 65, startMs + 25000, 60)).toBe(r1Arrival + 5000)
    expect(adjustedTargetSoldOutMs(pausedRoom, 65, startMs + 25000, 60)).toBe(45000)
    // +15 s between arrival and sold-out (at 39.5 s: remaining=20.5 -> newSeconds=36):
    // arrival already happened (negative), sold-out is still in the future (+16 s from new start)
    expect(adjustedTargetArrivalMs(room, 36, startMs + 39500, 60)).toBe(r1Arrival - 39500)
    expect(adjustedTargetSoldOutMs(room, 36, startMs + 39500, 60)).toBe(40000 + 36000 - 60000)
    // +15 s after sold-out (at 45 s: remaining=15 -> newSeconds=30): both negative (already happened)
    expect(adjustedTargetArrivalMs(room, 30, startMs + 45000, 60)).toBe(r1Arrival - 45000)
    expect(adjustedTargetSoldOutMs(room, 30, startMs + 45000, 60)).toBe(40000 - 45000)
    // Ending timer before arrival keeps arrival and sold-out positive (prevents invalid purchase)
    expect(adjustedTargetArrivalMs(room, 0, startMs + 5000, 60)).toBe(r1Arrival)
    expect(adjustedTargetSoldOutMs(room, 0, startMs + 5000, 60)).toBe(40000)
    // Phase outside r1/r2/r3 returns null
    expect(adjustedTargetArrivalMs({ ...room, phase: 'e1' }, 75, startMs + 5000, 60)).toBeNull()
    expect(adjustedTargetSoldOutMs({ ...room, phase: 'r2' }, 55, startMs + 5000, 40)).toBeNull()
  })
})

describe('game metrics', () => {
  it('computes averages, max, podium, sold-out, and absences in Round 1', () => {
    const s = summarizeR1([
      { userId: 'u1', name: 'Ana', payload: { visits: 8, delay_ms: 1500 } },
      { userId: 'u2', name: 'Bia', payload: { visits: 12, delay_ms: 900 } },
      { userId: 'u3', name: 'Caio', payload: { visits: 4, delay_ms: 2100 } },
      { userId: 'u4', name: 'Duda', payload: { visits: 16, delay_ms: null, sold_out: true } },
      { userId: 'u5', name: 'Eva', payload: { visits: 0, delay_ms: null } },
    ])
    expect(s.total).toBe(5)
    expect(s.boughtCount).toBe(3)
    expect(s.notBoughtCount).toBe(2)
    expect(s.lateCount).toBe(1)
    expect(s.meanVisits).toBe(8)
    expect(s.maxVisits).toBe(16)
    expect(s.totalVisits).toBe(40)
    expect(s.meanDelayMs).toBe(1500)
    expect(s.podium.map((p) => p.name)).toEqual(['Bia', 'Ana', 'Caio'])
  })

  it('separates correct purchases, wrong purchases, and non-purchases in Round 2', () => {
    const s = summarizeR2([
      { userId: 'u1', name: 'Ana', payload: { wasted: 6, delay_ms: 1200, correct: true, bought: true } },
      { userId: 'u2', name: 'Bia', payload: { wasted: 3, delay_ms: null, correct: false, bought: true } },
      { userId: 'u3', name: 'Caio', payload: { wasted: 11, delay_ms: null, correct: false, bought: false } },
      { userId: 'u4', name: 'Duda', payload: { wasted: 8, delay_ms: 800, correct: true } },
    ])
    expect(s.boughtRightCount).toBe(2)
    expect(s.boughtWrongCount).toBe(1)
    expect(s.notBoughtCount).toBe(1)
    expect(s.meanWasted).toBe(7)
    expect(s.meanDelayMs).toBe(1000)
  })

  it('summarizes subscriptions, delays, and noise in Round 3', () => {
    const s = summarizeR3([
      { userId: 'u1', name: 'Ana', payload: { subscribed: 'nebula', delay_ms: 600 } },
      { userId: 'u2', name: 'Bia', payload: { subscribed: 'nebula', delay_ms: 1000 } },
      { userId: 'u3', name: 'Caio', payload: { subscribed: 'prisma', delay_ms: null } },
    ])
    expect(s.subscribedNebulaCount).toBe(2)
    expect(s.subscribedOtherCount).toBe(1)
    expect(s.boughtCount).toBe(2)
    expect(s.notBoughtCount).toBe(1)
    expect(s.meanVisits).toBe(0)
    expect(s.meanDelayMs).toBe(800)
    expect(formatDelay(850)).toBe('0.9 s')
    expect(formatDelay(null)).toBe('—')
    expect(formatAvg(3.5)).toBe('3.5')
    expect(formatAvg(4)).toBe('4')
  })
})

describe('game scoring and cumulative leaderboard', () => {
  it('computes linear speed bonus (0 s → 50, 5 s → 25, >=10 s → 0)', () => {
    expect(speedBonus(0)).toBe(50)
    expect(speedBonus(2000)).toBe(40)
    expect(speedBonus(5000)).toBe(25)
    expect(speedBonus(10000)).toBe(0)
    expect(speedBonus(18000)).toBe(0)
  })

  it('scores Round 1 with correct purchase, speed bonus, -5 per wasted visit, floor 0', () => {
    // 0 wasted visits, 0 ms delay: 100 + 50 - 0 = 150
    expect(scoreR1({ visits: 0, delay_ms: 0 })).toBe(150)
    // 4 wasted visits, 2 s delay: 100 + 40 - 20 = 120
    expect(scoreR1({ visits: 4, delay_ms: 2000 })).toBe(120)
    // 10 s+ delay: 0 bonus; 6 wasted visits: 100 + 0 - 30 = 70
    expect(scoreR1({ visits: 6, delay_ms: 12000 })).toBe(70)
    // Many wasted visits never go negative (floor 0)
    expect(scoreR1({ visits: 40, delay_ms: 8000 })).toBe(0)
    // No purchase: 0
    expect(scoreR1({ visits: 8, delay_ms: null })).toBe(0)
  })

  it('scores Round 2 with -5 per useless alert, wrong purchase (0 and -20 → floor 0), and no purchase (0)', () => {
    // Correct purchase, 6 useless alerts, 2 s delay: 100 + 40 - 30 = 110
    expect(scoreR2({ wasted: 6, delay_ms: 2000, correct: true, bought: true })).toBe(110)
    // Many useless alerts with high delay: 100 + 0 - 110 → clamped at 0
    expect(scoreR2({ wasted: 22, delay_ms: 15000, correct: true, bought: true })).toBe(0)
    // Wrong purchase: 0 purchase points and -20 (plus -5/useless), clamped at 0 per round
    expect(scoreR2({ wasted: 3, delay_ms: null, correct: false, bought: true })).toBe(0)
    expect(scoreR2({ wasted: 0, delay_ms: null, correct: false, bought: true })).toBe(0)
    // No purchase: 0
    expect(scoreR2({ wasted: 11, delay_ms: null, correct: false, bought: false })).toBe(0)
  })

  it('scores Round 3 only when subscribed to Nebula and bought', () => {
    // Subscribed to Nebula and bought in 1 s: 100 + 45 = 145
    expect(scoreR3({ subscribed: 'nebula', delay_ms: 1000 })).toBe(145)
    // Subscribed to Nebula and bought at >=10 s: 100
    expect(scoreR3({ subscribed: 'nebula', delay_ms: 10500 })).toBe(100)
    // Subscribed to Nebula but did not buy: 0
    expect(scoreR3({ subscribed: 'nebula', delay_ms: null })).toBe(0)
    // Subscribed to another product: 0
    expect(scoreR3({ subscribed: 'prisma', delay_ms: 500 })).toBe(0)
    expect(scoreR3({ subscribed: '', delay_ms: null })).toBe(0)
  })

  it('computes individual cumulative score and respects upTo cutoff', () => {
    const rows = [
      { step: 'r1', payload: { visits: 4, delay_ms: 2000 } }, // 120
      { step: 'r2', payload: { wasted: 6, delay_ms: 2000, correct: true, bought: true } }, // 110
      { step: 'r3', payload: { subscribed: 'nebula', delay_ms: 1000 } }, // 145
    ]
    expect(scoreStudentGame(rows, 'r1')).toEqual({ r1: 120, r2: null, r3: null, total: 120 })
    expect(scoreStudentGame(rows, 'r2')).toEqual({ r1: 120, r2: 110, r3: null, total: 230 })
    expect(scoreStudentGame(rows, 'r3')).toEqual({ r1: 120, r2: 110, r3: 145, total: 375 })
    expect(scoreStudentGame([], 'r3')).toEqual({ r1: null, r2: null, r3: null, total: 0 })
  })

  it('sorts class leaderboard by descending total and name tie-breaker', () => {
    const names = new Map([
      ['u1', 'Ana'],
      ['u2', 'Bia'],
      ['u3', 'Caio'],
      ['u4', 'Duda'],
    ])
    const rows = [
      { user_id: 'u1', step: 'r1', payload: { visits: 4, delay_ms: 2000 } }, // 120
      { user_id: 'u1', step: 'r2', payload: { wasted: 6, delay_ms: 2000, correct: true, bought: true } }, // 110
      { user_id: 'u1', step: 'r3', payload: { subscribed: 'nebula', delay_ms: 1000 } }, // 145 -> 375
      { user_id: 'u2', step: 'r1', payload: { visits: 2, delay_ms: 0 } }, // 140
      { user_id: 'u2', step: 'r2', payload: { wasted: 4, delay_ms: 0, correct: true, bought: true } }, // 130
      { user_id: 'u2', step: 'r3', payload: { subscribed: 'nebula', delay_ms: 0 } }, // 150 -> 420
      { user_id: 'u3', step: 'r1', payload: { visits: 10, delay_ms: null } }, // 0
      { user_id: 'u3', step: 'r2', payload: { wasted: 5, delay_ms: null, correct: false, bought: true } }, // 0
      { user_id: 'u3', step: 'r3', payload: { subscribed: 'nebula', delay_ms: 10000 } }, // 100 -> 100
      // u4 ties with u3 on total (100)
      { user_id: 'u4', step: 'r3', payload: { subscribed: 'nebula', delay_ms: 10000 } }, // 100 -> 100
    ]

    const boardR1 = buildLeaderboard(rows, names, 'r1')
    expect(boardR1.map((b) => [b.name, b.total])).toEqual([
      ['Bia', 140],
      ['Ana', 120],
      ['Caio', 0],
    ])

    const boardFinal = buildLeaderboard(rows, names, 'r3')
    expect(boardFinal.map((b) => [b.name, b.r1, b.r2, b.r3, b.total])).toEqual([
      ['Bia', 140, 130, 150, 420],
      ['Ana', 120, 110, 145, 375],
      ['Caio', 0, 0, 100, 100],
      ['Duda', null, null, 100, 100],
    ])
  })
})

describe('Round 1 trade-off (polling)', () => {
  it('returns generic sentence when there are fewer than 2 buyers', () => {
    const empty = analyzeR1Tradeoff([])
    expect(empty.hasData).toBe(false)
    expect(empty.summary.toLowerCase()).toContain('visit')
    expect(empty.summary.toLowerCase()).toContain('sold out')

    const oneBuyer = analyzeR1Tradeoff([
      { userId: 'u1', name: 'Ana', payload: { visits: 6, delay_ms: 1200 } },
      { userId: 'u2', name: 'Bia', payload: { visits: 10, delay_ms: null } },
    ])
    expect(oneBuyer.hasData).toBe(false)
  })

  it('returns generic sentence when all buyers made the same number of visits', () => {
    const tied = analyzeR1Tradeoff([
      { userId: 'u1', name: 'Ana', payload: { visits: 5, delay_ms: 1000 } },
      { userId: 'u2', name: 'Bia', payload: { visits: 5, delay_ms: 2500 } },
    ])
    expect(tied.hasData).toBe(false)
  })

  it('compares high and low visit groups around the median using real data', () => {
    const result = analyzeR1Tradeoff([
      { userId: 'u1', name: 'Ana', payload: { visits: 2, delay_ms: 3400 } },
      { userId: 'u2', name: 'Bia', payload: { visits: 4, delay_ms: 2600 } },
      { userId: 'u3', name: 'Caio', payload: { visits: 10, delay_ms: 1000 } },
      { userId: 'u4', name: 'Duda', payload: { visits: 14, delay_ms: 600 } },
      { userId: 'u5', name: 'Eva', payload: { visits: 20, delay_ms: null } }, // ignored (did not buy)
    ])
    expect(result.hasData).toBe(true)
    if (!result.hasData) return
    expect(result.medianVisits).toBe(7)
    expect(result.fewerVisits).toEqual({ count: 2, meanVisits: 3, meanDelayMs: 3000 })
    expect(result.moreVisits).toEqual({ count: 2, meanVisits: 12, meanDelayMs: 800 })
    expect(result.moreVisitsFaster).toBe(true)
    expect(result.summary).toContain('12')
    expect(result.summary).toContain('0.8 s')
    expect(result.summary).toContain('3')
    expect(result.summary).toContain('3.0 s')
  })

  it('handles median tied at the maximum (e.g. [4, 10, 10]) without an empty group', () => {
    const result = analyzeR1Tradeoff([
      { userId: 'u1', name: 'Ana', payload: { visits: 4, delay_ms: 2800 } },
      { userId: 'u2', name: 'Bia', payload: { visits: 10, delay_ms: 900 } },
      { userId: 'u3', name: 'Caio', payload: { visits: 10, delay_ms: 1100 } },
    ])
    expect(result.hasData).toBe(true)
    if (!result.hasData) return
    expect(result.fewerVisits).toEqual({ count: 1, meanVisits: 4, meanDelayMs: 2800 })
    expect(result.moreVisits).toEqual({ count: 2, meanVisits: 10, meanDelayMs: 1000 })
    expect(result.moreVisitsFaster).toBe(true)
  })

  it('reports real data honestly when low-visit buyers got lucky and bought faster', () => {
    const result = analyzeR1Tradeoff([
      { userId: 'u1', name: 'Ana', payload: { visits: 1, delay_ms: 400 } },
      { userId: 'u2', name: 'Bia', payload: { visits: 9, delay_ms: 1800 } },
    ])
    expect(result.hasData).toBe(true)
    if (!result.hasData) return
    expect(result.moreVisitsFaster).toBe(false)
    expect(result.summary).toContain('9')
    expect(result.summary).toContain('1.8 s')
    expect(result.summary).toContain('0.4 s')
  })
})
