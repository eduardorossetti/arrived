// Fixed Round 1 village map (33x22 tiles) and pure navigation, camera, and interaction helpers.

import i18n from '../i18n'

export type Direction = 'up' | 'down' | 'left' | 'right'

export type Pos = {
  x: number
  y: number
}

export type StepResult = {
  pos: Pos
  moved: boolean
  jumped: boolean
  /** Number of tiles traversed (1 for a normal step, 2 when jumping down a ledge `_`, 0 if blocked). */
  steps: number
  bumpedTile: string | null
  bumpedPos: Pos | null
}

export const VILLAGE_MAP: readonly string[] = [
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTT.f..f..TTT...,,,,,..TTTTTTTTTT',
  'TT.PPPP....T..HHHH.,,,,,..TTTTTTT',
  'TT.PPPP.o..T..HHHH..,,,,...TTTTTT',
  'TT.PPPP.......HHHH..........TTTTT',
  'TT...==..ff.....=......n.....TTTT',
  'TTFFF.=.FFFF..===..s...ff.....TTT',
  'TTT...=========..............TTTT',
  'TTTT...........==...TTT...,,.TTTT',
  '~~~~~~~~~~~~~~~b~~~~~~~~~~~~~~~~T',
  '~~~~~~~~~~~~~~~b~~~~~~~~~~~~~~~~T',
  'TT..,,,,.......=....TTT...,,,.TTT',
  'TT..,,,,..TT...=....TTT..,,,,,.TT',
  'TT_____...TT...=_________...___TT',
  'TT........TT...=.....r.........TT',
  'TTT..f.....T...=====...,,.TT....T',
  'TTTT.......TT......==,,,,.LLLLLLT',
  'TTTTT..r...TT...,,..=,,...LLLLLLT',
  'TTTTTT.........,,,..=.....LLLLLLT',
  'TTTTTTT.....s.......===...LLDLLLT',
  'TTTTTTTT...ff.........=========.T',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
]

export const VILLAGE_WIDTH = 33
export const VILLAGE_HEIGHT = 22
export const VIEW_WIDTH = 15
export const VIEW_HEIGHT = 10

export const START: Pos = { x: 5, y: 5 }
export const DOOR: Pos = { x: 28, y: 19 }

const DIR_DELTA: Readonly<Record<Direction, Pos>> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}

const DIRECTIONS: readonly Direction[] = ['up', 'down', 'left', 'right']

const FREE_WALKABLE = new Set(['.', ',', '=', 'f', 'b', 'D'])

function inBounds(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < VILLAGE_WIDTH && y < VILLAGE_HEIGHT
}

export function tileAt(x: number, y: number): string | null {
  if (!inBounds(x, y)) return null
  return VILLAGE_MAP[y][x]
}

/**
 * Reports whether tile (x, y) can be entered.
 * - `.`, `,`, `=`, `f`, `b`, `D`: always walkable.
 * - `_` (ledge): only walkable when moving downward (`dir === 'down'`) and the landing tile directly below is walkable.
 * - Other tiles (`T`, `~`, `F`, `r`, `s`, `o`, `n`, `P`, `H`, `L`) or out-of-bounds: blocked.
 */
export function isWalkable(x: number, y: number, dir?: Direction): boolean {
  const ch = tileAt(x, y)
  if (ch === null) return false
  if (FREE_WALKABLE.has(ch)) return true
  if (ch === '_') {
    if (dir !== 'down') return false
    const landing = tileAt(x, y + 1)
    return landing !== null && FREE_WALKABLE.has(landing)
  }
  return false
}

/**
 * Computes the next position when attempting to move from `pos` in direction `dir`,
 * enforcing borders, obstacles, and the one-way ledge `_` jump rule (hops down one tile).
 */
export function nextPos(pos: Pos, dir: Direction): StepResult {
  const delta = DIR_DELTA[dir]
  const tx = pos.x + delta.x
  const ty = pos.y + delta.y
  const target = tileAt(tx, ty)

  if (target === null) {
    return { pos, moved: false, jumped: false, steps: 0, bumpedTile: null, bumpedPos: null }
  }

  if (target === '_') {
    if (dir !== 'down') {
      return { pos, moved: false, jumped: false, steps: 0, bumpedTile: '_', bumpedPos: { x: tx, y: ty } }
    }
    const landY = ty + 1
    const landing = tileAt(tx, landY)
    if (landing === null || !FREE_WALKABLE.has(landing)) {
      return { pos, moved: false, jumped: false, steps: 0, bumpedTile: landing, bumpedPos: { x: tx, y: landY } }
    }
    return {
      pos: { x: tx, y: landY },
      moved: true,
      jumped: true,
      steps: 2,
      bumpedTile: null,
      bumpedPos: null,
    }
  }

  if (FREE_WALKABLE.has(target)) {
    return {
      pos: { x: tx, y: ty },
      moved: true,
      jumped: false,
      steps: 1,
      bumpedTile: null,
      bumpedPos: null,
    }
  }

  return { pos, moved: false, jumped: false, steps: 0, bumpedTile: target, bumpedPos: { x: tx, y: ty } }
}

export function isDoor(pos: Pos): boolean {
  return pos.x === DOOR.x && pos.y === DOOR.y
}

/**
 * Shortest path in steps (tiles traversed) from `from` to `to` using Dial's weighted BFS
 * (1 normal step, 2 steps when jumping down a ledge `_`). Returns `null` if unreachable.
 */
export function shortestPath(from: Pos = START, to: Pos = DOOR): { steps: number; directions: Direction[] } | null {
  const key = (p: Pos) => `${p.x},${p.y}`
  const startKey = key(from)
  const targetKey = key(to)

  const dist = new Map<string, number>([[startKey, 0]])
  const prev = new Map<string, { from: string; dir: Direction }>()
  // Integer distance buckets (Dial's BFS: weights 1 and 2)
  const buckets = new Map<number, Pos[]>([[0, [from]]])
  let curDist = 0
  let maxDist = 0

  while (curDist <= maxDist) {
    const layer = buckets.get(curDist)
    if (!layer || layer.length === 0) {
      curDist++
      continue
    }
    const cur = layer.shift()!
    const ck = key(cur)
    if ((dist.get(ck) ?? Infinity) < curDist) continue

    if (ck === targetKey) {
      const directions: Direction[] = []
      let trace = targetKey
      while (trace !== startKey) {
        const edge = prev.get(trace)!
        directions.push(edge.dir)
        trace = edge.from
      }
      directions.reverse()
      return { steps: curDist, directions }
    }

    for (const dir of DIRECTIONS) {
      const res = nextPos(cur, dir)
      if (!res.moved) continue
      const nk = key(res.pos)
      const nd = curDist + res.steps
      if (nd < (dist.get(nk) ?? Infinity)) {
        dist.set(nk, nd)
        prev.set(nk, { from: ck, dir })
        const bucket = buckets.get(nd)
        if (bucket) bucket.push(res.pos)
        else buckets.set(nd, [res.pos])
        if (nd > maxDist) maxDist = nd
      }
    }
  }

  return null
}

/** Top-left origin (in tiles) of the 15x10 camera centered on the player and clamped to map bounds. */
export function cameraOrigin(pos: Pos): Pos {
  const maxX = VILLAGE_WIDTH - VIEW_WIDTH
  const maxY = VILLAGE_HEIGHT - VIEW_HEIGHT
  const x = Math.max(0, Math.min(maxX, pos.x - (VIEW_WIDTH - 1) / 2))
  const y = Math.max(0, Math.min(maxY, pos.y - (VIEW_HEIGHT - 1) / 2))
  return { x, y }
}

/** Short dialog line for DialogBox when the player bumps a sign `s` or villager `n`. */
export function interactionDialog(pos: Pos, npcTalkCount = 0): { speaker: string; text: string } | null {
  const ch = tileAt(pos.x, pos.y)
  if (ch === 's') {
    return {
      speaker: i18n.t('lesson:village.speaker_sign'),
      text: pos.y < 10 ? i18n.t('lesson:village.sign_bridge') : i18n.t('lesson:village.sign_store'),
    }
  }
  if (ch === 'n') {
    const lines = [i18n.t('lesson:village.npc1'), i18n.t('lesson:village.npc2')]
    return {
      speaker: i18n.t('lesson:village.speaker_npc'),
      text: lines[Math.abs(npcTalkCount) % lines.length],
    }
  }
  return null
}

/* ---------- Store location cue (minimap and edge arrow) ---------- */

export type CompassDirection = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW'

export type MinimapCorner = 'top-right' | 'top-left'

export type ShopIndicator = {
  visible: boolean
  direction: CompassDirection | null
  steps: number
  stepsText: string
  ariaLabel: string
}

const COMPASS_ORDER: readonly CompassDirection[] = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE']

export function compassLabel(direction: CompassDirection): string {
  return i18n.t(`village:dir_${direction.toLowerCase()}`)
}

/** Approximate 8-way compass direction from `from` to `to` (`null` if identical). */
export function compassDirection(from: Pos, to: Pos): CompassDirection | null {
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (dx === 0 && dy === 0) return null
  const angle = Math.atan2(dy, dx)
  const norm = (angle + 2 * Math.PI) % (2 * Math.PI)
  const idx = Math.round(norm / (Math.PI / 4)) % 8
  return COMPASS_ORDER[idx]
}

const doorDistanceCache = new Map<string, number>()

/** Shortest number of steps to `to` (via BFS; falls back to Manhattan distance if unreachable). */
export function stepsToTarget(from: Pos, to: Pos = DOOR): number {
  const isDefaultDoor = to.x === DOOR.x && to.y === DOOR.y
  const cacheKey = `${from.x},${from.y}`
  if (isDefaultDoor) {
    const cached = doorDistanceCache.get(cacheKey)
    if (cached !== undefined) return cached
  }
  const path = shortestPath(from, to)
  const steps = path ? path.steps : Math.abs(to.x - from.x) + Math.abs(to.y - from.y)
  if (isDefaultDoor) doorDistanceCache.set(cacheKey, steps)
  return steps
}

/** Reports whether `tile` lies completely inside the 15x10 camera anchored at `cam`. */
export function isTileInCamera(tile: Pos, cam: Pos): boolean {
  return tile.x >= cam.x && tile.x + 1 <= cam.x + VIEW_WIDTH && tile.y >= cam.y && tile.y + 1 <= cam.y + VIEW_HEIGHT
}

/** Complete state for the edge arrow pointing to the store whenever the door is off-camera. */
export function shopIndicator(pos: Pos, target: Pos = DOOR): ShopIndicator {
  const cam = cameraOrigin(pos)
  const visible = !isTileInCamera(target, cam)
  const direction = compassDirection(pos, target)
  const steps = stepsToTarget(pos, target)
  const stepsText = steps === 1 ? i18n.t('village:step_one') : i18n.t('village:step_other', { count: steps })
  const ariaLabel =
    visible && direction
      ? i18n.t('village:store_away', { steps: stepsText, dir: compassLabel(direction) })
      : i18n.t('village:store_visible')
  return { visible, direction, steps, stepsText, ariaLabel }
}

/**
 * Picks the minimap corner (`top-right` by default).
 * Moves to the opposite corner (`top-left`) if the hero would sit underneath the top-right minimap box.
 */
export function minimapCorner(
  pos: Pos,
  cam: Pos = cameraOrigin(pos),
  boxTiles: { cols: number; rows: number } = { cols: 5, rows: 4 },
): MinimapCorner {
  const relX = pos.x - cam.x
  const relY = pos.y - cam.y
  const coversHero = relX + 1 > VIEW_WIDTH - boxTiles.cols && relY < boxTiles.rows
  return coversHero ? 'top-left' : 'top-right'
}

/** Integer pixel scale per minimap tile (2 px on mobile, 3-4 px on desktop). */
export function minimapTilePx(tileSize: number): number {
  if (tileSize >= 48) return 4
  if (tileSize >= 32) return 3
  return 2
}
