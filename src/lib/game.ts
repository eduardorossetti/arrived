// Motor determinístico do jogo "Chegou?" (PRNG, roteiro de chegadas, relógio e métricas).

import { normalizeWord } from './cloud'
import { round1, round2, round3 } from './payload'

export type StoreProduct = {
  id: string
  nome: string
  detalhe: string
  target?: boolean
}

export const TARGET_PRODUCT_ID = 'nebula'

export const STORE_PRODUCTS: StoreProduct[] = [
  { id: 'nebula', nome: 'Console Nébula', detalhe: 'Edição de lançamento', target: true },
  { id: 'prisma', nome: 'Fone Prisma', detalhe: 'Bluetooth sem fio' },
  { id: 'orbita', nome: 'Teclado Órbita', detalhe: 'Mecânico compacto' },
  { id: 'cometa', nome: 'Mouse Cometa', detalhe: 'Sensor óptico leve' },
  { id: 'aurora', nome: 'Monitor Aurora', detalhe: '27 polegadas QHD' },
  { id: 'pulso', nome: 'Carregador Pulso', detalhe: '65W USB-C rápido' },
  { id: 'vertice', nome: 'Cadeira Vértice', detalhe: 'Apoio lombar ajustável' },
  { id: 'eco', nome: 'Caixa Eco', detalhe: 'Som portátil 360°' },
  { id: 'halo', nome: 'Webcam Halo', detalhe: 'Full HD com luz' },
  { id: 'estrela', nome: 'Controle Estrela', detalhe: 'Sem fio multiplataforma' },
  { id: 'cosmo', nome: 'Mochila Cosmo', detalhe: 'Para notebook até 16"' },
  { id: 'quasar', nome: 'Hub Quasar', detalhe: '7 portas USB-C e HDMI' },
  { id: 'lumen', nome: 'Tablet Lumen', detalhe: 'Tela 11" leve' },
  { id: 'orion', nome: 'Smartwatch Órion', detalhe: 'Monitor cardíaco' },
  { id: 'nimbus', nome: 'SSD Nimbus', detalhe: '1 TB NVMe' },
  { id: 'vega', nome: 'Microfone Vega', detalhe: 'USB condensador' },
  { id: 'zenite', nome: 'Roteador Zênite', detalhe: 'Wi-Fi 6 dual-band' },
  { id: 'astro', nome: 'Projetor Astro', detalhe: 'Full HD portátil' },
  { id: 'polar', nome: 'Câmera Polar', detalhe: 'Instantânea colorida' },
  { id: 'nova', nome: 'Teclado Nova', detalhe: 'Layout ABNT2 baixo' },
]

/** Os 12 produtos originais da Rodada 2 — fixos para o roteiro de avisos não mudar com o catálogo ampliado. */
export const R2_PRODUCT_IDS = [
  'nebula',
  'prisma',
  'orbita',
  'cometa',
  'aurora',
  'pulso',
  'vertice',
  'eco',
  'halo',
  'estrela',
  'cosmo',
  'quasar',
] as const

/** Produtos que chegam nas 6 casas do mapa da Rodada 3 (envelopes). */
export const R3_ARRIVAL_PRODUCT_IDS = ['nebula', 'prisma', 'orbita', 'aurora', 'estrela', 'halo'] as const

/** Catálogo completo da loja na Rodada 3 (assinatura). */
export const R3_PRODUCT_IDS = STORE_PRODUCTS.map((p) => p.id)

export const productById = (id: string) => STORE_PRODUCTS.find((p) => p.id === id)

/** Filtra produtos por nome/detalhe (sem acento, sem diferenciar maiúsculas). */
export function filterCatalogProducts(products: readonly StoreProduct[], query: string): StoreProduct[] {
  const q = normalizeWord(query)
  if (!q) return [...products]
  return products.filter((p) => normalizeWord(p.nome).includes(q) || normalizeWord(p.detalhe).includes(q))
}

/** Hash FNV-1a de 32 bits para transformar (sala, fase, sal) numa semente inteira. */
export function hashSeed(input: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** PRNG determinístico Mulberry32 retornando valores em [0, 1). */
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
  /** Catálogo completo (~20) para a UI de assinatura, embaralhado pela semente. */
  catalog: StoreProduct[]
  /** Os 6 produtos das casas do mapa (ordem embaralhada); independente do catálogo UI. */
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
  // Posição do Nébula entre o 5º e o 9º aviso (índices 4..8 de 12): vários inúteis antes e alguns depois.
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
  // Casas/chegadas: mesmos 6 produtos e mesma sequência de RNG de antes do catálogo ampliado.
  const pool = R3_ARRIVAL_PRODUCT_IDS.map((id) => productById(id)!).filter(Boolean)
  const houseCatalog = shuffle(pool, rng)

  const target = productById(TARGET_PRODUCT_ID)!
  const others = shuffle(
    pool.filter((p) => p.id !== TARGET_PRODUCT_ID),
    rng,
  )
  // Nébula chega entre o 3º e o 5º produto (índices 2..4 de 6), deixando tempo para escolher a assinatura.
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
  // Catálogo da UI (~20): embaralha depois das chegadas para não alterar os tempos do mapa.
  const catalog = shuffle(STORE_PRODUCTS, rng)
  return { phase: 'r3', durationMs, catalog, houseCatalog, events, nebulaAtMs }
}

export type TimerState = {
  timer_seconds: number | null
  timer_started_at: string | null
  timer_paused_at?: string | null
}

/**
 * Calcula quantos milissegundos se passaram na rodada, respeitando pausa e retomada.
 * Congela quando pausado e retorna 0 enquanto aguarda ▶ Iniciar.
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
    if (pausedAt === started) return 0 // aguardando ▶ Iniciar
    const remainingMs = Math.max(0, totalMs - Math.max(0, pausedAt - started))
    return Math.max(0, baseMs - remainingMs)
  }

  const remainingMs = Math.max(0, totalMs - Math.max(0, nowMs - started))
  return Math.max(0, baseMs - remainingMs)
}

/** Semente estável durante pausas/retomadas; muda ao trocar de fase ou reiniciar o timer. */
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
    chegadaAlvoMs?: Partial<Record<RoundStep, number>>
    esgotaAlvoMs?: Partial<Record<RoundStep, number>>
  }
}

/** Instante determinístico (ms desde o início do timer) em que o Console Nébula chega na rodada. */
export function targetArrivalMs(code: string, round: RoundStep, salt: string, durationSec?: number): number {
  const sec = durationSec ?? (round === 'r1' ? 60 : 40)
  if (round === 'r1') return buildR1Schedule(code, salt, sec).arrivalMs
  if (round === 'r2') return buildR2Schedule(code, salt, sec).nebulaAtMs
  return buildR3Schedule(code, salt, sec).nebulaAtMs
}

/** Instante determinístico (ms desde o início do timer) em que o Nébula esgota na R1 (null em R2/R3). */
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
 * Recalcula o deslocamento de chegada relativo ao novo timer_started_at quando o professor
 * altera o timer sem trocar a semente (+15 s ou Encerrar tempo) durante r1/r2/r3.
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
  const prevChegada = room.data?.chegadaAlvoMs?.[room.phase]
  return adjustTargetMs(room, scheduleArrival, prevChegada, newSeconds, nowMs, baseSec)
}

/**
 * Recalcula o deslocamento do instante de esgotado na R1 com a mesma lógica de `adjustedTargetArrivalMs`
 * para manter a janela de compra alinhada em +15 s, pausa e encerramento.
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
  const prevSoldOut = room.data?.esgotaAlvoMs?.r1
  return adjustTargetMs(room, scheduleSoldOut, prevSoldOut, newSeconds, nowMs, baseDurationSec)
}

/* ---------- métricas das rodadas ---------- */

export type NamedEntry = { userId: string; name: string; payload: unknown }

const mean = (nums: number[]) => (nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null)

export function summarizeR1(entries: NamedEntry[]) {
  const parsed = entries.map((e) => ({ ...e, ...round1(e.payload) }))
  const visits = parsed.map((p) => p.visitas)
  const bought = parsed.filter((p): p is typeof p & { atraso_ms: number } => p.atraso_ms !== null)
  const soldOut = parsed.filter((p) => p.atraso_ms === null && p.esgotado)
  const podium = [...bought]
    .sort((a, b) => a.atraso_ms - b.atraso_ms || a.visitas - b.visitas || a.name.localeCompare(b.name, 'pt-BR'))
    .slice(0, 3)
    .map(({ userId, name, atraso_ms, visitas }) => ({ userId, name, atraso_ms, visitas }))

  return {
    total: parsed.length,
    compraram: bought.length,
    naoCompraram: parsed.length - bought.length,
    chegaramTarde: soldOut.length,
    mediaVisitas: mean(visits),
    maxVisitas: visits.length ? Math.max(...visits) : null,
    totalVisitas: visits.reduce((a, b) => a + b, 0),
    mediaAtrasoMs: mean(bought.map((b) => b.atraso_ms)),
    podio: podium,
  }
}

export function summarizeR2(entries: NamedEntry[]) {
  const parsed = entries.map((e) => ({ ...e, ...round2(e.payload) }))
  const inuteis = parsed.map((p) => p.inuteis)
  const boughtRight = parsed.filter((p): p is typeof p & { atraso_ms: number } => p.certo && p.atraso_ms !== null)
  const boughtWrong = parsed.filter((p) => !p.certo && p.comprou)
  const notBought = parsed.filter((p) => !p.certo && !p.comprou)

  return {
    total: parsed.length,
    compraramCerto: boughtRight.length,
    compraramErrado: boughtWrong.length,
    naoCompraram: notBought.length,
    mediaInuteis: mean(inuteis),
    totalInuteis: inuteis.reduce((a, b) => a + b, 0),
    mediaAtrasoMs: mean(boughtRight.map((b) => b.atraso_ms)),
  }
}

export function summarizeR3(entries: NamedEntry[]) {
  const parsed = entries.map((e) => ({ ...e, ...round3(e.payload) }))
  const subscribedNebula = parsed.filter((p) => p.assinou === TARGET_PRODUCT_ID)
  const bought = parsed.filter(
    (p): p is typeof p & { atraso_ms: number } => p.assinou === TARGET_PRODUCT_ID && p.atraso_ms !== null,
  )
  const subscribedOther = parsed.filter((p) => p.assinou !== '' && p.assinou !== TARGET_PRODUCT_ID)

  return {
    total: parsed.length,
    assinaramNebula: subscribedNebula.length,
    assinouOutro: subscribedOther.length,
    compraram: bought.length,
    naoCompraram: parsed.length - bought.length,
    mediaVisitas: parsed.length ? 0 : null,
    mediaInuteis: parsed.length ? subscribedOther.length / parsed.length : null,
    mediaAtrasoMs: mean(bought.map((b) => b.atraso_ms)),
  }
}

export const formatDelay = (ms: number | null) =>
  ms === null ? '—' : `${(Math.round(ms / 100) / 10).toFixed(1).replace('.', ',')} s`

export const formatAvg = (n: number | null) =>
  n === null ? '—' : Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',')

export const pct = (ratio: number) => `${Math.round(ratio * 100)}%`

/* ---------- pontuação do jogo (rodadas 1–3) ---------- */

/**
 * Regra de pontuação do jogo "Chegou?" (por rodada, mínimo 0):
 * - Comprar o produto certo (Nébula): +100 pontos.
 * - Bônus de rapidez: até +50 pontos, decrescendo linearmente com o atraso (0 s → +50; ≥10 s → 0).
 * - Rodada 1: −5 por visita perdida. No payload de `r1`, `visitas` já registra apenas idas à loja *antes* da
 *   chegada do Nébula (a ida em que o aluno compra não incrementa `visitas`, conforme `StudentView.tsx`), então cada
 *   unidade de `visitas` equivale a 1 visita perdida.
 * - Rodada 2: −5 por aviso inútil; compra errada: 0 pontos de compra e −20 (limitado ao mínimo 0/rodada).
 * - Sem compra (ou assinatura de outro produto na R3): 0 pontos.
 * - Pontuação mínima por rodada: 0.
 */
export type RoundStep = 'r1' | 'r2' | 'r3'

const ROUND_ORDER: readonly RoundStep[] = ['r1', 'r2', 'r3']

export function speedBonus(atrasoMs: number): number {
  const clamped = Math.max(0, atrasoMs)
  if (clamped >= 10000) return 0
  return Math.round(50 * (1 - clamped / 10000))
}

export function scoreR1(payload: unknown): number {
  const d = round1(payload)
  if (d.atraso_ms === null) return 0
  return Math.max(0, 100 + speedBonus(d.atraso_ms) - 5 * d.visitas)
}

export function scoreR2(payload: unknown): number {
  const d = round2(payload)
  if (d.certo && d.atraso_ms !== null) {
    return Math.max(0, 100 + speedBonus(d.atraso_ms) - 5 * d.inuteis)
  }
  if (d.comprou) {
    // Compra errada: 0 pontos de compra e -20 (mais -5 por inútil), respeitando mínimo 0 por rodada.
    return Math.max(0, -20 - 5 * d.inuteis)
  }
  return 0
}

export function scoreR3(payload: unknown): number {
  const d = round3(payload)
  if (d.assinou !== TARGET_PRODUCT_ID || d.atraso_ms === null) return 0
  return Math.max(0, 100 + speedBonus(d.atraso_ms))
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
      name: names.get(userId) ?? 'Cliente',
      ...sc,
    })
  }

  return entries.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'pt-BR'))
}

/* ---------- trade-off da rodada 1 (polling) ---------- */

type R1TradeoffGroup = {
  count: number
  mediaVisitas: number
  mediaAtrasoMs: number
}

export type R1Tradeoff =
  | {
      hasData: false
      summary: string
    }
  | {
      hasData: true
      medianaVisitas: number
      maisVisitas: R1TradeoffGroup
      menosVisitas: R1TradeoffGroup
      maisVisitasMaisRapido: boolean
      summary: string
    }

const GENERIC_R1_TRADEOFF = 'Quem visita muito gasta viagens; quem visita pouco pode encontrar o produto esgotado.'

export function analyzeR1Tradeoff(entries: NamedEntry[]): R1Tradeoff {
  const parsed = entries.map((e) => round1(e.payload))
  const bought = parsed
    .filter((p): p is ReturnType<typeof round1> & { atraso_ms: number } => p.atraso_ms !== null)
    .sort((a, b) => a.visitas - b.visitas)

  if (bought.length < 2 || bought[0].visitas === bought[bought.length - 1].visitas) {
    return { hasData: false, summary: GENERIC_R1_TRADEOFF }
  }

  const mid = Math.floor(bought.length / 2)
  const medianaVisitas =
    bought.length % 2 === 1 ? bought[mid].visitas : (bought[mid - 1].visitas + bought[mid].visitas) / 2

  let low = bought.filter((b) => b.visitas <= medianaVisitas)
  let high = bought.filter((b) => b.visitas > medianaVisitas)
  if (high.length === 0) {
    low = bought.filter((b) => b.visitas < medianaVisitas)
    high = bought.filter((b) => b.visitas >= medianaVisitas)
  }

  const maisVisitas: R1TradeoffGroup = {
    count: high.length,
    mediaVisitas: mean(high.map((b) => b.visitas))!,
    mediaAtrasoMs: mean(high.map((b) => b.atraso_ms))!,
  }
  const menosVisitas: R1TradeoffGroup = {
    count: low.length,
    mediaVisitas: mean(low.map((b) => b.visitas))!,
    mediaAtrasoMs: mean(low.map((b) => b.atraso_ms))!,
  }
  const maisVisitasMaisRapido = maisVisitas.mediaAtrasoMs < menosVisitas.mediaAtrasoMs
  const soldOutCount = parsed.filter((p) => p.atraso_ms === null && p.esgotado).length
  const soldOutNote =
    soldOutCount > 0
      ? ` (${soldOutCount} ${soldOutCount === 1 ? 'chegou tarde e encontrou esgotado' : 'chegaram tarde e encontraram esgotado'})`
      : ''

  const summary = maisVisitasMaisRapido
    ? `Quem visitou mais (${formatAvg(maisVisitas.mediaVisitas)} visitas em média) comprou mais rápido (${formatDelay(maisVisitas.mediaAtrasoMs)}), mas gastou mais viagens; quem visitou menos (${formatAvg(menosVisitas.mediaVisitas)} visitas) levou ${formatDelay(menosVisitas.mediaAtrasoMs)} e arriscou encontrar o produto esgotado${soldOutNote}.`
    : `Quem visitou mais fez ${formatAvg(maisVisitas.mediaVisitas)} visitas (${formatDelay(maisVisitas.mediaAtrasoMs)} de atraso) contra ${formatAvg(menosVisitas.mediaVisitas)} visitas (${formatDelay(menosVisitas.mediaAtrasoMs)}) de quem foi menos — quem visita muito gasta viagens; quem visita pouco pode encontrar o produto esgotado${soldOutNote}.`

  return {
    hasData: true,
    medianaVisitas,
    maisVisitas,
    menosVisitas,
    maisVisitasMaisRapido,
    summary,
  }
}
