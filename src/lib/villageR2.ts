// Fixed scene for Rounds 2 ("The store notifies everyone") and 3 ("Subscription") in the 15x10 village and deterministic state.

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

/** Round 1 character standing in front of the player house, facing down. */
export const R2_HERO_POS: Point = { x: 9, y: 7 }

/** Player's mailbox. */
export const R2_MAILBOX_POS: Point = { x: 9, y: 8 }

/** Envelope origin at the store door (4x3 in cols 6..9, rows 4..6). */
export const R2_SHOP_DOOR: Point = { x: 8, y: 6.35 }

/** Flight arc duration for each envelope (ms). */
export const R2_FLIGHT_MS = 600

/** Duration of neighbor "WHAT?!" bubbles and raised mailbox flag (ms). */
export const R2_BUBBLE_MS = 1200

/** Duration of the hero's brief reaction upon receiving a letter (ms). */
const R2_HERO_REACT_MS = 450

/** Peak height of the parabolic arc in tiles (upward Y axis). */
const R2_ARC_HEIGHT = 1.05

export type R2House = {
  id: string
  kind: 'neighbor' | 'player'
  /** Top-left corner of the 3x2 house on the 15x10 map. */
  tx: number
  ty: number
  roofMain: string
  roofStripe: string
  /** Envelope destination point in map coordinates (0..15, 0..10). */
  target: Point
  /** Anchor for the "WHAT?!" bubble above the roof (neighbor houses only). */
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

/** Timestamp (ms) when envelopes leave the store door to arrive at `ev.atMs`. */
export function envelopeLaunchMs(ev: Pick<ArrivalEvent, 'atMs'>): number {
  return Math.max(0, ev.atMs - R2_FLIGHT_MS)
}

/**
 * Letters already received at `elapsedMs`, newest first
 * (matching the received-letter stack order).
 */
export function visibleR2Letters(schedule: Round2Schedule, elapsedMs: number, waiting = false): ArrivalEvent[] {
  if (waiting) return []
  return schedule.events.filter((e) => e.atMs <= elapsedMs).reverse()
}

/** Position along a parabolic arc from `from` to `to` for normalized progress in [0, 1]. */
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
 * Computes the complete visual state of the Round 2 scene at `elapsedMs` from the deterministic schedule.
 * The Nebula letter uses the exact same animation as every other product (no special cue in the scene).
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

/* ---------- Round 3 ("Subscription") in the same 15x10 village ---------- */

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
  text: 'YAY!'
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
 * Deterministically assigns the 5 non-Nebula products from the R3 house catalog to the 5 neighbor houses.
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
 * Returns only the houses subscribed to `ev.product` (matching neighbor and/or player house,
 * enforcing that the player must have subscribed by `ev.atMs`).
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
 * Computes the complete visual state of the Round 3 scene at `elapsedMs` from the deterministic schedule.
 * The store sends envelopes only to house(s) subscribed to each product; recipients display "YAY!".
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
            text: 'YAY!',
          })
        } else if (house.kind === 'player' && showPlayerBubble) {
          bubbles.push({
            key: `${ev.id}:${house.id}`,
            eventId: ev.id,
            houseId: house.id,
            x: house.tx + 1.5,
            y: house.ty + 0.05,
            text: 'YAY!',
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
