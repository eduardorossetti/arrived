// Tiles 16×16 em pixel art original e renderizador estático do mapa 33×22 da vila (Rodada 1).

import { DOOR, START, tileAt, VILA_HEIGHT, VILA_MAP, VILA_WIDTH } from '../../lib/vila'
import { R2_HEIGHT, R2_HOUSES, R2_MAP, R2_WIDTH, r2TileAt } from '../../lib/vilaR2'
import { HEROI_BAIXO_A, HEROI_PALETTE } from './sprites'

export const TILE_PX = 16
export const MAP_PIXEL_W = VILA_WIDTH * TILE_PX
export const MAP_PIXEL_H = VILA_HEIGHT * TILE_PX
export const R2_PIXEL_W = R2_WIDTH * TILE_PX
export const R2_PIXEL_H = R2_HEIGHT * TILE_PX

export const VILA_PALETTE: Readonly<Record<string, string>> = {
  g: '#68b860', // grama base
  G: '#58a450', // tufo escuro
  l: '#84cc70', // tufo claro
  m: '#489446', // grama alta média
  M: '#34783c', // grama alta escura
  d: '#dec48c', // estrada de terra
  D: '#c8aa74', // grão escuro terra
  e: '#ebd6a4', // grão claro terra
  E: '#9ea862', // borda da estrada com a grama
  w: '#ffffff', // branco (flor / toldo)
  y: '#fadc5a', // amarelo (flor / placa)
  o: '#fab43c', // miolo flor
  p: '#ff6e6e', // flor coral
  t: '#24683c', // copa árvore escura
  T: '#348848', // copa árvore média
  v: '#58aa5c', // copa árvore clara
  V: '#8cce78', // brilho copa árvore
  s: '#3c7840', // sombra no chão
  k: '#6e4a2c', // madeira escura / tronco
  b: '#4088d8', // água
  B: '#2868b4', // sombra água
  c: '#8cc4f8', // ondulação água
  a: '#e8dcaa', // margem de areia
  u: '#aa7040', // tábua ponte
  U: '#784c28', // fenda ponte
  r: '#603c20', // corrimão ponte
  W: '#fafafa', // cerca branca frente
  f: '#ececec', // cerca branca sombra leve
  F: '#969696', // sombra cerca
  h: '#549a50', // topo desnível
  H: '#468c48', // face desnível
  j: '#306838', // sombra desnível
  q: '#82828c', // pedra base
  Q: '#b0b0ba', // pedra brilho
  z: '#5c5c68', // pedra sombra
  n: '#c48c50', // madeira clara placa
  R: '#d2463c', // caixa de correio
  K: '#50321e', // cabelo morador
  S: '#f4c8a0', // pele morador
  O: '#dc783c', // túnica morador
  x: '#141414', // olhos morador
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

export const VILA_TILES = {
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

  // Grama de fundo sob as bordas do telhado
  for (let dy = 0; dy < 3; dy++) {
    for (let dx = 0; dx < 4; dx++) {
      drawMatrix(ctx, TILE_GRASS_A, VILA_PALETTE, (tx + dx) * TILE_PX, (ty + dy) * TILE_PX)
    }
  }

  // Telhado trapezoidal com telhas listradas (21 px de altura)
  const roofH = 22
  for (let y = 0; y < roofH; y++) {
    const inset = Math.max(0, Math.floor(((roofH - 1 - y) / roofH) * 6))
    ctx.fillStyle = y % 4 === 3 ? roofStripe : roofMain
    ctx.fillRect(ox + inset, oy + y, w - inset * 2, 1)
  }

  // Parede creme com contorno
  const wallY = oy + roofH
  const wallH = h - roofH
  ctx.fillStyle = '#786450'
  ctx.fillRect(ox + 2, wallY, w - 4, wallH)
  ctx.fillStyle = '#f0e8d6'
  ctx.fillRect(ox + 3, wallY, w - 6, wallH - 1)

  // Janelas azuis esquerda e direita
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

  // Porta de madeira alinhada com a coluna doorColOffset
  const doorX = ox + doorColOffset * TILE_PX + 2
  const doorY = wallY + 11
  ctx.fillStyle = '#5c381e'
  ctx.fillRect(doorX, doorY, 12, wallH - 12)
  ctx.fillStyle = '#8c5a34'
  ctx.fillRect(doorX + 1, doorY + 1, 10, wallH - 13)
  ctx.fillStyle = '#fadc5a'
  ctx.fillRect(doorX + 8, doorY + 7, 2, 2)
}

// Letras pixeladas "LOJA" (5×7 cada)
const LOJA_LETTERS: readonly string[] = [
  '100000111000011001110',
  '100001000100001010001',
  '100001000100001010001',
  '100001000100001011111',
  '100001000101001010001',
  '100001000101001010001',
  '111100111000110010001',
]

function drawShop(ctx: CanvasRenderingContext2D, tx: number, ty: number) {
  const ox = tx * TILE_PX
  const oy = ty * TILE_PX
  const w = 6 * TILE_PX // 96
  const h = 4 * TILE_PX // 64

  // Faixa azul superior (16 px)
  ctx.fillStyle = '#466ec8'
  ctx.fillRect(ox, oy, w, 16)
  ctx.fillStyle = '#3252a0'
  ctx.fillRect(ox, oy, w, 1)

  // Placa amarela "LOJA"
  const signW = 54
  const signH = 12
  const signX = ox + Math.floor((w - signW) / 2)
  const signY = oy + 2
  ctx.fillStyle = '#fadc5a'
  ctx.fillRect(signX, signY, signW, signH)

  // Desenha "LOJA" em 2× de altura/largura? 21×7 cabe folgado em 54×12 (escala 2×1 ou 1×1 centralizado)
  const textW = LOJA_LETTERS[0].length * 2
  const textX = signX + Math.floor((signW - textW) / 2)
  const textY = signY + 2
  ctx.fillStyle = '#242c54'
  for (let y = 0; y < LOJA_LETTERS.length; y++) {
    for (let x = 0; x < LOJA_LETTERS[y].length; x++) {
      if (LOJA_LETTERS[y][x] === '1') {
        ctx.fillRect(textX + x * 2, textY + y, 2, 1)
      }
    }
  }

  // Toldo listrado vermelho e branco (8 px)
  const awningY = oy + 16
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e65050' : '#fafafa'
    ctx.fillRect(ox + i * 8, awningY, 8, 7)
    ctx.fillStyle = i % 2 === 0 ? '#b83232' : '#d8d8e4'
    ctx.fillRect(ox + i * 8, awningY + 7, 8, 1)
  }

  // Parede da loja
  const wallY = oy + 24
  const wallH = h - 24
  ctx.fillStyle = '#505064'
  ctx.fillRect(ox + 1, wallY, w - 2, wallH)
  ctx.fillStyle = '#e8e4f0'
  ctx.fillRect(ox + 2, wallY, w - 4, wallH - 1)

  // Vitrine esquerda com o Console Nébula em destaque
  const win1X = ox + 7
  const win1Y = wallY + 5
  ctx.fillStyle = '#3c3c5a'
  ctx.fillRect(win1X, win1Y, 20, 17)
  ctx.fillStyle = '#96d2fa'
  ctx.fillRect(win1X + 1, win1Y + 1, 18, 15)
  // Mini Nébula dentro da vitrine
  ctx.fillStyle = '#2e2252'
  ctx.fillRect(win1X + 5, win1Y + 4, 10, 9)
  ctx.fillStyle = '#9b5de5'
  ctx.fillRect(win1X + 6, win1Y + 5, 8, 7)
  ctx.fillStyle = '#38e4d8'
  ctx.fillRect(win1X + 9, win1Y + 7, 2, 2)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(win1X + 10, win1Y + 7, 1, 1)

  // Vitrine direita
  const win2X = ox + w - 27
  const win2Y = wallY + 5
  ctx.fillStyle = '#3c3c5a'
  ctx.fillRect(win2X, win2Y, 20, 17)
  ctx.fillStyle = '#96d2fa'
  ctx.fillRect(win2X + 1, win2Y + 1, 18, 15)
  ctx.fillStyle = '#d4efff'
  ctx.fillRect(win2X + 3, win2Y + 3, 5, 3)

  // Porta de vidro dupla em D = (28, 19) -> offset (DOOR.x - tx) = 2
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

/** Renderiza o mapa estático completo (528×352 px) uma única vez no canvas. */
export function renderVilaCanvas(canvas: HTMLCanvasElement, opts: { showHeroAtStart?: boolean } = {}) {
  canvas.width = MAP_PIXEL_W
  canvas.height = MAP_PIXEL_H
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.imageSmoothingEnabled = false

  for (let y = 0; y < VILA_HEIGHT; y++) {
    for (let x = 0; x < VILA_WIDTH; x++) {
      const ch = VILA_MAP[y][x]
      const ox = x * TILE_PX
      const oy = y * TILE_PX
      const grassTile = (x * 7 + y * 13) % 3 === 0 ? TILE_GRASS_B : TILE_GRASS_A

      if (ch === 'P' || ch === 'H' || ch === 'L' || ch === 'D') {
        drawMatrix(ctx, grassTile, VILA_PALETTE, ox, oy)
        continue
      }

      switch (ch) {
        case '.':
          drawMatrix(ctx, grassTile, VILA_PALETTE, ox, oy)
          break
        case ',':
          drawMatrix(ctx, TILE_TALL_GRASS, VILA_PALETTE, ox, oy)
          break
        case '=':
          drawMatrix(ctx, TILE_ROAD, VILA_PALETTE, ox, oy)
          // Borda suave onde a estrada encontra a grama (como em camera_trilha.png)
          ctx.fillStyle = VILA_PALETTE.E
          if (!isRoadLike(tileAt(x, y - 1))) ctx.fillRect(ox, oy, TILE_PX, 1)
          if (!isRoadLike(tileAt(x, y + 1))) ctx.fillRect(ox, oy + TILE_PX - 1, TILE_PX, 1)
          if (!isRoadLike(tileAt(x - 1, y))) ctx.fillRect(ox, oy, 1, TILE_PX)
          if (!isRoadLike(tileAt(x + 1, y))) ctx.fillRect(ox + TILE_PX - 1, oy, 1, TILE_PX)
          break
        case 'f':
          drawMatrix(ctx, TILE_FLOWERS, VILA_PALETTE, ox, oy)
          break
        case 'T':
          drawMatrix(ctx, TILE_TREE, VILA_PALETTE, ox, oy)
          break
        case '~':
          drawMatrix(ctx, y === 9 ? TILE_RIVER_TOP : TILE_RIVER_BOT, VILA_PALETTE, ox, oy)
          break
        case 'b':
          drawMatrix(ctx, TILE_BRIDGE, VILA_PALETTE, ox, oy)
          break
        case 'F':
          drawMatrix(ctx, TILE_FENCE, VILA_PALETTE, ox, oy)
          break
        case '_':
          drawMatrix(ctx, TILE_LEDGE, VILA_PALETTE, ox, oy)
          break
        case 'r':
          drawMatrix(ctx, TILE_ROCK, VILA_PALETTE, ox, oy)
          break
        case 's':
          drawMatrix(ctx, TILE_SIGN, VILA_PALETTE, ox, oy)
          break
        case 'o':
          drawMatrix(ctx, TILE_MAILBOX, VILA_PALETTE, ox, oy)
          break
        case 'n':
          drawMatrix(ctx, TILE_NPC, VILA_PALETTE, ox, oy)
          break
        default:
          drawMatrix(ctx, grassTile, VILA_PALETTE, ox, oy)
      }
    }
  }

  // Prédios multi-tile
  drawHouse(ctx, 3, 2, '#d64840', '#a4160e', 2) // Casa do jogador (porta em x=5)
  drawHouse(ctx, 14, 2, '#409678', '#0e6446', 2) // Casa vizinha (porta em x=16)
  drawShop(ctx, 26, 16) // Loja (6×4, porta D em x=28, y=19)

  // Opcional: herói parado no início (usado na visão geral do telão)
  if (opts.showHeroAtStart) {
    const hx = START.x * TILE_PX
    const hy = START.y * TILE_PX
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)'
    ctx.fillRect(hx + 4, hy + 13, 8, 3)
    drawMatrix(ctx, HEROI_BAIXO_A, HEROI_PALETTE, hx, hy)
  }
}

/** Cores simplificadas por tipo de tile para o mini-mapa da Rodada 1. */
export const MINIMAP_TILE_COLORS: Readonly<Record<string, string>> = {
  '.': '#68b860', // grama
  ',': '#4e9c4c', // grama alta
  f: '#68b860', // flores
  _: '#448646', // desnível
  '=': '#ecd396', // estrada de terra
  b: '#c68246', // ponte de madeira
  '~': '#3c86d8', // água / rio
  T: '#246438', // árvore
  F: '#68b860', // cerca
  r: '#7c7e8a', // pedra
  s: '#68b860', // placa
  o: '#68b860', // caixa de correio
  n: '#68b860', // morador
  P: '#d84e44', // casa do jogador
  H: '#449e82', // casa vizinha
  L: '#4a74d4', // loja
  D: '#ffd84d', // porta da loja em destaque
}

/** Renderiza o mini-mapa estático simplificado (33×22 px nativos, 1 px por tile) uma única vez no canvas. */
export function renderVilaMinimapCanvas(canvas: HTMLCanvasElement) {
  canvas.width = VILA_WIDTH
  canvas.height = VILA_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.imageSmoothingEnabled = false

  for (let y = 0; y < VILA_HEIGHT; y++) {
    for (let x = 0; x < VILA_WIDTH; x++) {
      const ch = VILA_MAP[y][x]
      ctx.fillStyle = MINIMAP_TILE_COLORS[ch] ?? '#68b860'
      ctx.fillRect(x, y, 1, 1)
    }
  }
}

/* ---------- Cena 15×10 da Rodada 2 (reaproveitando tiles e estilo da R1) ---------- */

/** Caixa de correio com bandeirinha abaixada (16×16, fundo transparente). */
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

/** Caixa de correio com bandeirinha amarela levantada ao chegar carta (16×16, fundo transparente). */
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

  // Telhado trapezoidal com telhas listradas (14 px)
  const roofH = 14
  for (let y = 0; y < roofH; y++) {
    const inset = Math.max(0, Math.floor(((roofH - 1 - y) / roofH) * 5))
    ctx.fillStyle = y % 3 === 2 ? roofStripe : roofMain
    ctx.fillRect(ox + inset, oy + y, w - inset * 2, 1)
  }

  // Parede creme com contorno (18 px)
  const wallY = oy + roofH
  const wallH = h - roofH
  ctx.fillStyle = '#786450'
  ctx.fillRect(ox + 2, wallY, w - 4, wallH)
  ctx.fillStyle = '#f0e8d6'
  ctx.fillRect(ox + 3, wallY, w - 6, wallH - 1)

  // Janela azul à esquerda
  const wx = ox + 7
  const wy = wallY + 4
  ctx.fillStyle = '#3c4c64'
  ctx.fillRect(wx, wy, 8, 8)
  ctx.fillStyle = '#78bef0'
  ctx.fillRect(wx + 1, wy + 1, 6, 6)
  ctx.fillStyle = '#b8e2ff'
  ctx.fillRect(wx + 2, wy + 2, 2, 2)

  // Porta de madeira à direita da janela
  const doorX = ox + 20
  const doorY = wallY + 4
  ctx.fillStyle = '#5c381e'
  ctx.fillRect(doorX, doorY, 10, wallH - 4)
  ctx.fillStyle = '#8c5a34'
  ctx.fillRect(doorX + 1, doorY + 1, 8, wallH - 6)
  ctx.fillStyle = '#fadc5a'
  ctx.fillRect(doorX + 6, doorY + 6, 2, 2)
}

function drawShop4x3(ctx: CanvasRenderingContext2D, tx: number, ty: number) {
  const ox = tx * TILE_PX
  const oy = ty * TILE_PX
  const w = 4 * TILE_PX // 64
  const h = 3 * TILE_PX // 48

  // Faixa azul superior (12 px)
  ctx.fillStyle = '#466ec8'
  ctx.fillRect(ox, oy, w, 12)
  ctx.fillStyle = '#3252a0'
  ctx.fillRect(ox, oy, w, 1)

  // Placa amarela "LOJA" usando as mesmas letras pixeladas da R1
  const signW = 28
  const signH = 9
  const signX = ox + Math.floor((w - signW) / 2)
  const signY = oy + 2
  ctx.fillStyle = '#fadc5a'
  ctx.fillRect(signX, signY, signW, signH)

  const textW = LOJA_LETTERS[0].length
  const textX = signX + Math.floor((signW - textW) / 2)
  const textY = signY + 1
  ctx.fillStyle = '#242c54'
  for (let y = 0; y < LOJA_LETTERS.length; y++) {
    for (let x = 0; x < LOJA_LETTERS[y].length; x++) {
      if (LOJA_LETTERS[y][x] === '1') {
        ctx.fillRect(textX + x, textY + y, 1, 1)
      }
    }
  }

  // Toldo listrado vermelho e branco (7 px)
  const awningY = oy + 12
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e65050' : '#fafafa'
    ctx.fillRect(ox + i * 8, awningY, 8, 6)
    ctx.fillStyle = i % 2 === 0 ? '#b83232' : '#d8d8e4'
    ctx.fillRect(ox + i * 8, awningY + 6, 8, 1)
  }

  // Parede da loja (29 px)
  const wallY = oy + 19
  const wallH = h - 19
  ctx.fillStyle = '#505064'
  ctx.fillRect(ox + 1, wallY, w - 2, wallH)
  ctx.fillStyle = '#e8e4f0'
  ctx.fillRect(ox + 2, wallY, w - 4, wallH - 1)

  // Vitrine esquerda com o mini Console Nébula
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

  // Porta de vidro dupla no centro (alinhada com R2_SHOP_DOOR.x = 8)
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

  // Vitrine direita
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

/** Renderiza o fundo estático 15×10 (240×160 px) da Rodada 2 uma única vez no canvas. */
export function renderVilaR2Canvas(canvas: HTMLCanvasElement) {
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
        drawMatrix(ctx, TILE_TREE, VILA_PALETTE, ox, oy)
      } else if (ch === '=') {
        drawMatrix(ctx, TILE_ROAD, VILA_PALETTE, ox, oy)
        ctx.fillStyle = VILA_PALETTE.E
        if (!isR2RoadOrShop(r2TileAt(x, y - 1))) ctx.fillRect(ox, oy, TILE_PX, 1)
        if (!isR2RoadOrShop(r2TileAt(x, y + 1))) ctx.fillRect(ox, oy + TILE_PX - 1, TILE_PX, 1)
        if (!isR2RoadOrShop(r2TileAt(x - 1, y))) ctx.fillRect(ox, oy, 1, TILE_PX)
        if (!isR2RoadOrShop(r2TileAt(x + 1, y))) ctx.fillRect(ox + TILE_PX - 1, oy, 1, TILE_PX)
      } else {
        drawMatrix(ctx, grassTile, VILA_PALETTE, ox, oy)
      }
    }
  }

  for (const house of R2_HOUSES) {
    drawHouse3x2(ctx, house.tx, house.ty, house.roofMain, house.roofStripe)
  }
  drawShop4x3(ctx, 6, 4)
}
