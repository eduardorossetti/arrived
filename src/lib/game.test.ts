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

describe('PRNG e roteiro determinístico', () => {
  it('produz a mesma sequência para mesma semente e sequências distintas para sementes diferentes', () => {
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

  it('r1 sorteia chegada determinística entre 30 000 e 40 000 ms e esgota em 40 000 ms', () => {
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

  it('r2 gera 12 avisos ordenados com exatamente um Nébula e vários inúteis antes', () => {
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

  it('r2 permanece idêntica para a mesma semente mesmo com catálogo da loja ampliado', () => {
    expect(STORE_PRODUCTS.length).toBeGreaterThan(R2_PRODUCT_IDS.length)
    const s1 = buildR2Schedule('SAL01', '2026-12-03T10:05:00Z', 40)
    expect(s1.nebulaAtMs).toBe(21800)
    expect(s1.events.map((e) => ({ id: e.id, pid: e.product.id, atMs: e.atMs }))).toEqual([
      { id: 'r2-0-quasar', pid: 'quasar', atMs: 3900 },
      { id: 'r2-1-halo', pid: 'halo', atMs: 5400 },
      { id: 'r2-2-prisma', pid: 'prisma', atMs: 7800 },
      { id: 'r2-3-eco', pid: 'eco', atMs: 10700 },
      { id: 'r2-4-cometa', pid: 'cometa', atMs: 13600 },
      { id: 'r2-5-aurora', pid: 'aurora', atMs: 15800 },
      { id: 'r2-6-cosmo', pid: 'cosmo', atMs: 19200 },
      { id: 'r2-7-nebula', pid: 'nebula', atMs: 21800 },
      { id: 'r2-8-pulso', pid: 'pulso', atMs: 23800 },
      { id: 'r2-9-orbita', pid: 'orbita', atMs: 27600 },
      { id: 'r2-10-vertice', pid: 'vertice', atMs: 29200 },
      { id: 'r2-11-estrela', pid: 'estrela', atMs: 31800 },
    ])
    const s2 = buildR2Schedule('XYZ99', 'seed-fixed', 40)
    expect(s2.nebulaAtMs).toBe(21500)
    expect(s2.events.map((e) => e.product.id)).toEqual([
      'cometa',
      'orbita',
      'cosmo',
      'eco',
      'vertice',
      'aurora',
      'halo',
      'nebula',
      'quasar',
      'prisma',
      'pulso',
      'estrela',
    ])
  })

  it('r3 gera catálogo de 20 produtos embaralhado e 6 chegadas (casas) incluindo o Nébula', () => {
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
    // Chegadas da R3 permanecem estáveis para a mesma semente (RNG das casas antes do catálogo UI)
    expect(s1.events.map((e) => ({ id: e.id, pid: e.product.id, atMs: e.atMs }))).toEqual([
      { id: 'r3-0-aurora', pid: 'aurora', atMs: 7700 },
      { id: 'r3-1-orbita', pid: 'orbita', atMs: 11400 },
      { id: 'r3-2-prisma', pid: 'prisma', atMs: 16200 },
      { id: 'r3-3-nebula', pid: 'nebula', atMs: 21400 },
      { id: 'r3-4-halo', pid: 'halo', atMs: 25000 },
      { id: 'r3-5-estrela', pid: 'estrela', atMs: 31200 },
    ])
  })

  it('filtra o catálogo por nome/detalhe ignorando acento e maiúsculas', () => {
    const hit = filterCatalogProducts(STORE_PRODUCTS, 'NEBULA')
    expect(hit.map((p) => p.id)).toEqual(['nebula'])
    expect(filterCatalogProducts(STORE_PRODUCTS, 'órbita').some((p) => p.id === 'orbita')).toBe(true)
    expect(filterCatalogProducts(STORE_PRODUCTS, 'ssd').some((p) => p.id === 'nimbus')).toBe(true)
    expect(filterCatalogProducts(STORE_PRODUCTS, '')).toHaveLength(STORE_PRODUCTS.length)
  })
})

describe('relógio da rodada com pausa e retomada', () => {
  it('congela enquanto aguardando início ou pausado e avança corretamente rodando', () => {
    const start = '2026-12-03T10:00:00.000Z'
    const startMs = Date.parse(start)
    // Aguardando ▶ Iniciar (timer_paused_at === timer_started_at)
    expect(
      computeElapsedMs({ timer_seconds: 40, timer_started_at: start, timer_paused_at: start }, startMs + 9000, 40),
    ).toBe(0)
    // Rodando após 12,5 s
    expect(
      computeElapsedMs({ timer_seconds: 40, timer_started_at: start, timer_paused_at: null }, startMs + 12500, 40),
    ).toBe(12500)
    // Pausado aos 12,5 s — mesmo 20 s depois continua em 12,5 s
    const pausedAt = new Date(startMs + 12500).toISOString()
    expect(
      computeElapsedMs({ timer_seconds: 40, timer_started_at: start, timer_paused_at: pausedAt }, startMs + 32500, 40),
    ).toBe(12500)
    // Retomado: servidor deslocou timer_started_at em +20 s
    const resumedStart = new Date(startMs + 20000).toISOString()
    expect(
      computeElapsedMs(
        { timer_seconds: 40, timer_started_at: resumedStart, timer_paused_at: null },
        startMs + 35000,
        40,
      ),
    ).toBe(15000)
  })

  it('usa data.seed quando presente e cai para phase_started_at sem variar na pausa', () => {
    expect(roundSeedSalt({ data: { seed: 'S1' }, phase_started_at: 'P1', timer_started_at: 'T1' })).toBe('S1')
    expect(roundSeedSalt({ data: {}, phase_started_at: 'P1', timer_started_at: 'T2' })).toBe('P1')
    expect(roundSeedSalt({ timer_started_at: 'T3' })).toBe('T3')
  })

  it('retorna o instante de chegada/esgotado do alvo e ajusta corretamente ao mexer no timer (+15 s / pausa / encerrar)', () => {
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
      data: { seed: salt, chegadaAlvoMs: { r1: r1Arrival }, esgotaAlvoMs: { r1: 40000 } },
    }
    // +15 s antes da chegada (aos 5 s: remaining=55 -> newSeconds=70): chegada e esgotado deslocam juntos (+10 s)
    expect(adjustedTargetArrivalMs(room, 70, startMs + 5000, 60)).toBe(r1Arrival + 10000)
    expect(adjustedTargetSoldOutMs(room, 70, startMs + 5000, 60)).toBe(50000)
    // Pausado aos 10 s (remaining=50 -> newSeconds=65): desloca +5 s para chegada e esgotado
    const pausedRoom = {
      ...room,
      timer_paused_at: new Date(startMs + 10000).toISOString(),
    }
    expect(adjustedTargetArrivalMs(pausedRoom, 65, startMs + 25000, 60)).toBe(r1Arrival + 5000)
    expect(adjustedTargetSoldOutMs(pausedRoom, 65, startMs + 25000, 60)).toBe(45000)
    // +15 s entre chegada e esgotado (aos 39,5 s: remaining=20,5 -> newSeconds=36):
    // chegada já passou (fica negativa), esgotado ainda está no futuro (+16 s a partir do novo início)
    expect(adjustedTargetArrivalMs(room, 36, startMs + 39500, 60)).toBe(r1Arrival - 39500)
    expect(adjustedTargetSoldOutMs(room, 36, startMs + 39500, 60)).toBe(40000 + 36000 - 60000)
    // +15 s após o esgotado (aos 45 s: remaining=15 -> newSeconds=30): ambos negativos (já ocorreram)
    expect(adjustedTargetArrivalMs(room, 30, startMs + 45000, 60)).toBe(r1Arrival - 45000)
    expect(adjustedTargetSoldOutMs(room, 30, startMs + 45000, 60)).toBe(40000 - 45000)
    // Encerrar tempo antes da chegada mantém chegada e esgotado positivos (impede compra indevida)
    expect(adjustedTargetArrivalMs(room, 0, startMs + 5000, 60)).toBe(r1Arrival)
    expect(adjustedTargetSoldOutMs(room, 0, startMs + 5000, 60)).toBe(40000)
    // Fase fora de r1/r2/r3 retorna null
    expect(adjustedTargetArrivalMs({ ...room, phase: 'e1' }, 75, startMs + 5000, 60)).toBeNull()
    expect(adjustedTargetSoldOutMs({ ...room, phase: 'r2' }, 55, startMs + 5000, 40)).toBeNull()
  })
})

describe('métricas do jogo', () => {
  it('calcula médias, máximo, pódio, esgotados e ausências na rodada 1', () => {
    const s = summarizeR1([
      { userId: 'u1', name: 'Ana', payload: { visitas: 8, atraso_ms: 1500 } },
      { userId: 'u2', name: 'Bia', payload: { visitas: 12, atraso_ms: 900 } },
      { userId: 'u3', name: 'Caio', payload: { visitas: 4, atraso_ms: 2100 } },
      { userId: 'u4', name: 'Duda', payload: { visitas: 16, atraso_ms: null, esgotado: true } },
      { userId: 'u5', name: 'Eva', payload: { visitas: 0, atraso_ms: null } },
    ])
    expect(s.total).toBe(5)
    expect(s.compraram).toBe(3)
    expect(s.naoCompraram).toBe(2)
    expect(s.chegaramTarde).toBe(1)
    expect(s.mediaVisitas).toBe(8)
    expect(s.maxVisitas).toBe(16)
    expect(s.totalVisitas).toBe(40)
    expect(s.mediaAtrasoMs).toBe(1500)
    expect(s.podio.map((p) => p.name)).toEqual(['Bia', 'Ana', 'Caio'])
  })

  it('separa compraram certo, compraram errado e não compraram na rodada 2', () => {
    const s = summarizeR2([
      { userId: 'u1', name: 'Ana', payload: { inuteis: 6, atraso_ms: 1200, certo: true, comprou: true } },
      { userId: 'u2', name: 'Bia', payload: { inuteis: 3, atraso_ms: null, certo: false, comprou: true } },
      { userId: 'u3', name: 'Caio', payload: { inuteis: 11, atraso_ms: null, certo: false, comprou: false } },
      { userId: 'u4', name: 'Duda', payload: { inuteis: 8, atraso_ms: 800, certo: true } },
    ])
    expect(s.compraramCerto).toBe(2)
    expect(s.compraramErrado).toBe(1)
    expect(s.naoCompraram).toBe(1)
    expect(s.mediaInuteis).toBe(7)
    expect(s.mediaAtrasoMs).toBe(1000)
  })

  it('resume assinaturas, atrasos e ruído na rodada 3', () => {
    const s = summarizeR3([
      { userId: 'u1', name: 'Ana', payload: { assinou: 'nebula', atraso_ms: 600 } },
      { userId: 'u2', name: 'Bia', payload: { assinou: 'nebula', atraso_ms: 1000 } },
      { userId: 'u3', name: 'Caio', payload: { assinou: 'prisma', atraso_ms: null } },
    ])
    expect(s.assinaramNebula).toBe(2)
    expect(s.assinouOutro).toBe(1)
    expect(s.compraram).toBe(2)
    expect(s.naoCompraram).toBe(1)
    expect(s.mediaVisitas).toBe(0)
    expect(s.mediaAtrasoMs).toBe(800)
    expect(formatDelay(850)).toBe('0,9 s')
    expect(formatDelay(null)).toBe('—')
    expect(formatAvg(3.5)).toBe('3,5')
    expect(formatAvg(4)).toBe('4')
  })
})

describe('pontuação do jogo e placar acumulado', () => {
  it('calcula bônus linear de rapidez (0 s → 50, 5 s → 25, ≥10 s → 0)', () => {
    expect(speedBonus(0)).toBe(50)
    expect(speedBonus(2000)).toBe(40)
    expect(speedBonus(5000)).toBe(25)
    expect(speedBonus(10000)).toBe(0)
    expect(speedBonus(18000)).toBe(0)
  })

  it('pontua rodada 1 com compra certa, rapidez, −5 por visita perdida e mínimo 0', () => {
    // 0 visitas perdidas, 0 ms de atraso: 100 + 50 - 0 = 150
    expect(scoreR1({ visitas: 0, atraso_ms: 0 })).toBe(150)
    // 4 visitas perdidas, 2 s de atraso: 100 + 40 - 20 = 120
    expect(scoreR1({ visitas: 4, atraso_ms: 2000 })).toBe(120)
    // 10 s+ de atraso: bônus 0; 6 visitas perdidas: 100 + 0 - 30 = 70
    expect(scoreR1({ visitas: 6, atraso_ms: 12000 })).toBe(70)
    // Muitas visitas perdidas nunca dão pontuação negativa (mínimo 0)
    expect(scoreR1({ visitas: 40, atraso_ms: 8000 })).toBe(0)
    // Sem compra: 0
    expect(scoreR1({ visitas: 8, atraso_ms: null })).toBe(0)
  })

  it('pontua rodada 2 com −5 por aviso inútil, compra errada (0 e −20 → mín. 0) e sem compra (0)', () => {
    // Compra certa, 6 inúteis, 2 s atraso: 100 + 40 - 30 = 110
    expect(scoreR2({ inuteis: 6, atraso_ms: 2000, certo: true, comprou: true })).toBe(110)
    // Muitos inúteis com atraso alto: 100 + 0 - 110 → clamp em 0
    expect(scoreR2({ inuteis: 22, atraso_ms: 15000, certo: true, comprou: true })).toBe(0)
    // Compra errada: 0 de compra e -20 (e -5/inútil), clamp no mínimo 0 por rodada
    expect(scoreR2({ inuteis: 3, atraso_ms: null, certo: false, comprou: true })).toBe(0)
    expect(scoreR2({ inuteis: 0, atraso_ms: null, certo: false, comprou: true })).toBe(0)
    // Sem compra: 0
    expect(scoreR2({ inuteis: 11, atraso_ms: null, certo: false, comprou: false })).toBe(0)
  })

  it('pontua rodada 3 apenas quando assinou Nébula e comprou', () => {
    // Assinou Nébula e comprou em 1 s: 100 + 45 = 145
    expect(scoreR3({ assinou: 'nebula', atraso_ms: 1000 })).toBe(145)
    // Assinou Nébula e comprou com ≥10 s: 100
    expect(scoreR3({ assinou: 'nebula', atraso_ms: 10500 })).toBe(100)
    // Assinou Nébula mas não comprou: 0
    expect(scoreR3({ assinou: 'nebula', atraso_ms: null })).toBe(0)
    // Assinou outro produto: 0
    expect(scoreR3({ assinou: 'prisma', atraso_ms: 500 })).toBe(0)
    expect(scoreR3({ assinou: '', atraso_ms: null })).toBe(0)
  })

  it('calcula acumulado individual e respeita o corte upTo', () => {
    const rows = [
      { step: 'r1', payload: { visitas: 4, atraso_ms: 2000 } }, // 120
      { step: 'r2', payload: { inuteis: 6, atraso_ms: 2000, certo: true, comprou: true } }, // 110
      { step: 'r3', payload: { assinou: 'nebula', atraso_ms: 1000 } }, // 145
    ]
    expect(scoreStudentGame(rows, 'r1')).toEqual({ r1: 120, r2: null, r3: null, total: 120 })
    expect(scoreStudentGame(rows, 'r2')).toEqual({ r1: 120, r2: 110, r3: null, total: 230 })
    expect(scoreStudentGame(rows, 'r3')).toEqual({ r1: 120, r2: 110, r3: 145, total: 375 })
    expect(scoreStudentGame([], 'r3')).toEqual({ r1: null, r2: null, r3: null, total: 0 })
  })

  it('ordena o placar acumulado da turma por total decrescente e nome no desempate', () => {
    const names = new Map([
      ['u1', 'Ana'],
      ['u2', 'Bia'],
      ['u3', 'Caio'],
      ['u4', 'Duda'],
    ])
    const rows = [
      { user_id: 'u1', step: 'r1', payload: { visitas: 4, atraso_ms: 2000 } }, // 120
      { user_id: 'u1', step: 'r2', payload: { inuteis: 6, atraso_ms: 2000, certo: true, comprou: true } }, // 110
      { user_id: 'u1', step: 'r3', payload: { assinou: 'nebula', atraso_ms: 1000 } }, // 145 -> 375
      { user_id: 'u2', step: 'r1', payload: { visitas: 2, atraso_ms: 0 } }, // 140
      { user_id: 'u2', step: 'r2', payload: { inuteis: 4, atraso_ms: 0, certo: true, comprou: true } }, // 130
      { user_id: 'u2', step: 'r3', payload: { assinou: 'nebula', atraso_ms: 0 } }, // 150 -> 420
      { user_id: 'u3', step: 'r1', payload: { visitas: 10, atraso_ms: null } }, // 0
      { user_id: 'u3', step: 'r2', payload: { inuteis: 5, atraso_ms: null, certo: false, comprou: true } }, // 0
      { user_id: 'u3', step: 'r3', payload: { assinou: 'nebula', atraso_ms: 10000 } }, // 100 -> 100
      // u4 empata com u3 no total (100)
      { user_id: 'u4', step: 'r3', payload: { assinou: 'nebula', atraso_ms: 10000 } }, // 100 -> 100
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

describe('trade-off da rodada 1 (polling)', () => {
  it('retorna frase genérica quando há menos de 2 compradores', () => {
    const empty = analyzeR1Tradeoff([])
    expect(empty.hasData).toBe(false)
    expect(empty.summary.toLowerCase()).toContain('visit')
    expect(empty.summary.toLowerCase()).toContain('esgotado')

    const oneBuyer = analyzeR1Tradeoff([
      { userId: 'u1', name: 'Ana', payload: { visitas: 6, atraso_ms: 1200 } },
      { userId: 'u2', name: 'Bia', payload: { visitas: 10, atraso_ms: null } },
    ])
    expect(oneBuyer.hasData).toBe(false)
  })

  it('retorna frase genérica quando todos os compradores fizeram o mesmo número de visitas', () => {
    const tied = analyzeR1Tradeoff([
      { userId: 'u1', name: 'Ana', payload: { visitas: 5, atraso_ms: 1000 } },
      { userId: 'u2', name: 'Bia', payload: { visitas: 5, atraso_ms: 2500 } },
    ])
    expect(tied.hasData).toBe(false)
  })

  it('compara quem visitou mais e menos usando a mediana e mostra o dilema com dados reais', () => {
    const result = analyzeR1Tradeoff([
      { userId: 'u1', name: 'Ana', payload: { visitas: 2, atraso_ms: 3400 } },
      { userId: 'u2', name: 'Bia', payload: { visitas: 4, atraso_ms: 2600 } },
      { userId: 'u3', name: 'Caio', payload: { visitas: 10, atraso_ms: 1000 } },
      { userId: 'u4', name: 'Duda', payload: { visitas: 14, atraso_ms: 600 } },
      { userId: 'u5', name: 'Eva', payload: { visitas: 20, atraso_ms: null } }, // ignorada (não comprou)
    ])
    expect(result.hasData).toBe(true)
    if (!result.hasData) return
    expect(result.medianaVisitas).toBe(7)
    expect(result.menosVisitas).toEqual({ count: 2, mediaVisitas: 3, mediaAtrasoMs: 3000 })
    expect(result.maisVisitas).toEqual({ count: 2, mediaVisitas: 12, mediaAtrasoMs: 800 })
    expect(result.maisVisitasMaisRapido).toBe(true)
    expect(result.summary).toContain('12')
    expect(result.summary).toContain('0,8 s')
    expect(result.summary).toContain('3')
    expect(result.summary).toContain('3,0 s')
  })

  it('lida com mediana empatada no máximo (ex.: [4, 10, 10]) sem deixar grupo vazio', () => {
    const result = analyzeR1Tradeoff([
      { userId: 'u1', name: 'Ana', payload: { visitas: 4, atraso_ms: 2800 } },
      { userId: 'u2', name: 'Bia', payload: { visitas: 10, atraso_ms: 900 } },
      { userId: 'u3', name: 'Caio', payload: { visitas: 10, atraso_ms: 1100 } },
    ])
    expect(result.hasData).toBe(true)
    if (!result.hasData) return
    expect(result.menosVisitas).toEqual({ count: 1, mediaVisitas: 4, mediaAtrasoMs: 2800 })
    expect(result.maisVisitas).toEqual({ count: 2, mediaVisitas: 10, mediaAtrasoMs: 1000 })
    expect(result.maisVisitasMaisRapido).toBe(true)
  })

  it('mostra os dados reais honestamente quando quem visitou menos foi mais rápido por sorte', () => {
    const result = analyzeR1Tradeoff([
      { userId: 'u1', name: 'Ana', payload: { visitas: 1, atraso_ms: 400 } },
      { userId: 'u2', name: 'Bia', payload: { visitas: 9, atraso_ms: 1800 } },
    ])
    expect(result.hasData).toBe(true)
    if (!result.hasData) return
    expect(result.maisVisitasMaisRapido).toBe(false)
    expect(result.summary).toContain('9')
    expect(result.summary).toContain('1,8 s')
    expect(result.summary).toContain('0,4 s')
  })
})
