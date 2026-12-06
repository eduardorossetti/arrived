// Original 16x16 pixel-art tiles and static renderer for the 33x22 village map (Round 1).

import { DOOR, START, tileAt, VILLAGE_HEIGHT, VILLAGE_MAP, VILLAGE_WIDTH } from '../../lib/village'
import { R2_HEIGHT, R2_HOUSES, R2_MAP, R2_WIDTH, r2TileAt } from '../../lib/villageR2'
import { HERO_BAIXO_A, HERO_PALETTE } from './sprites'

export const TILE_PX = 16
export const MAP_PIXEL_W = VILLAGE_WIDTH * TILE_PX
export const MAP_PIXEL_H = VILLAGE_HEIGHT * TILE_PX
export const R2_PIXEL_W = R2_WIDTH * TILE_PX
export const R2_PIXEL_H = R2_HEIGHT * TILE_PX

export const VILLAGE_PALETTE: Readonly<Record<string, string>> = {
  g: '#68b860', // base grass
  G: '#58a450', // dark tuft
  l: '#84cc70', // light tuft
  m: '#489446', // medium tall grass
  M: '#34783c', // dark tall grass
  d: '#dec48c', // dirt road
  D: '#c8aa74', // dark dirt speckle
  e: '#ebd6a4', // light dirt speckle
  E: '#9ea862', // road-to-grass border
  w: '#ffffff', // white (flower / awning)
  y: '#fadc5a', // yellow (flower / sign)
  o: '#fab43c', // flower center
  p: '#ff6e6e', // coral flower
  t: '#24683c', // dark tree canopy
  T: '#348848', // medium tree canopy
  v: '#58aa5c', // light tree canopy
  V: '#8cce78', // tree canopy highlight
  s: '#3c7840', // ground shadow
  k: '#6e4a2c', // dark wood / trunk
  b: '#4088d8', // water
  B: '#2868b4', // water shadow
  c: '#8cc4f8', // water ripple
  a: '#e8dcaa', // sand bank
  u: '#aa7040', // bridge plank
  U: '#784c28', // bridge seam
  r: '#603c20', // bridge rail
  W: '#fafafa', // white fence front
  f: '#ececec', // light fence shade
  F: '#969696', // fence shadow
  h: '#549a50', // ledge top
  H: '#468c48', // ledge face
  j: '#306838', // ledge shadow
  q: '#82828c', // rock base
  Q: '#b0b0ba', // rock highlight
  z: '#5c5c68', // rock shadow
  n: '#c48c50', // light sign wood
  R: '#d2463c', // mailbox
  K: '#50321e', // villager hair
  S: '#f4c8a0', // villager skin
  O: '#dc783c', // villager tunic
  x: '#141414', // villager eyes
}

const TILE_GRASS_A: readonly string[] = [
  'gggggggggggggggg',
  'ggGggggggggggggg',
  'gglggggggggggggg',
  'gggggggggggggggg',
  'ggggggggggGggggg',
  'ggggggggggGggggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
  'ggggGggggggggggg',
  'ggggggggggggggGg',
  'gggggggggggggglg',
  'gggggggggggggggg',
  'ggggggggGggggggg',
  'gggggggggggggggg',
  'ggGggggggggggggg',
  'gggggggggggggggg',
]

const TILE_GRASS_B: readonly string[] = [
  'gggggggggggggggg',
  'gggggggggGgggggg',
  'gggggggggggggggg',
  'gggGgggggggggggg',
  'ggglgggggggggggg',
  'gggggggggggggGgg',
  'gggggggggggggggg',
  'ggggggGggggggggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
  'ggGggggggggGgggg',
  'ggggggggggglgggg',
  'gggggggggggggggg',
  'gggggGgggggggggg',
  'ggggggggggggGggg',
  'gggggggggggggggg',
]

const TILE_TALL_GRASS: readonly string[] = [
  'gggggggggggggggg',
  'ggmggmggmggmgggg',
  'ggmggmggmggmgggg',
  'gmmgmmgmmgmmgggg',
  'gmMgmMgmMgmMgggg',
  'ggMggMggMggMgggg',
  'gMMgMMgMMgMMgggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
  'gggmggmggmggmggg',
  'gggmggmggmggmggg',
  'ggmmgmmgmmgmmggg',
  'ggmMgmMgmMgmMggg',
  'gggMggMggMggMggg',
  'ggMMgMMgMMgMMggg',
  'gggggggggggggggg',
]

const TILE_ROAD: readonly string[] = [
  'dddddddddddddddd',
  'ddDddddddddddddd',
  'ddddddddddeddddd',
  'dddddddddddddddd',
  'ddddddddddddDddd',
  'ddddeddddddddddd',
  'dddddddddddddddd',
  'dddddddDdddddddd',
  'dddddddddddddddd',
  'ddeddddddddddddd',
  'dddddddddddDdddd',
  'dddddddddddddddd',
  'ddddDddddddddedd',
  'dddddddddddddddd',
  'ddddddddeddddddd',
  'dddddddddddddddd',
]

const TILE_FLOWERS: readonly string[] = [
  'gggggggggggggggg',
  'gggggggggggggggg',
  'ggggwggggggggggg',
  'gggwywgggggggggg',
  'ggggwgggggggpggg',
  'gggggggggggpopgg',
  'ggggggggggggpggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
  'ggggggyggggggggg',
  'gggggyoygggggggg',
  'ggggggyggggggggg',
  'ggggggggggwggggg',
  'gggggggggwywgggg',
  'ggggggggggwggggg',
  'gggggggggggggggg',
]

const TILE_TREE: readonly string[] = [
  'ggggttttttttgggg',
  'gggtTTvvvTTTtggg',
  'ggtTvvVVvvTTTtgg',
  'gtTTvvvvvvTTTTtg',
  'gtTTvvvvTTTTTTtg',
  'gtTTTTTTTTTTTttg',
  'gtTTTTTTTTTTtttg',
  'gtTTTTTTTTtttttg',
  'ggtTTTTTTttttttg',
  'gggtTTTTttttttgg',
  'ggggtttttttttggg',
  'gggssstttttsssgg',
  'ggssssskkksssssg',
  'ggssssskkksssssg',
  'gggsssskkkssssgg',
  'ggggsssssssssggg',
]

const TILE_RIVER_TOP: readonly string[] = [
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
  'BBBBBBBBBBBBBBBB',
  'bbbbbbbbbbbbbbbb',
  'bbbcccbbbbbbbbbb',
  'bbbbbbbbbbbbbbbb',
  'bbbbbbbbbbcccbbb',
  'bbbbbbbbbbbbbbbb',
  'bbbbbbccbbbbbbbb',
  'bbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbccbb',
  'bbbbbbbbbbbbbbbb',
  'bbccbbbbbbbbbbbb',
  'bbbbbbbbbbbbbbbb',
  'bbbbbbbbccbbbbbb',
  'bbbbbbbbbbbbbbbb',
]

const TILE_RIVER_BOT: readonly string[] = [
  'bbbbbbbbbbbbbbbb',
  'bbbbbbcccbbbbbbb',
  'bbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbccbb',
  'bbbbbbbbbbbbbbbb',
  'bbcccbbbbbbbbbbb',
  'bbbbbbbbbbbbbbbb',
  'bbbbbbbbccbbbbbb',
  'bbbbbbbbbbbbbbbb',
  'bbbbccbbbbbbbbbb',
  'bbbbbbbbbbbbbbbb',
  'bbbbbbbbbbcccbbb',
  'bbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbbbbb',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
]

const TILE_BRIDGE: readonly string[] = [
  'rrruuuuuuuuuurrr',
  'rrruuuuuuuuuurrr',
  'rrrUUUUUUUUUUrrr',
  'rrruuuuuuuuuurrr',
  'rrruuuuuuuuuurrr',
  'rrrUUUUUUUUUUrrr',
  'rrruuuuuuuuuurrr',
  'rrruuuuuuuuuurrr',
  'rrrUUUUUUUUUUrrr',
  'rrruuuuuuuuuurrr',
  'rrruuuuuuuuuurrr',
  'rrrUUUUUUUUUUrrr',
  'rrruuuuuuuuuurrr',
  'rrruuuuuuuuuurrr',
  'rrrUUUUUUUUUUrrr',
  'rrruuuuuuuuuurrr',
]

const TILE_FENCE: readonly string[] = [
  'gggggggggggggggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
  'ggWWggggWWggggWW',
  'ggWWggggWWggggWW',
  'WWffWWWWffWWWWff',
  'WWffWWWWffWWWWff',
  'ggWWggggWWggggWW',
  'ggWWggggWWggggWW',
  'WWffWWWWffWWWWff',
  'WWffWWWWffWWWWff',
  'ggWWggggWWggggWW',
  'ggFFggggFFggggFF',
  'gggggggggggggggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
]

const TILE_LEDGE: readonly string[] = [
  'gggggggggggggggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
  'hhhhhhhhhhhhhhhh',
  'HHHHHHHHHHHHHHHH',
  'HHHHHHHHHHHHHHHH',
  'jjjjjjjjjjjjjjjj',
  'ssssssssssssssss',
  'gggggggggggggggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
]

const TILE_ROCK: readonly string[] = [
  'gggggggggggggggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
  'gggggqqqqqqggggg',
  'ggggqQQQQqqqgggg',
  'gggqQQQQqqqqqggg',
  'gggqQQqqqqqqqggg',
  'gggqqqqqqqqqzggg',
  'gggqqqqqqqqzzggg',
  'gggqqqqqqqzzzggg',
  'ggggqzzzzzzzgggg',
  'gggggzzzzzzggggg',
  'gggggssssssggggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
]

const TILE_SIGN: readonly string[] = [
  'gggggggggggggggg',
  'gggggggggggggggg',
  'gggkkkkkkkkkkggg',
  'ggknnnnnnnnnnkgg',
  'ggknkkkkkkkknkgg',
  'ggknnnnnnnnnnkgg',
  'ggknkkkkknnnnkgg',
  'ggknnnnnnnnnnkgg',
  'gggkkkkkkkkkkggg',
  'gggggggkkggggggg',
  'gggggggkkggggggg',
  'gggggggkkggggggg',
  'gggggggkkggggggg',
  'ggggggskksgggggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
]

const TILE_MAILBOX: readonly string[] = [
  'gggggggggggggggg',
  'gggggggggggggggg',
  'gggggRRRRRRggggg',
  'ggggRRRRRRRRgggg',
  'ggggRRRRRRwRgggg',
  'ggggRRRRRRRRgggg',
  'ggggRRRRRRRRgggg',
  'gggggggkkggggggg',
  'gggggggkkggggggg',
  'gggggggkkggggggg',
  'gggggggkkggggggg',
  'gggggggkkggggggg',
  'ggggggskksgggggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
]

const TILE_NPC: readonly string[] = [
  'gggggggggggggggg',
  'gggggKKKKKKggggg',
  'gggggKKKKKKggggg',
  'gggggSSSSSSggggg',
  'gggggSxSSxSggggg',
  'gggggSSSSSSggggg',
  'gggggOOOOOOggggg',
  'ggggOOOOOOOOgggg',
  'ggggOOOOOOOOgggg',
  'gggggOOOOOOggggg',
  'gggggOOOOOOggggg',
  'gggggKKggKKggggg',
  'ggggsKKssKKsgggg',
  'ggggssssssssgggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
]

export const VILLAGE_TILES = {
  GRASS_A: TILE_GRASS_A,
  GRASS_B: TILE_GRASS_B,
  TALL_GRASS: TILE_TALL_GRASS,
  ROAD: TILE_ROAD,
  FLOWERS: TILE_FLOWERS,
  TREE: TILE_TREE,
  RIVER_TOP: TILE_RIVER_TOP,
  RIVER_BOT: TILE_RIVER_BOT,
  BRIDGE: TILE_BRIDGE,
  FENCE: TILE_FENCE,
  LEDGE: TILE_LEDGE,
  ROCK: TILE_ROCK,
  SIGN: TILE_SIGN,
  MAILBOX: TILE_MAILBOX,
  NPC: TILE_NPC,
} as const

function drawMatrix(
  ctx: CanvasRenderingContext2D,
  art: readonly string[],
  palette: Readonly<Record<string, string>>,
  ox: number,
  oy: number,
) {
  for (let y = 0; y < art.length; y++) {
    const row = art[y]
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]
      if (ch === '.') continue
      const color = palette[ch]
      if (!color) continue
      ctx.fillStyle = color
      ctx.fillRect(ox + x, oy + y, 1, 1)
    }
  }
}

function drawHouse(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  roofMain: string,
  roofStripe: string,
  doorColOffset: number,
) {
  const ox = tx * TILE_PX
  const oy = ty * TILE_PX
  const w = 4 * TILE_PX // 64
  const h = 3 * TILE_PX // 48

  // Background grass under roof edges
  for (let dy = 0; dy < 3; dy++) {
    for (let dx = 0; dx < 4; dx++) {
      drawMatrix(ctx, TILE_GRASS_A, VILLAGE_PALETTE, (tx + dx) * TILE_PX, (ty + dy) * TILE_PX)
    }
  }

  // Trapezoidal striped shingle roof (22 px tall)
  const roofH = 22
  for (let y = 0; y < roofH; y++) {
    const inset = Math.max(0, Math.floor(((roofH - 1 - y) / roofH) * 6))
    ctx.fillStyle = y % 4 === 3 ? roofStripe : roofMain
    ctx.fillRect(ox + inset, oy + y, w - inset * 2, 1)
  }

  // Cream wall with outline
  const wallY = oy + roofH
  const wallH = h - roofH
  ctx.fillStyle = '#786450'
  ctx.fillRect(ox + 2, wallY, w - 4, wallH)
  ctx.fillStyle = '#f0e8d6'
  ctx.fillRect(ox + 3, wallY, w - 6, wallH - 1)

  // Left and right blue windows
  const drawWindow = (wx: number, wy: number) => {
    ctx.fillStyle = '#3c4c64'
    ctx.fillRect(wx, wy, 10, 10)
    ctx.fillStyle = '#78bef0'
    ctx.fillRect(wx + 1, wy + 1, 8, 8)
    ctx.fillStyle = '#b8e2ff'
    ctx.fillRect(wx + 2, wy + 2, 3, 2)
  }
  drawWindow(ox + 6, wallY + 11)
  drawWindow(ox + w - 16, wallY + 11)

  // Wooden door aligned to doorColOffset
  const doorX = ox + doorColOffset * TILE_PX + 2
  const doorY = wallY + 11
  ctx.fillStyle = '#5c381e'
  ctx.fillRect(doorX, doorY, 12, wallH - 12)
  ctx.fillStyle = '#8c5a34'
  ctx.fillRect(doorX + 1, doorY + 1, 10, wallH - 13)
  ctx.fillStyle = '#fadc5a'
  ctx.fillRect(doorX + 8, doorY + 7, 2, 2)
}

// Pixelated "SHOP" letters (4x7 each, 19x7 total)
const STORE_LETTERS_EN: readonly string[] = [
  '0111010010011001110',
  '1000010010100101001',
  '1000010010100101001',
  '0110011110100101110',
  '0001010010100101000',
  '0001010010100101000',
  '1110010010011001000',
]

// Pixelated "LOJA" letters for pt-BR (same 19x7 grid)
const STORE_LETTERS_PT: readonly string[] = [
  '1000001100000100110',
  '1000010010000101001',
  '1000010010000101001',
  '1000010010000101111',
  '1000010010000101001',
  '1000010010100101001',
  '1111001100011001001',
]

/** Store sign letters for the given locale (pt-BR draws LOJA, everything else SHOP). */
function storeLetters(locale: string | undefined): readonly string[] {
  return locale?.startsWith('pt') ? STORE_LETTERS_PT : STORE_LETTERS_EN
}

function drawShop(ctx: CanvasRenderingContext2D, tx: number, ty: number, locale?: string) {
  const STORE_LETTERS = storeLetters(locale)
  const ox = tx * TILE_PX
  const oy = ty * TILE_PX
  const w = 6 * TILE_PX // 96
  const h = 4 * TILE_PX // 64

  // Blue top header band (16 px)
  ctx.fillStyle = '#466ec8'
  ctx.fillRect(ox, oy, w, 16)
  ctx.fillStyle = '#3252a0'
  ctx.fillRect(ox, oy, w, 1)

  // Yellow store sign
  const signW = 54
  const signH = 12
  const signX = ox + Math.floor((w - signW) / 2)
  const signY = oy + 2
  ctx.fillStyle = '#fadc5a'
  ctx.fillRect(signX, signY, signW, signH)

  // Draw the sign letters centered at 2x width inside 54x12
  const textW = STORE_LETTERS[0].length * 2
  const textX = signX + Math.floor((signW - textW) / 2)
  const textY = signY + 2
  ctx.fillStyle = '#242c54'
  for (let y = 0; y < STORE_LETTERS.length; y++) {
    for (let x = 0; x < STORE_LETTERS[y].length; x++) {
      if (STORE_LETTERS[y][x] === '1') {
        ctx.fillRect(textX + x * 2, textY + y, 2, 1)
      }
    }
  }

  // Red and white striped awning (8 px)
  const awningY = oy + 16
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e65050' : '#fafafa'
    ctx.fillRect(ox + i * 8, awningY, 8, 7)
    ctx.fillStyle = i % 2 === 0 ? '#b83232' : '#d8d8e4'
    ctx.fillRect(ox + i * 8, awningY + 7, 8, 1)
  }

  // Store wall
  const wallY = oy + 24
  const wallH = h - 24
  ctx.fillStyle = '#505064'
  ctx.fillRect(ox + 1, wallY, w - 2, wallH)
  ctx.fillStyle = '#e8e4f0'
  ctx.fillRect(ox + 2, wallY, w - 4, wallH - 1)

  // Left display window featuring the Nebula console
  const win1X = ox + 7
  const win1Y = wallY + 5
  ctx.fillStyle = '#3c3c5a'
  ctx.fillRect(win1X, win1Y, 20, 17)
  ctx.fillStyle = '#96d2fa'
  ctx.fillRect(win1X + 1, win1Y + 1, 18, 15)
  // Mini Nebula inside the window
  ctx.fillStyle = '#2e2252'
  ctx.fillRect(win1X + 5, win1Y + 4, 10, 9)
  ctx.fillStyle = '#9b5de5'
  ctx.fillRect(win1X + 6, win1Y + 5, 8, 7)
  ctx.fillStyle = '#38e4d8'
  ctx.fillRect(win1X + 9, win1Y + 7, 2, 2)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(win1X + 10, win1Y + 7, 1, 1)

  // Right display window
  const win2X = ox + w - 27
  const win2Y = wallY + 5
  ctx.fillStyle = '#3c3c5a'
  ctx.fillRect(win2X, win2Y, 20, 17)
  ctx.fillStyle = '#96d2fa'
  ctx.fillRect(win2X + 1, win2Y + 1, 18, 15)
  ctx.fillStyle = '#d4efff'
  ctx.fillRect(win2X + 3, win2Y + 3, 5, 3)

  // Double glass door at D = (28, 19) -> offset (DOOR.x - tx) = 2
  const doorX = ox + (DOOR.x - tx) * TILE_PX + 1
  const doorY = oy + (DOOR.y - ty) * TILE_PX + 1
  ctx.fillStyle = '#3c3c5a'
  ctx.fillRect(doorX, doorY, 14, 15)
  ctx.fillStyle = '#78bef0'
  ctx.fillRect(doorX + 1, doorY + 1, 5, 13)
  ctx.fillRect(doorX + 8, doorY + 1, 5, 13)
  ctx.fillStyle = '#d4efff'
  ctx.fillRect(doorX + 2, doorY + 2, 2, 3)
  ctx.fillRect(doorX + 9, doorY + 2, 2, 3)
}

const isRoadLike = (ch: string | null) => ch === '=' || ch === 'b' || ch === 'D'

/** Renders the complete static map (528x352 px) once onto the canvas. */
export function renderVillageCanvas(
  canvas: HTMLCanvasElement,
  opts: { showHeroAtStart?: boolean; locale?: string } = {},
) {
  canvas.width = MAP_PIXEL_W
  canvas.height = MAP_PIXEL_H
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.imageSmoothingEnabled = false

  for (let y = 0; y < VILLAGE_HEIGHT; y++) {
    for (let x = 0; x < VILLAGE_WIDTH; x++) {
      const ch = VILLAGE_MAP[y][x]
      const ox = x * TILE_PX
      const oy = y * TILE_PX
      const grassTile = (x * 7 + y * 13) % 3 === 0 ? TILE_GRASS_B : TILE_GRASS_A

      if (ch === 'P' || ch === 'H' || ch === 'L' || ch === 'D') {
        drawMatrix(ctx, grassTile, VILLAGE_PALETTE, ox, oy)
        continue
      }

      switch (ch) {
        case '.':
          drawMatrix(ctx, grassTile, VILLAGE_PALETTE, ox, oy)
          break
        case ',':
          drawMatrix(ctx, TILE_TALL_GRASS, VILLAGE_PALETTE, ox, oy)
          break
        case '=':
          drawMatrix(ctx, TILE_ROAD, VILLAGE_PALETTE, ox, oy)
          // Soft border where road meets grass
          ctx.fillStyle = VILLAGE_PALETTE.E
          if (!isRoadLike(tileAt(x, y - 1))) ctx.fillRect(ox, oy, TILE_PX, 1)
          if (!isRoadLike(tileAt(x, y + 1))) ctx.fillRect(ox, oy + TILE_PX - 1, TILE_PX, 1)
          if (!isRoadLike(tileAt(x - 1, y))) ctx.fillRect(ox, oy, 1, TILE_PX)
          if (!isRoadLike(tileAt(x + 1, y))) ctx.fillRect(ox + TILE_PX - 1, oy, 1, TILE_PX)
          break
        case 'f':
          drawMatrix(ctx, TILE_FLOWERS, VILLAGE_PALETTE, ox, oy)
          break
        case 'T':
          drawMatrix(ctx, TILE_TREE, VILLAGE_PALETTE, ox, oy)
          break
        case '~':
          drawMatrix(ctx, y === 9 ? TILE_RIVER_TOP : TILE_RIVER_BOT, VILLAGE_PALETTE, ox, oy)
          break
        case 'b':
          drawMatrix(ctx, TILE_BRIDGE, VILLAGE_PALETTE, ox, oy)
          break
        case 'F':
          drawMatrix(ctx, TILE_FENCE, VILLAGE_PALETTE, ox, oy)
          break
        case '_':
          drawMatrix(ctx, TILE_LEDGE, VILLAGE_PALETTE, ox, oy)
          break
        case 'r':
          drawMatrix(ctx, TILE_ROCK, VILLAGE_PALETTE, ox, oy)
          break
        case 's':
          drawMatrix(ctx, TILE_SIGN, VILLAGE_PALETTE, ox, oy)
          break
        case 'o':
          drawMatrix(ctx, TILE_MAILBOX, VILLAGE_PALETTE, ox, oy)
          break
        case 'n':
          drawMatrix(ctx, TILE_NPC, VILLAGE_PALETTE, ox, oy)
          break
        default:
          drawMatrix(ctx, grassTile, VILLAGE_PALETTE, ox, oy)
      }
    }
  }

  // Multi-tile buildings
  drawHouse(ctx, 3, 2, '#d64840', '#a4160e', 2) // Player house (door at x=5)
  drawHouse(ctx, 14, 2, '#409678', '#0e6446', 2) // Neighbor house (door at x=16)
  drawShop(ctx, 26, 16, opts.locale) // Store (6x4, door D at x=28, y=19)

  // Optional: hero standing at start (used in the host overview)
  if (opts.showHeroAtStart) {
    const hx = START.x * TILE_PX
    const hy = START.y * TILE_PX
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)'
    ctx.fillRect(hx + 4, hy + 13, 8, 3)
    drawMatrix(ctx, HERO_BAIXO_A, HERO_PALETTE, hx, hy)
  }
}

/** Simplified colors per tile type for the Round 1 minimap. */
export const MINIMAP_TILE_COLORS: Readonly<Record<string, string>> = {
  '.': '#68b860', // grass
  ',': '#4e9c4c', // tall grass
  f: '#68b860', // flowers
  _: '#448646', // ledge
  '=': '#ecd396', // dirt road
  b: '#c68246', // wooden bridge
  '~': '#3c86d8', // water / river
  T: '#246438', // tree
  F: '#68b860', // fence
  r: '#7c7e8a', // rock
  s: '#68b860', // sign
  o: '#68b860', // mailbox
  n: '#68b860', // villager
  P: '#d84e44', // player house
  H: '#449e82', // neighbor house
  L: '#4a74d4', // store
  D: '#ffd84d', // highlighted store door
}

/** Renders the simplified static minimap (33x22 native px, 1 px per tile) once onto the canvas. */
export function renderVillageMinimapCanvas(canvas: HTMLCanvasElement) {
  canvas.width = VILLAGE_WIDTH
  canvas.height = VILLAGE_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.imageSmoothingEnabled = false

  for (let y = 0; y < VILLAGE_HEIGHT; y++) {
    for (let x = 0; x < VILLAGE_WIDTH; x++) {
      const ch = VILLAGE_MAP[y][x]
      ctx.fillStyle = MINIMAP_TILE_COLORS[ch] ?? '#68b860'
      ctx.fillRect(x, y, 1, 1)
    }
  }
}

/* ---------- Round 2 15x10 scene (reusing Round 1 tiles and style) ---------- */

/** Mailbox with flag down (16x16, transparent background). */
export const MAILBOX_DOWN: readonly string[] = [
  '................',
  '................',
  '................',
  '....RRRRRR......',
  '...RRRRRRRR.....',
  '...RRRRRRwR.....',
  '...RRRRRyyy.....',
  '...RRRRRRRR.....',
  '......kk........',
  '......kk........',
  '......kk........',
  '......kk........',
  '......kk........',
  '.....skks.......',
  '................',
  '................',
]

/** Mailbox with yellow flag raised when a letter arrives (16x16, transparent background). */
export const MAILBOX_UP: readonly string[] = [
  '..........yy....',
  '..........yy....',
  '..........yo....',
  '....RRRRRRy.....',
  '...RRRRRRRy.....',
  '...RRRRRRwR.....',
  '...RRRRRRRR.....',
  '...RRRRRRRR.....',
  '......kk........',
  '......kk........',
  '......kk........',
  '......kk........',
  '......kk........',
  '.....skks.......',
  '................',
  '................',
]

function drawHouse3x2(ctx: CanvasRenderingContext2D, tx: number, ty: number, roofMain: string, roofStripe: string) {
  const ox = tx * TILE_PX
  const oy = ty * TILE_PX
  const w = 3 * TILE_PX // 48
  const h = 2 * TILE_PX // 32

  // Trapezoidal striped shingle roof (14 px)
  const roofH = 14
  for (let y = 0; y < roofH; y++) {
    const inset = Math.max(0, Math.floor(((roofH - 1 - y) / roofH) * 5))
    ctx.fillStyle = y % 3 === 2 ? roofStripe : roofMain
    ctx.fillRect(ox + inset, oy + y, w - inset * 2, 1)
  }

  // Cream wall with outline (18 px)
  const wallY = oy + roofH
  const wallH = h - roofH
  ctx.fillStyle = '#786450'
  ctx.fillRect(ox + 2, wallY, w - 4, wallH)
  ctx.fillStyle = '#f0e8d6'
  ctx.fillRect(ox + 3, wallY, w - 6, wallH - 1)

  // Left blue window
  const wx = ox + 7
  const wy = wallY + 4
  ctx.fillStyle = '#3c4c64'
  ctx.fillRect(wx, wy, 8, 8)
  ctx.fillStyle = '#78bef0'
  ctx.fillRect(wx + 1, wy + 1, 6, 6)
  ctx.fillStyle = '#b8e2ff'
  ctx.fillRect(wx + 2, wy + 2, 2, 2)

  // Wooden door to the right of the window
  const doorX = ox + 20
  const doorY = wallY + 4
  ctx.fillStyle = '#5c381e'
  ctx.fillRect(doorX, doorY, 10, wallH - 4)
  ctx.fillStyle = '#8c5a34'
  ctx.fillRect(doorX + 1, doorY + 1, 8, wallH - 6)
  ctx.fillStyle = '#fadc5a'
  ctx.fillRect(doorX + 6, doorY + 6, 2, 2)
}

function drawShop4x3(ctx: CanvasRenderingContext2D, tx: number, ty: number, locale?: string) {
  const STORE_LETTERS = storeLetters(locale)
  const ox = tx * TILE_PX
  const oy = ty * TILE_PX
  const w = 4 * TILE_PX // 64
  const h = 3 * TILE_PX // 48

  // Blue top band (12 px)
  ctx.fillStyle = '#466ec8'
  ctx.fillRect(ox, oy, w, 12)
  ctx.fillStyle = '#3252a0'
  ctx.fillRect(ox, oy, w, 1)

  // Yellow store sign using the same pixel letters as Round 1
  const signW = 28
  const signH = 9
  const signX = ox + Math.floor((w - signW) / 2)
  const signY = oy + 2
  ctx.fillStyle = '#fadc5a'
  ctx.fillRect(signX, signY, signW, signH)

  const textW = STORE_LETTERS[0].length
  const textX = signX + Math.floor((signW - textW) / 2)
  const textY = signY + 1
  ctx.fillStyle = '#242c54'
  for (let y = 0; y < STORE_LETTERS.length; y++) {
    for (let x = 0; x < STORE_LETTERS[y].length; x++) {
      if (STORE_LETTERS[y][x] === '1') {
        ctx.fillRect(textX + x, textY + y, 1, 1)
      }
    }
  }

  // Red and white striped awning (7 px)
  const awningY = oy + 12
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e65050' : '#fafafa'
    ctx.fillRect(ox + i * 8, awningY, 8, 6)
    ctx.fillStyle = i % 2 === 0 ? '#b83232' : '#d8d8e4'
    ctx.fillRect(ox + i * 8, awningY + 6, 8, 1)
  }

  // Store wall (29 px)
  const wallY = oy + 19
  const wallH = h - 19
  ctx.fillStyle = '#505064'
  ctx.fillRect(ox + 1, wallY, w - 2, wallH)
  ctx.fillStyle = '#e8e4f0'
  ctx.fillRect(ox + 2, wallY, w - 4, wallH - 1)

  // Left display window with mini Nebula console
  const win1X = ox + 5
  const win1Y = wallY + 5
  ctx.fillStyle = '#3c3c5a'
  ctx.fillRect(win1X, win1Y, 16, 15)
  ctx.fillStyle = '#96d2fa'
  ctx.fillRect(win1X + 1, win1Y + 1, 14, 13)
  ctx.fillStyle = '#2e2252'
  ctx.fillRect(win1X + 4, win1Y + 3, 8, 8)
  ctx.fillStyle = '#9b5de5'
  ctx.fillRect(win1X + 5, win1Y + 4, 6, 6)
  ctx.fillStyle = '#38e4d8'
  ctx.fillRect(win1X + 7, win1Y + 6, 2, 2)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(win1X + 8, win1Y + 6, 1, 1)

  // Center double glass door (aligned with R2_SHOP_DOOR.x = 8)
  const doorX = ox + 25
  const doorY = wallY + 11
  ctx.fillStyle = '#3c3c5a'
  ctx.fillRect(doorX, doorY, 14, wallH - 12)
  ctx.fillStyle = '#78bef0'
  ctx.fillRect(doorX + 1, doorY + 1, 5, wallH - 14)
  ctx.fillRect(doorX + 8, doorY + 1, 5, wallH - 14)
  ctx.fillStyle = '#d4efff'
  ctx.fillRect(doorX + 2, doorY + 2, 2, 3)
  ctx.fillRect(doorX + 9, doorY + 2, 2, 3)

  // Right display window
  const win2X = ox + 43
  const win2Y = wallY + 5
  ctx.fillStyle = '#3c3c5a'
  ctx.fillRect(win2X, win2Y, 16, 15)
  ctx.fillStyle = '#96d2fa'
  ctx.fillRect(win2X + 1, win2Y + 1, 14, 13)
  ctx.fillStyle = '#d4efff'
  ctx.fillRect(win2X + 3, win2Y + 3, 4, 3)
}

const isR2RoadOrShop = (ch: string | null) => ch === '=' || ch === 'L'

/** Renders the static 15x10 Round 2 background (240x160 px) once onto the canvas. */
export function renderVillageR2Canvas(canvas: HTMLCanvasElement, locale?: string) {
  canvas.width = R2_PIXEL_W
  canvas.height = R2_PIXEL_H
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.imageSmoothingEnabled = false

  for (let y = 0; y < R2_HEIGHT; y++) {
    for (let x = 0; x < R2_WIDTH; x++) {
      const ch = R2_MAP[y][x]
      const ox = x * TILE_PX
      const oy = y * TILE_PX
      const grassTile = (x * 7 + y * 13) % 3 === 0 ? TILE_GRASS_B : TILE_GRASS_A

      if (ch === 'T') {
        drawMatrix(ctx, TILE_TREE, VILLAGE_PALETTE, ox, oy)
      } else if (ch === '=') {
        drawMatrix(ctx, TILE_ROAD, VILLAGE_PALETTE, ox, oy)
        ctx.fillStyle = VILLAGE_PALETTE.E
        if (!isR2RoadOrShop(r2TileAt(x, y - 1))) ctx.fillRect(ox, oy, TILE_PX, 1)
        if (!isR2RoadOrShop(r2TileAt(x, y + 1))) ctx.fillRect(ox, oy + TILE_PX - 1, TILE_PX, 1)
        if (!isR2RoadOrShop(r2TileAt(x - 1, y))) ctx.fillRect(ox, oy, 1, TILE_PX)
        if (!isR2RoadOrShop(r2TileAt(x + 1, y))) ctx.fillRect(ox + TILE_PX - 1, oy, 1, TILE_PX)
      } else {
        drawMatrix(ctx, grassTile, VILLAGE_PALETTE, ox, oy)
      }
    }
  }

  for (const house of R2_HOUSES) {
    drawHouse3x2(ctx, house.tx, house.ty, house.roofMain, house.roofStripe)
  }
  drawShop4x3(ctx, 6, 4, locale)
}
