// Mapa fixo da vila da Rodada 1 (33×22 casas) e funções puras de navegação, câmera e interações.

export type Direction = 'up' | 'down' | 'left' | 'right'

export type Pos = {
  x: number
  y: number
}

export type StepResult = {
  pos: Pos
  moved: boolean
  jumped: boolean
  /** Número de casas percorridas (1 em passo normal, 2 ao pular um desnível `_`, 0 se bloqueado). */
  steps: number
  bumpedTile: string | null
  bumpedPos: Pos | null
}

export const VILA_MAP: readonly string[] = [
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

export const VILA_WIDTH = 33
export const VILA_HEIGHT = 22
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
  return x >= 0 && y >= 0 && x < VILA_WIDTH && y < VILA_HEIGHT
}

export function tileAt(x: number, y: number): string | null {
  if (!inBounds(x, y)) return null
  return VILA_MAP[y][x]
}

/**
 * Informa se a casa (x, y) aceita entrada.
 * - `.`, `,`, `=`, `f`, `b`, `D`: sempre andáveis.
 * - `_` (desnível): só aceita entrada andando para baixo (`dir === 'down'`) e quando a casa de aterrissagem logo abaixo é andável.
 * - Demais símbolos (`T`, `~`, `F`, `r`, `s`, `o`, `n`, `P`, `H`, `L`) ou fora das bordas: bloqueiam.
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
 * Calcula a próxima posição ao tentar andar de `pos` na direção `dir`,
 * respeitando bordas, bloqueios e a regra do desnível `_` (pula uma casa para baixo).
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
 * Menor caminho em passos (casas percorridas) entre `from` e `to` usando BFS ponderado por passos
 * (1 passo normal, 2 passos ao pular um desnível `_` para baixo). Retorna `null` se inalcançável.
 */
export function shortestPath(from: Pos = START, to: Pos = DOOR): { steps: number; directions: Direction[] } | null {
  const key = (p: Pos) => `${p.x},${p.y}`
  const startKey = key(from)
  const targetKey = key(to)

  const dist = new Map<string, number>([[startKey, 0]])
  const prev = new Map<string, { from: string; dir: Direction }>()
  // Filas por distância inteira (Dial's BFS: pesos 1 e 2)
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

/** Origem (canto superior esquerdo, em casas) da câmera 15×10 centrada no jogador e travada nas bordas. */
export function cameraOrigin(pos: Pos): Pos {
  const maxX = VILA_WIDTH - VIEW_WIDTH
  const maxY = VILA_HEIGHT - VIEW_HEIGHT
  const x = Math.max(0, Math.min(maxX, pos.x - (VIEW_WIDTH - 1) / 2))
  const y = Math.max(0, Math.min(maxY, pos.y - (VIEW_HEIGHT - 1) / 2))
  return { x, y }
}

const NPC_LINES = ['Dizem que o Nébula chega hoje!', 'Fui na loja 3 vezes já…'] as const

/** Texto curto para exibir no DialogBox quando o jogador encosta numa placa `s` ou morador `n`. */
export function interactionDialog(pos: Pos, npcTalkCount = 0): { speaker: string; text: string } | null {
  const ch = tileAt(pos.x, pos.y)
  if (ch === 's') {
    return {
      speaker: 'PLACA',
      text: pos.y < 10 ? '↓ Ponte · Loja do bairro' : '→ Loja do bairro',
    }
  }
  if (ch === 'n') {
    return {
      speaker: 'MORADOR',
      text: NPC_LINES[Math.abs(npcTalkCount) % NPC_LINES.length],
    }
  }
  return null
}

/* ---------- Referência de localização da loja (mini-mapa e seta de borda) ---------- */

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

export const COMPASS_LABELS: Readonly<Record<CompassDirection, string>> = {
  N: 'norte',
  NE: 'nordeste',
  E: 'leste',
  SE: 'sudeste',
  S: 'sul',
  SW: 'sudoeste',
  W: 'oeste',
  NW: 'noroeste',
}

/** Direção aproximada em 8 rumos de `from` até `to` (`null` se coincidirem). */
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

/** Menor número de passos até `to` (via BFS existente; cai para distância Manhattan se inalcançável). */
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

/** Informa se a casa `tile` está inteiramente dentro da câmera 15×10 posicionada em `cam`. */
export function isTileInCamera(tile: Pos, cam: Pos): boolean {
  return tile.x >= cam.x && tile.x + 1 <= cam.x + VIEW_WIDTH && tile.y >= cam.y && tile.y + 1 <= cam.y + VIEW_HEIGHT
}

/** Estado completo da seta de borda apontando para a loja quando a porta está fora da câmera. */
export function shopIndicator(pos: Pos, target: Pos = DOOR): ShopIndicator {
  const cam = cameraOrigin(pos)
  const visible = !isTileInCamera(target, cam)
  const direction = compassDirection(pos, target)
  const steps = stepsToTarget(pos, target)
  const stepsText = steps === 1 ? '1 passo' : `${steps} passos`
  const ariaLabel = visible && direction ? `Loja a ${stepsText}, ${COMPASS_LABELS[direction]}` : 'Loja visível no mapa'
  return { visible, direction, steps, stepsText, ariaLabel }
}

/**
 * Escolhe o canto do mini-mapa (`top-right` por padrão).
 * Se o herói ficar sob a área ocupada pelo mini-mapa no canto superior direito, move para o canto oposto (`top-left`).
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

/** Tamanho inteiro de cada tile do mini-mapa (2 px celular, 3–4 px desktop). */
export function minimapTilePx(tileSize: number): number {
  if (tileSize >= 48) return 4
  if (tileSize >= 32) return 3
  return 2
}
