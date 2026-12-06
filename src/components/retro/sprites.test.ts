import { describe, expect, it } from 'vitest'

import { R3_ARRIVAL_PRODUCT_IDS, R3_PRODUCT_IDS } from '../../lib/game'
import { compileSpriteRuns } from './PixelSprite'
import {
  ALL_SPRITES,
  ENVELOPE_8X6,
  ENVELOPE_PALETTE,
  GENERIC_PRODUCT,
  HERO_FRAMES,
  HERO_PALETTE,
  NEBULA,
  productMiniIcon,
  R3_PRODUCT_ICONS,
  SHOP_ARROWS,
  SPRITE_PALETTE,
  type SpriteName,
  STORE_FRONT,
  STORE_OPEN,
} from './sprites'
import { MAILBOX_DOWN, MAILBOX_UP, MINIMAP_TILE_COLORS, VILLAGE_PALETTE, VILLAGE_TILES } from './villageTiles'

describe('sprites.ts — grid consistency', () => {
  const entries = Object.entries(ALL_SPRITES) as [SpriteName, readonly string[]][]

  it('contains all runtime sprites', () => {
    const required: SpriteName[] = [
      'STORE_FRONT',
      'STORE_OPEN',
      'NEBULA',
      'HAPPY_CUSTOMER',
      'BELL_A',
      'BELL_B',
      'TROPHY',
      'STAR',
      'GENERIC_PRODUCT',
    ]
    for (const name of required) {
      expect(ALL_SPRITES[name], `missing sprite ${name}`).toBeDefined()
    }
  })

  it('keeps every row of every sprite the same length (16x16 or 24x24)', () => {
    for (const [name, art] of entries) {
      expect(art.length, `${name} height`).toBeGreaterThan(0)
      const width = art[0].length
      expect([16, 24], `${name} width ${width}`).toContain(width)
      expect(art.length, `${name} must be square`).toBe(width)
      for (let y = 0; y < art.length; y++) {
        expect(art[y].length, `${name} row ${y} (expected ${width}, got ${art[y].length})`).toBe(width)
      }
    }
  })

  it('uses only "." (transparent) or valid palette keys in all sprites', () => {
    const validKeys = new Set(['.', ...Object.keys(SPRITE_PALETTE)])
    for (const [name, art] of entries) {
      let opaquePixels = 0
      for (let y = 0; y < art.length; y++) {
        for (let x = 0; x < art[y].length; x++) {
          const ch = art[y][x]
          expect(validKeys.has(ch), `${name}[${y}][${x}] = "${ch}" not in palette`).toBe(true)
          if (ch !== '.') opaquePixels++
        }
      }
      expect(opaquePixels, `${name} must have visible pixels`).toBeGreaterThan(0)
    }
  })

  it('keeps STORE_FRONT and STORE_OPEN at 24x24 and distinct from each other', () => {
    expect(STORE_FRONT.length).toBe(24)
    expect(STORE_OPEN.length).toBe(24)
    expect(STORE_FRONT).not.toEqual(STORE_OPEN)
  })

  it('compileSpriteRuns merges contiguous pixels while preserving every painted pixel', () => {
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

    // Should emit fewer rectangles than total opaque pixels
    expect(runs.length).toBeLessThan(rawOpaque)

    // Reconstructing from runs must match the original grid 100%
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

describe('Round 1 hero and village tiles', () => {
  it('keeps all 8 hero frames at 16x16 with valid palette and right mirrored from left', () => {
    const validKeys = new Set(['.', ...Object.keys(HERO_PALETTE)])
    for (const [dir, [frameA, frameB]] of Object.entries(HERO_FRAMES)) {
      for (const frame of [frameA, frameB]) {
        expect(frame, `hero ${dir}`).toHaveLength(16)
        for (const row of frame) {
          expect(row).toHaveLength(16)
          for (const ch of row) {
            expect(validKeys.has(ch), `hero ${dir} char "${ch}" not in palette`).toBe(true)
          }
        }
      }
    }
    const mirror = (art: readonly string[]) => art.map((r) => [...r].reverse().join(''))
    expect(HERO_FRAMES.right[0]).toEqual(mirror(HERO_FRAMES.left[0]))
    expect(HERO_FRAMES.right[1]).toEqual(mirror(HERO_FRAMES.left[1]))
  })

  it('keeps all village tiles at 16x16 with valid VILLAGE_PALETTE keys', () => {
    const validKeys = new Set(['.', ...Object.keys(VILLAGE_PALETTE)])
    for (const [name, tile] of Object.entries(VILLAGE_TILES)) {
      expect(tile, `tile ${name}`).toHaveLength(16)
      for (const row of tile) {
        expect(row, `row of ${name}`).toHaveLength(16)
        for (const ch of row) {
          expect(validKeys.has(ch), `tile ${name} char "${ch}" not in VILLAGE_PALETTE`).toBe(true)
        }
      }
    }
  })

  it('keeps ENVELOPE_8X6 at 8x6 px and mailboxes at 16x16 with valid palettes', () => {
    const envKeys = new Set(['.', ...Object.keys(ENVELOPE_PALETTE)])
    expect(ENVELOPE_8X6).toHaveLength(6)
    for (const row of ENVELOPE_8X6) {
      expect(row).toHaveLength(8)
      for (const ch of row) {
        expect(envKeys.has(ch), `ENVELOPE_8X6 char "${ch}" not in palette`).toBe(true)
      }
    }

    const villageKeys = new Set(['.', ...Object.keys(VILLAGE_PALETTE)])
    expect(MAILBOX_DOWN).not.toEqual(MAILBOX_UP)
    for (const sprite of [MAILBOX_DOWN, MAILBOX_UP]) {
      expect(sprite).toHaveLength(16)
      for (const row of sprite) {
        expect(row).toHaveLength(16)
        for (const ch of row) {
          expect(villageKeys.has(ch), `mailbox char "${ch}" not in VILLAGE_PALETTE`).toBe(true)
        }
      }
    }
  })

  it('defines distinct 10x10 mini-icons for the 6 Round 3 map house products', () => {
    const validKeys = new Set(['.', ...Object.keys(SPRITE_PALETTE)])
    const serialized = new Set<string>()
    for (const id of R3_ARRIVAL_PRODUCT_IDS) {
      const icon = R3_PRODUCT_ICONS[id]
      expect(icon, `missing mini-icon for ${id}`).toBeDefined()
      expect(productMiniIcon(id)).toBe(icon)
      expect(icon).toHaveLength(10)
      let opaque = 0
      for (const row of icon) {
        expect(row).toHaveLength(10)
        for (const ch of row) {
          expect(validKeys.has(ch), `mini-icon ${id} char "${ch}" not in palette`).toBe(true)
          if (ch !== '.') opaque++
        }
      }
      expect(opaque).toBeGreaterThan(0)
      serialized.add(icon.join('\n'))
    }
    expect(serialized.size).toBe(R3_ARRIVAL_PRODUCT_IDS.length)
    // Extra catalog products without bespoke art fall back to the generic icon.
    for (const id of R3_PRODUCT_IDS) {
      if (R3_PRODUCT_ICONS[id]) continue
      expect(productMiniIcon(id)).toBe(GENERIC_PRODUCT)
    }
  })

  it('defines distinct 9x9 pixel-art arrows for all 8 store directions and minimap palette', () => {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const
    const validKeys = new Set(['.', ...Object.keys(SPRITE_PALETTE)])
    const serialized = new Set<string>()
    for (const dir of dirs) {
      const art = SHOP_ARROWS[dir]
      expect(art, `missing arrow ${dir}`).toBeDefined()
      expect(art, `arrow ${dir} height`).toHaveLength(9)
      let opaque = 0
      for (const row of art) {
        expect(row, `arrow ${dir} width`).toHaveLength(9)
        for (const ch of row) {
          expect(validKeys.has(ch), `arrow ${dir} char "${ch}" not in SPRITE_PALETTE`).toBe(true)
          if (ch !== '.') opaque++
        }
      }
      expect(opaque).toBeGreaterThan(0)
      serialized.add(art.join('\n'))
    }
    expect(serialized.size).toBe(8)

    for (const ch of ['.', ',', '=', '~', 'b', 'T', 'P', 'H', 'L', 'D']) {
      expect(MINIMAP_TILE_COLORS[ch], `missing minimap color for tile "${ch}"`).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })
})
