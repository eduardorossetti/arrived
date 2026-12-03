// Cena fixa das Rodadas 2 ("A loja avisa todo mundo") e 3 ("Assinatura") na vila 15×10 e estado determinístico.

import {
  type ArrivalEvent,
  type Round2Schedule,
  type Round3Schedule,
  type StoreProduct,
  TARGET_PRODUCT_ID,
} from './game'

export type Point = {
  x: number
  y: number
}

export const R2_MAP: readonly string[] = [
  'TTTTTTTTTTTTTTT',
  'T.hhh.....hhh.T',
  'T.hhh.....hhh.T',
  'T....=====....T',
  'Thhh.=LLLL=hhhT',
  'Thhh.=LLLL=hhhT',
  'T....=LLLL=...T',
  'T.hhh.===.PPP.T',
  'T.hhh....oPPP.T',
  'TTTTTTTTTTTTTTT',
]

export const R2_WIDTH = 15
export const R2_HEIGHT = 10

/** Personagem da R1 parado na frente da casa do jogador, olhando para baixo. */
export const R2_HERO_POS: Point = { x: 9, y: 7 }

/** Caixa de correio do jogador. */
export const R2_MAILBOX_POS: Point = { x: 9, y: 8 }

/** Origem dos envelopes na porta da loja (4×3 em cols 6..9, rows 4..6). */
export const R2_SHOP_DOOR: Point = { x: 8, y: 6.35 }

/** Duração do voo em arco de cada envelope (ms). */
export const R2_FLIGHT_MS = 600

/** Duração dos balões "QUE?!" nos vizinhos e da bandeirinha levantada (ms). */
export const R2_BUBBLE_MS = 1200

/** Duração da breve reação do personagem ao receber carta (ms). */
const R2_HERO_REACT_MS = 450

/** Altura máxima do arco parabólico em casas (eixo Y para cima). */
const R2_ARC_HEIGHT = 1.05

export type R2House = {
  id: string
  kind: 'neighbor' | 'player'
  /** Canto superior esquerdo da casa 3×2 no mapa 15×10. */
  tx: number
  ty: number
  roofMain: string
  roofStripe: string
  /** Ponto de destino do envelope em coordenadas do mapa (0..15, 0..10). */
  target: Point
  /** Âncora do balão "QUE?!" sobre o telhado (apenas casas vizinhas). */
  bubbleAnchor: Point | null
}

export const R2_HOUSES: readonly R2House[] = [
  {
    id: 'neighbor-tl',
    kind: 'neighbor',
    tx: 2,
    ty: 1,
    roofMain: '#2c8c6c',
    roofStripe: '#186048',
    target: { x: 3.5, y: 2.75 },
    bubbleAnchor: { x: 3.5, y: 1.05 },
  },
  {
    id: 'neighbor-tr',
    kind: 'neighbor',
    tx: 10,
    ty: 1,
    roofMain: '#6a54c4',
    roofStripe: '#463494',
    target: { x: 11.5, y: 2.75 },
    bubbleAnchor: { x: 11.5, y: 1.05 },
  },
  {
    id: 'neighbor-ml',
    kind: 'neighbor',
    tx: 1,
    ty: 4,
    roofMain: '#c48428',
    roofStripe: '#8e5c14',
    target: { x: 2.5, y: 5.75 },
    bubbleAnchor: { x: 2.5, y: 4.05 },
  },
  {
    id: 'neighbor-mr',
    kind: 'neighbor',
    tx: 11,
    ty: 4,
    roofMain: '#3a80c8',
    roofStripe: '#225692',
    target: { x: 12.5, y: 5.75 },
    bubbleAnchor: { x: 12.5, y: 4.05 },
  },
  {
    id: 'neighbor-bl',
    kind: 'neighbor',
    tx: 2,
    ty: 7,
    roofMain: '#a6468c',
    roofStripe: '#72285e',
    target: { x: 3.5, y: 8.75 },
    bubbleAnchor: { x: 3.5, y: 7.05 },
  },
  {
    id: 'player',
    kind: 'player',
    tx: 10,
    ty: 7,
    roofMain: '#d64840',
    roofStripe: '#a4160e',
    target: { x: 9.5, y: 8.35 },
    bubbleAnchor: null,
  },
] as const

export function r2TileAt(x: number, y: number): string | null {
  if (x < 0 || y < 0 || x >= R2_WIDTH || y >= R2_HEIGHT) return null
  return R2_MAP[y][x]
}

/** Instante (ms) em que os envelopes de um aviso saem da porta da loja para chegar em `ev.atMs`. */
export function envelopeLaunchMs(ev: Pick<ArrivalEvent, 'atMs'>): number {
  return Math.max(0, ev.atMs - R2_FLIGHT_MS)
}

/**
 * Cartas já recebidas num instante `elapsedMs`, da mais recente para a mais antiga
 * (mesma ordem da pilha de cartas recebidas).
 */
export function visibleR2Letters(schedule: Round2Schedule, elapsedMs: number, waiting = false): ArrivalEvent[] {
  if (waiting) return []
  return schedule.events.filter((e) => e.atMs <= elapsedMs).reverse()
}

/** Posição em arco parabólico entre `from` e `to` para progresso normalizado `t` em [0, 1]. */
export function arcPosition(from: Point, to: Point, progress: number, arcHeight = R2_ARC_HEIGHT): Point {
  const p = Math.max(0, Math.min(1, progress))
  const lift = 4 * p * (1 - p) * arcHeight
  return {
    x: from.x + (to.x - from.x) * p,
    y: from.y + (to.y - from.y) * p - lift,
  }
}

type FlyingEnvelope = {
  key: string
  eventId: string
  houseId: string
  x: number
  y: number
  progress: number
  landed: boolean
}

type NeighborBubble = {
  key: string
  eventId: string
  houseId: string
  x: number
  y: number
}

export type R2SceneState = {
  visibleLetters: ArrivalEvent[]
  latestLetter: ArrivalEvent | null
  latestIndex: number
  sentCount: number
  arrivedCount: number
  totalCount: number
  envelopes: FlyingEnvelope[]
  hasActiveFlight: boolean
  bubbles: NeighborBubble[]
  mailboxFlagUp: boolean
  heroReacting: boolean
}

/**
 * Calcula o estado visual completo da cena da Rodada 2 em `elapsedMs` a partir do roteiro determinístico.
 * A carta do Nébula tem exatamente a mesma animação das demais (sem destaque extra na cena).
 */
export function computeR2SceneState(
  schedule: Round2Schedule,
  elapsedMs: number,
  opts: { waiting?: boolean; reducedMotion?: boolean } = {},
): R2SceneState {
  const waiting = Boolean(opts.waiting)
  const reducedMotion = Boolean(opts.reducedMotion)
  const totalCount = schedule.events.length

  if (waiting) {
    return {
      visibleLetters: [],
      latestLetter: null,
      latestIndex: 0,
      sentCount: 0,
      arrivedCount: 0,
      totalCount,
      envelopes: [],
      hasActiveFlight: false,
      bubbles: [],
      mailboxFlagUp: false,
      heroReacting: false,
    }
  }

  const visibleLetters = visibleR2Letters(schedule, elapsedMs, false)
  const arrivedCount = visibleLetters.length
  const latestLetter = visibleLetters[0] ?? null
  const latestIndex = arrivedCount
  const sentCount = reducedMotion
    ? arrivedCount
    : schedule.events.filter((ev) => envelopeLaunchMs(ev) <= elapsedMs).length

  const envelopes: FlyingEnvelope[] = []
  let hasActiveFlight = false

  if (reducedMotion) {
    if (latestLetter && elapsedMs >= latestLetter.atMs && elapsedMs < latestLetter.atMs + R2_BUBBLE_MS) {
      for (const house of R2_HOUSES) {
        envelopes.push({
          key: `${latestLetter.id}:${house.id}`,
          eventId: latestLetter.id,
          houseId: house.id,
          x: house.target.x,
          y: house.target.y,
          progress: 1,
          landed: true,
        })
      }
    }
  } else {
    for (const ev of schedule.events) {
      const launch = envelopeLaunchMs(ev)
      if (elapsedMs < launch || elapsedMs >= ev.atMs) continue
      const flightDur = ev.atMs - launch
      const progress = flightDur > 0 ? (elapsedMs - launch) / flightDur : 1
      hasActiveFlight = true
      for (const house of R2_HOUSES) {
        const pt = arcPosition(R2_SHOP_DOOR, house.target, progress)
        envelopes.push({
          key: `${ev.id}:${house.id}`,
          eventId: ev.id,
          houseId: house.id,
          x: pt.x,
          y: pt.y,
          progress,
          landed: false,
        })
      }
    }
  }

  const inArrivalWindow = Boolean(
    latestLetter && elapsedMs >= latestLetter.atMs && elapsedMs < latestLetter.atMs + R2_BUBBLE_MS,
  )

  const bubbles: NeighborBubble[] =
    inArrivalWindow && latestLetter
      ? R2_HOUSES.filter(
          (h): h is R2House & { bubbleAnchor: Point } => h.kind === 'neighbor' && h.bubbleAnchor !== null,
        ).map((house) => ({
          key: `${latestLetter.id}:${house.id}`,
          eventId: latestLetter.id,
          houseId: house.id,
          x: house.bubbleAnchor.x,
          y: house.bubbleAnchor.y,
        }))
      : []

  const mailboxFlagUp = inArrivalWindow
  const heroReacting = Boolean(
    !reducedMotion &&
      latestLetter &&
      elapsedMs >= latestLetter.atMs &&
      elapsedMs < latestLetter.atMs + R2_HERO_REACT_MS,
  )

  return {
    visibleLetters,
    latestLetter,
    latestIndex,
    sentCount,
    arrivedCount,
    totalCount,
    envelopes,
    hasActiveFlight,
    bubbles,
    mailboxFlagUp,
    heroReacting,
  }
}

/* ---------- Rodada 3 ("Assinatura") na mesma vila 15×10 ---------- */

export type PlayerSubscription = {
  id: string
  atMs: number
}

export type NeighborSubscription = {
  houseId: string
  house: R2House
  product: StoreProduct
}

export type HouseIconBadge = {
  houseId: string
  product: StoreProduct
  x: number
  y: number
  active: boolean
}

export type R3Bubble = NeighborBubble & {
  text: 'OBA!'
}

export type R3SceneState = {
  neighborSubs: NeighborSubscription[]
  houseIcons: HouseIconBadge[]
  arrivedEvents: ArrivalEvent[]
  notifiedCount: number
  arrivedCount: number
  totalEvents: number
  envelopes: FlyingEnvelope[]
  activeTrails: { key: string; to: Point }[]
  hasActiveFlight: boolean
  bubbles: R3Bubble[]
  mailboxFlagUp: boolean
  heroReacting: boolean
}

/**
 * Atribui de forma determinística os 5 produtos não-Nébula do catálogo da R3 às 5 casas vizinhas.
 */
export function assignR3NeighborSubscriptions(catalog: readonly StoreProduct[]): NeighborSubscription[] {
  const neighbors = R2_HOUSES.filter((h) => h.kind === 'neighbor')
  const nonNebula = catalog.filter((p) => p.id !== TARGET_PRODUCT_ID)
  const result: NeighborSubscription[] = []
  for (let i = 0; i < neighbors.length && i < nonNebula.length; i++) {
    result.push({ houseId: neighbors[i].id, house: neighbors[i], product: nonNebula[i] })
  }
  return result
}

/**
 * Retorna apenas as casas assinantes de `ev.product` (vizinha correspondente e/ou casa do jogador,
 * respeitando a regra de que o jogador precisa ter assinado até `ev.atMs`).
 */
export function r3TargetHousesForEvent(
  ev: Pick<ArrivalEvent, 'product' | 'atMs'>,
  neighborSubs: readonly NeighborSubscription[],
  playerSub: PlayerSubscription | null,
): R2House[] {
  const targets: R2House[] = []
  for (const sub of neighborSubs) {
    if (sub.product.id === ev.product.id) {
      targets.push(sub.house)
    }
  }
  const playerHouse = R2_HOUSES.find((h) => h.kind === 'player')
  if (playerHouse && playerSub && playerSub.id === ev.product.id && playerSub.atMs <= ev.atMs) {
    targets.push(playerHouse)
  }
  return targets
}

/**
 * Calcula o estado visual completo da cena da Rodada 3 em `elapsedMs` a partir do roteiro determinístico.
 * A loja envia envelopes apenas para a(s) casa(s) que assinaram cada produto; quem recebe mostra "OBA!".
 */
export function computeR3SceneState(
  schedule: Round3Schedule,
  elapsedMs: number,
  opts: {
    waiting?: boolean
    reducedMotion?: boolean
    playerSub?: PlayerSubscription | null
    showPlayerBubble?: boolean
  } = {},
): R3SceneState {
  const waiting = Boolean(opts.waiting)
  const reducedMotion = Boolean(opts.reducedMotion)
  const playerSub = opts.playerSub?.id ? opts.playerSub : null
  const showPlayerBubble = Boolean(opts.showPlayerBubble)
  const neighborSubs = assignR3NeighborSubscriptions(schedule.houseCatalog)
  const playerHouse = R2_HOUSES.find((h) => h.kind === 'player') ?? null
  const playerProduct = playerSub
    ? (schedule.houseCatalog.find((p) => p.id === playerSub.id) ??
      schedule.catalog.find((p) => p.id === playerSub.id) ??
      null)
    : null

  const buildHouseIcons = (activeIds: ReadonlySet<string>): HouseIconBadge[] => {
    const icons: HouseIconBadge[] = neighborSubs.map((sub) => ({
      houseId: sub.houseId,
      product: sub.product,
      x: sub.house.tx + 2.55,
      y: sub.house.ty + 0.35,
      active: activeIds.has(sub.houseId),
    }))
    if (playerHouse && playerProduct) {
      icons.push({
        houseId: playerHouse.id,
        product: playerProduct,
        x: playerHouse.tx + 2.55,
        y: playerHouse.ty + 0.35,
        active: activeIds.has(playerHouse.id),
      })
    }
    return icons
  }

  if (waiting) {
    return {
      neighborSubs,
      houseIcons: buildHouseIcons(new Set()),
      arrivedEvents: [],
      notifiedCount: 0,
      arrivedCount: 0,
      totalEvents: schedule.events.length,
      envelopes: [],
      activeTrails: [],
      hasActiveFlight: false,
      bubbles: [],
      mailboxFlagUp: false,
      heroReacting: false,
    }
  }

  const arrivedEvents: ArrivalEvent[] = []
  const envelopes: FlyingEnvelope[] = []
  const activeTrails: { key: string; to: Point }[] = []
  const bubbles: R3Bubble[] = []
  const activeHouseIds = new Set<string>()
  let notifiedCount = 0
  let hasActiveFlight = false
  let mailboxFlagUp = false
  let heroReacting = false

  for (const ev of schedule.events) {
    const targets = r3TargetHousesForEvent(ev, neighborSubs, playerSub)
    const launched = reducedMotion ? ev.atMs <= elapsedMs : envelopeLaunchMs(ev) <= elapsedMs
    if (launched) {
      notifiedCount += targets.length
    }
    if (ev.atMs <= elapsedMs) {
      arrivedEvents.push(ev)
    }

    if (targets.length === 0) continue

    if (reducedMotion) {
      if (elapsedMs >= ev.atMs && elapsedMs < ev.atMs + R2_BUBBLE_MS) {
        for (const house of targets) {
          envelopes.push({
            key: `${ev.id}:${house.id}`,
            eventId: ev.id,
            houseId: house.id,
            x: house.target.x,
            y: house.target.y,
            progress: 1,
            landed: true,
          })
        }
      }
    } else {
      const launch = envelopeLaunchMs(ev)
      if (elapsedMs >= launch && elapsedMs < ev.atMs) {
        const flightDur = ev.atMs - launch
        const progress = flightDur > 0 ? (elapsedMs - launch) / flightDur : 1
        hasActiveFlight = true
        for (const house of targets) {
          const pt = arcPosition(R2_SHOP_DOOR, house.target, progress)
          envelopes.push({
            key: `${ev.id}:${house.id}`,
            eventId: ev.id,
            houseId: house.id,
            x: pt.x,
            y: pt.y,
            progress,
            landed: false,
          })
          activeTrails.push({ key: `${ev.id}:${house.id}`, to: house.target })
        }
      }
    }

    if (elapsedMs >= ev.atMs && elapsedMs < ev.atMs + R2_BUBBLE_MS) {
      for (const house of targets) {
        activeHouseIds.add(house.id)
        if (house.kind === 'neighbor' && house.bubbleAnchor) {
          bubbles.push({
            key: `${ev.id}:${house.id}`,
            eventId: ev.id,
            houseId: house.id,
            x: house.bubbleAnchor.x,
            y: house.bubbleAnchor.y,
            text: 'OBA!',
          })
        } else if (house.kind === 'player' && showPlayerBubble) {
          bubbles.push({
            key: `${ev.id}:${house.id}`,
            eventId: ev.id,
            houseId: house.id,
            x: house.tx + 1.5,
            y: house.ty + 0.05,
            text: 'OBA!',
          })
        }
      }
    }

    if (targets.some((h) => h.kind === 'player') && elapsedMs >= ev.atMs) {
      mailboxFlagUp = true
      activeHouseIds.add('player')
      if (!reducedMotion && elapsedMs < ev.atMs + R2_HERO_REACT_MS) {
        heroReacting = true
      }
    }
  }

  arrivedEvents.reverse()

  return {
    neighborSubs,
    houseIcons: buildHouseIcons(activeHouseIds),
    arrivedEvents,
    notifiedCount,
    arrivedCount: arrivedEvents.length,
    totalEvents: schedule.events.length,
    envelopes,
    activeTrails,
    hasActiveFlight,
    bubbles,
    mailboxFlagUp,
    heroReacting,
  }
}
