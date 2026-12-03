import { describe, expect, it } from 'vitest'

import { R3_ARRIVAL_PRODUCT_IDS, R3_PRODUCT_IDS } from '../../lib/game'
import { compileSpriteRuns } from './PixelSprite'
import {
  ALL_SPRITES,
  ENVELOPE_8X6,
  ENVELOPE_PALETTE,
  HEROI_FRAMES,
  HEROI_PALETTE,
  LOJA,
  LOJA_ABERTA,
  NEBULA,
  PRODUTO_GENERICO,
  productMiniIcon,
  R3_PRODUCT_ICONS,
  SHOP_ARROWS,
  SPRITE_PALETTE,
  type SpriteName,
} from './sprites'
import { MAILBOX_DOWN, MAILBOX_UP, MINIMAP_TILE_COLORS, VILA_PALETTE, VILA_TILES } from './vilaTiles'

describe('sprites.ts — consistência das matrizes', () => {
  const entries = Object.entries(ALL_SPRITES) as [SpriteName, readonly string[]][]

  it('contém todos os sprites usados em runtime', () => {
    const required: SpriteName[] = [
      'LOJA',
      'LOJA_ABERTA',
      'NEBULA',
      'CLIENTE_FELIZ',
      'SINO_A',
      'SINO_B',
      'TROFEU',
      'ESTRELA',
      'PRODUTO_GENERICO',
    ]
    for (const name of required) {
      expect(ALL_SPRITES[name], `sprite ${name} ausente`).toBeDefined()
    }
  })

  it('todas as linhas de cada sprite têm o mesmo comprimento (16×16 ou 24×24)', () => {
    for (const [name, art] of entries) {
      expect(art.length, `${name} altura`).toBeGreaterThan(0)
      const width = art[0].length
      expect([16, 24], `${name} largura ${width}`).toContain(width)
      expect(art.length, `${name} deve ser quadrado`).toBe(width)
      for (let y = 0; y < art.length; y++) {
        expect(art[y].length, `${name} linha ${y} (esperado ${width}, obtido ${art[y].length})`).toBe(width)
      }
    }
  })

  it('usa apenas "." (transparente) ou chaves válidas da paleta em todos os sprites', () => {
    const validKeys = new Set(['.', ...Object.keys(SPRITE_PALETTE)])
    for (const [name, art] of entries) {
      let opaquePixels = 0
      for (let y = 0; y < art.length; y++) {
        for (let x = 0; x < art[y].length; x++) {
          const ch = art[y][x]
          expect(validKeys.has(ch), `${name}[${y}][${x}] = "${ch}" fora da paleta`).toBe(true)
          if (ch !== '.') opaquePixels++
        }
      }
      expect(opaquePixels, `${name} precisa ter pixels visíveis`).toBeGreaterThan(0)
    }
  })

  it('LOJA e LOJA_ABERTA são 24×24 e diferentes entre si', () => {
    expect(LOJA.length).toBe(24)
    expect(LOJA_ABERTA.length).toBe(24)
    expect(LOJA).not.toEqual(LOJA_ABERTA)
  })

  it('compileSpriteRuns agrupa pixels contíguos preservando exatamente cada pixel pintado', () => {
    const runs = compileSpriteRuns(NEBULA, SPRITE_PALETTE)
    let rawOpaque = 0
    const painted = new Map<string, string>()

    for (let y = 0; y < NEBULA.length; y++) {
      for (let x = 0; x < NEBULA[y].length; x++) {
        const ch = NEBULA[y][x]
        if (ch !== '.') {
          rawOpaque++
          painted.set(`${x},${y}`, SPRITE_PALETTE[ch])
        }
      }
    }

    // Deve reduzir quantidade de retângulos em relação ao total de pixels opacos
    expect(runs.length).toBeLessThan(rawOpaque)

    // Reconstrução a partir dos runs deve bater 100% com a matriz original
    const reconstructed = new Map<string, string>()
    for (const r of runs) {
      expect(r.width).toBeGreaterThan(0)
      for (let dx = 0; dx < r.width; dx++) {
        const key = `${r.x + dx},${r.y}`
        expect(reconstructed.has(key)).toBe(false)
        reconstructed.set(key, r.fill)
      }
    }
    expect(reconstructed).toEqual(painted)
  })
})

describe('herói da Rodada 1 e tiles da vila', () => {
  it('mantém os 8 quadros do herói 16×16 com paleta válida e direita espelhada da esquerda', () => {
    const validKeys = new Set(['.', ...Object.keys(HEROI_PALETTE)])
    for (const [dir, [frameA, frameB]] of Object.entries(HEROI_FRAMES)) {
      for (const frame of [frameA, frameB]) {
        expect(frame, `herói ${dir}`).toHaveLength(16)
        for (const row of frame) {
          expect(row).toHaveLength(16)
          for (const ch of row) {
            expect(validKeys.has(ch), `herói ${dir} char "${ch}" fora da paleta`).toBe(true)
          }
        }
      }
    }
    const mirror = (art: readonly string[]) => art.map((r) => [...r].reverse().join(''))
    expect(HEROI_FRAMES.right[0]).toEqual(mirror(HEROI_FRAMES.left[0]))
    expect(HEROI_FRAMES.right[1]).toEqual(mirror(HEROI_FRAMES.left[1]))
  })

  it('mantém todos os tiles da vila em 16×16 com chaves válidas da VILA_PALETTE', () => {
    const validKeys = new Set(['.', ...Object.keys(VILA_PALETTE)])
    for (const [name, tile] of Object.entries(VILA_TILES)) {
      expect(tile, `tile ${name}`).toHaveLength(16)
      for (const row of tile) {
        expect(row, `linha de ${name}`).toHaveLength(16)
        for (const ch of row) {
          expect(validKeys.has(ch), `tile ${name} char "${ch}" fora da VILA_PALETTE`).toBe(true)
        }
      }
    }
  })

  it('mantém ENVELOPE_8X6 em 8×6 px e caixas de correio 16×16 com paletas válidas', () => {
    const envKeys = new Set(['.', ...Object.keys(ENVELOPE_PALETTE)])
    expect(ENVELOPE_8X6).toHaveLength(6)
    for (const row of ENVELOPE_8X6) {
      expect(row).toHaveLength(8)
      for (const ch of row) {
        expect(envKeys.has(ch), `ENVELOPE_8X6 char "${ch}" fora da paleta`).toBe(true)
      }
    }

    const vilaKeys = new Set(['.', ...Object.keys(VILA_PALETTE)])
    expect(MAILBOX_DOWN).not.toEqual(MAILBOX_UP)
    for (const sprite of [MAILBOX_DOWN, MAILBOX_UP]) {
      expect(sprite).toHaveLength(16)
      for (const row of sprite) {
        expect(row).toHaveLength(16)
        for (const ch of row) {
          expect(vilaKeys.has(ch), `mailbox char "${ch}" fora da VILA_PALETTE`).toBe(true)
        }
      }
    }
  })

  it('define mini-ícones originais 10×10 distintos para os 6 produtos das casas da Rodada 3', () => {
    const validKeys = new Set(['.', ...Object.keys(SPRITE_PALETTE)])
    const serialized = new Set<string>()
    for (const id of R3_ARRIVAL_PRODUCT_IDS) {
      const icon = R3_PRODUCT_ICONS[id]
      expect(icon, `mini-ícone ausente para ${id}`).toBeDefined()
      expect(productMiniIcon(id)).toBe(icon)
      expect(icon).toHaveLength(10)
      let opaque = 0
      for (const row of icon) {
        expect(row).toHaveLength(10)
        for (const ch of row) {
          expect(validKeys.has(ch), `mini-ícone ${id} char "${ch}" fora da paleta`).toBe(true)
          if (ch !== '.') opaque++
        }
      }
      expect(opaque).toBeGreaterThan(0)
      serialized.add(icon.join('\n'))
    }
    expect(serialized.size).toBe(R3_ARRIVAL_PRODUCT_IDS.length)
    // Produtos extras do catálogo (sem arte própria) caem no ícone genérico.
    for (const id of R3_PRODUCT_IDS) {
      if (R3_PRODUCT_ICONS[id]) continue
      expect(productMiniIcon(id)).toBe(PRODUTO_GENERICO)
    }
  })

  it('define setas pixel-art originais 9×9 distintas para todas as 8 direções da loja e paleta do mini-mapa', () => {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const
    const validKeys = new Set(['.', ...Object.keys(SPRITE_PALETTE)])
    const serialized = new Set<string>()
    for (const dir of dirs) {
      const art = SHOP_ARROWS[dir]
      expect(art, `seta ${dir} ausente`).toBeDefined()
      expect(art, `seta ${dir} altura`).toHaveLength(9)
      let opaque = 0
      for (const row of art) {
        expect(row, `seta ${dir} largura`).toHaveLength(9)
        for (const ch of row) {
          expect(validKeys.has(ch), `seta ${dir} char "${ch}" fora da SPRITE_PALETTE`).toBe(true)
          if (ch !== '.') opaque++
        }
      }
      expect(opaque).toBeGreaterThan(0)
      serialized.add(art.join('\n'))
    }
    expect(serialized.size).toBe(8)

    for (const ch of ['.', ',', '=', '~', 'b', 'T', 'P', 'H', 'L', 'D']) {
      expect(MINIMAP_TILE_COLORS[ch], `cor do mini-mapa ausente para tile "${ch}"`).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })
})
