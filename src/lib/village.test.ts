import { describe, expect, it } from 'vitest'

import {
  cameraOrigin,
  compassDirection,
  compassLabel,
  DOOR,
  interactionDialog,
  isDoor,
  isTileInCamera,
  isWalkable,
  minimapCorner,
  minimapTilePx,
  nextPos,
  START,
  shopIndicator,
  shortestPath,
  stepsToTarget,
  tileAt,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  VILLAGE_HEIGHT,
  VILLAGE_MAP,
  VILLAGE_WIDTH,
} from './village'

describe('village.ts — 33x22 map and movement rules', () => {
  it('has exact 33x22 dimensions with valid START and DOOR tiles', () => {
    expect(VILLAGE_MAP).toHaveLength(VILLAGE_HEIGHT)
    for (const row of VILLAGE_MAP) {
      expect(row).toHaveLength(VILLAGE_WIDTH)
    }
    expect(START).toEqual({ x: 5, y: 5 })
    expect(DOOR).toEqual({ x: 28, y: 19 })
    expect(tileAt(START.x, START.y)).toBe('=')
    expect(tileAt(DOOR.x, DOOR.y)).toBe('D')
    expect(isDoor(DOOR)).toBe(true)
    expect(isDoor(START)).toBe(false)
  })

  it('distinguishes walkable tiles and obstacles', () => {
    // Walkable: '.', ',', '=', 'f', 'b', 'D'
    expect(isWalkable(3, 1)).toBe(true) // '.'
    expect(isWalkable(16, 1)).toBe(true) // ','
    expect(isWalkable(5, 5)).toBe(true) // '='
    expect(isWalkable(4, 1)).toBe(true) // 'f'
    expect(isWalkable(15, 9)).toBe(true) // 'b'
    expect(isWalkable(28, 19)).toBe(true) // 'D'

    // Blocked: 'T', '~', 'F', 'r', 's', 'o', 'n', 'P', 'H', 'L'
    expect(isWalkable(0, 0)).toBe(false) // 'T'
    expect(isWalkable(0, 9)).toBe(false) // '~'
    expect(isWalkable(2, 6)).toBe(false) // 'F'
    expect(isWalkable(21, 14)).toBe(false) // 'r'
    expect(isWalkable(19, 6)).toBe(false) // 's'
    expect(isWalkable(8, 3)).toBe(false) // 'o'
    expect(isWalkable(23, 5)).toBe(false) // 'n'
    expect(isWalkable(3, 2)).toBe(false) // 'P'
    expect(isWalkable(14, 2)).toBe(false) // 'H'
    expect(isWalkable(26, 16)).toBe(false) // 'L'
  })

  it('respects map boundaries in isWalkable and nextPos', () => {
    expect(isWalkable(-1, 5)).toBe(false)
    expect(isWalkable(5, -1)).toBe(false)
    expect(isWalkable(VILLAGE_WIDTH, 5)).toBe(false)
    expect(isWalkable(5, VILLAGE_HEIGHT)).toBe(false)

    // Left edge (0, 9) trying to move left
    expect(nextPos({ x: 0, y: 9 }, 'left')).toEqual({
      pos: { x: 0, y: 9 },
      moved: false,
      jumped: false,
      steps: 0,
      bumpedTile: null,
      bumpedPos: null,
    })
    // Top edge (5, 0) trying to move up
    expect(nextPos({ x: 5, y: 0 }, 'up').moved).toBe(false)
    // Right edge (32, 10) trying to move right
    expect(nextPos({ x: 32, y: 10 }, 'right').moved).toBe(false)
    // Bottom edge (10, 21) trying to move down
    expect(nextPos({ x: 10, y: 21 }, 'down').moved).toBe(false)
  })

  it('blocks movement into obstacles and reports the bumped tile', () => {
    // Above START (5,5) is the player house P at (5,4)
    const hitHouse = nextPos(START, 'up')
    expect(hitHouse.moved).toBe(false)
    expect(hitHouse.pos).toEqual(START)
    expect(hitHouse.bumpedTile).toBe('P')

    // Next to upper sign (19,6)
    const hitSign = nextPos({ x: 18, y: 6 }, 'right')
    expect(hitSign.moved).toBe(false)
    expect(hitSign.bumpedTile).toBe('s')
    expect(hitSign.bumpedPos).toEqual({ x: 19, y: 6 })
    expect(interactionDialog(hitSign.bumpedPos!)).toEqual({
      speaker: 'SIGN',
      text: '↓ Bridge · Local store',
    })

    // Lower sign (12,19)
    expect(interactionDialog({ x: 12, y: 19 })).toEqual({
      speaker: 'SIGN',
      text: '→ Local store',
    })

    // Villager (23,5) alternates lines
    expect(interactionDialog({ x: 23, y: 5 }, 0)).toEqual({
      speaker: 'VILLAGER',
      text: 'Word is the Nebula arrives today!',
    })
    expect(interactionDialog({ x: 23, y: 5 }, 1)).toEqual({
      speaker: 'VILLAGER',
      text: 'I already walked to the store 3 times…',
    })
  })

  it('enforces the ledge (_) rule: only jumps downward by one tile, never upward or sideways', () => {
    // (16, 13) is '_', (16, 12) above and (16, 14) below are '.'
    expect(tileAt(16, 13)).toBe('_')
    expect(isWalkable(16, 13, 'down')).toBe(true)
    expect(isWalkable(16, 13, 'up')).toBe(false)
    expect(isWalkable(16, 13, 'left')).toBe(false)
    expect(isWalkable(16, 13, 'right')).toBe(false)
    expect(isWalkable(16, 13)).toBe(false)

    // Moving down from (16, 12) jumps the ledge and lands on (16, 14)
    expect(nextPos({ x: 16, y: 12 }, 'down')).toEqual({
      pos: { x: 16, y: 14 },
      moved: true,
      jumped: true,
      steps: 2,
      bumpedTile: null,
      bumpedPos: null,
    })

    // Moving up from (16, 14) against ledge (16, 13): blocked
    const climb = nextPos({ x: 16, y: 14 }, 'up')
    expect(climb.moved).toBe(false)
    expect(climb.pos).toEqual({ x: 16, y: 14 })
    expect(climb.bumpedTile).toBe('_')

    // Entering (16, 13) sideways from road (15, 13): blocked
    const side = nextPos({ x: 15, y: 13 }, 'right')
    expect(side.moved).toBe(false)
    expect(side.pos).toEqual({ x: 15, y: 13 })

    // Ledge with a rock directly below: (21, 13) is '_' and (21, 14) is 'r' -> cannot jump onto rock
    expect(tileAt(21, 13)).toBe('_')
    expect(tileAt(21, 14)).toBe('r')
    expect(isWalkable(21, 13, 'down')).toBe(false)
    expect(nextPos({ x: 21, y: 12 }, 'down').moved).toBe(false)
  })

  it('BFS from START to DOOR finds exactly 39 steps and a valid path', () => {
    const result = shortestPath(START, DOOR)
    expect(result).not.toBeNull()
    expect(result!.steps).toBe(39)

    // Replay step by step and verify arrival at DOOR
    let cur = START
    let totalSteps = 0
    for (const dir of result!.directions) {
      const step = nextPos(cur, dir)
      expect(step.moved).toBe(true)
      cur = step.pos
      totalSteps += step.steps
    }
    expect(cur).toEqual(DOOR)
    expect(totalSteps).toBe(39)
  })

  it('clamps the 15x10 camera within map bounds', () => {
    const atStart = cameraOrigin(START)
    expect(atStart.x).toBeGreaterThanOrEqual(0)
    expect(atStart.y).toBeGreaterThanOrEqual(0)
    expect(atStart.x + VIEW_WIDTH).toBeLessThanOrEqual(VILLAGE_WIDTH)
    expect(atStart.y + VIEW_HEIGHT).toBeLessThanOrEqual(VILLAGE_HEIGHT)

    const atDoor = cameraOrigin(DOOR)
    expect(atDoor.x).toBe(VILLAGE_WIDTH - VIEW_WIDTH)
    expect(atDoor.y).toBe(VILLAGE_HEIGHT - VIEW_HEIGHT)

    const atCorner = cameraOrigin({ x: 0, y: 0 })
    expect(atCorner).toEqual({ x: 0, y: 0 })
  })
})

describe('village.ts — store reference (minimap and edge arrow)', () => {
  it('computes all 8 compass directions between two positions', () => {
    const origin = { x: 10, y: 10 }
    expect(compassDirection(origin, { x: 10, y: 2 })).toBe('N')
    expect(compassDirection(origin, { x: 18, y: 2 })).toBe('NE')
    expect(compassDirection(origin, { x: 18, y: 10 })).toBe('E')
    expect(compassDirection(origin, { x: 18, y: 18 })).toBe('SE')
    expect(compassDirection(origin, { x: 10, y: 18 })).toBe('S')
    expect(compassDirection(origin, { x: 2, y: 18 })).toBe('SW')
    expect(compassDirection(origin, { x: 2, y: 10 })).toBe('W')
    expect(compassDirection(origin, { x: 2, y: 2 })).toBe('NW')
    expect(compassDirection(origin, origin)).toBeNull()
    expect(compassLabel('SE')).toBe('southeast')
  })

  it('computes step distance via shortest path (BFS) with Manhattan fallback when unreachable', () => {
    expect(stepsToTarget(START, DOOR)).toBe(39)
    expect(stepsToTarget(DOOR, DOOR)).toBe(0)
    expect(stepsToTarget({ x: 28, y: 20 }, DOOR)).toBe(1)
    // Blocked/unreachable tile by BFS (tree at 0,0) falls back to Manhattan distance
    expect(stepsToTarget({ x: 0, y: 0 }, DOOR)).toBe(28 + 19)
  })

  it('detects when the store door is outside or inside the camera', () => {
    expect(isTileInCamera(DOOR, cameraOrigin(START))).toBe(false)
    // (20, 19): cam.x = 13 → viewport covers x=[13,28], door at x=28 is still off-camera
    expect(isTileInCamera(DOOR, cameraOrigin({ x: 20, y: 19 }))).toBe(false)
    // (21, 19): cam.x = 14 → viewport covers x=[14,29] and y=[12,22], door (28,19) fully on screen
    expect(isTileInCamera(DOOR, cameraOrigin({ x: 21, y: 19 }))).toBe(true)
    // (25, 14): cam.y = 9.5 → viewport ends at y=19.5, lower half of door (y=19..20) off-camera
    expect(isTileInCamera(DOOR, cameraOrigin({ x: 25, y: 14 }))).toBe(false)
    // (25, 15): cam.y = 10.5 → viewport ends at y=20.5, full door visible
    expect(isTileInCamera(DOOR, cameraOrigin({ x: 25, y: 15 }))).toBe(true)
  })

  it('builds shopIndicator with direction, steps, and accessible label at start and hides near store', () => {
    const atStart = shopIndicator(START)
    expect(atStart.visible).toBe(true)
    expect(atStart.direction).toBe('SE')
    expect(atStart.steps).toBe(39)
    expect(atStart.ariaLabel).toBe('Store 39 steps away, southeast')

    // West of the door, still off-camera
    const westOfShop = shopIndicator({ x: 20, y: 19 })
    expect(westOfShop.visible).toBe(true)
    expect(westOfShop.direction).toBe('E')
    expect(westOfShop.ariaLabel).toContain('east')

    // Near the door, already inside camera → arrow hides
    const nearShop = shopIndicator({ x: 22, y: 19 })
    expect(nearShop.visible).toBe(false)

    // Singular for 1 step
    const oneStepAway = shopIndicator({ x: 5, y: 5 }, { x: 5, y: 6 })
    expect(oneStepAway.steps).toBe(1)
    expect(oneStepAway.stepsText).toBe('1 step')
    expect(shopIndicator({ x: 1, y: 1 }, { x: 2, y: 1 }).steps).toBe(1)
  })

  it('keeps the minimap top-right and moves to top-left when it would cover the hero', () => {
    expect(minimapCorner(START)).toBe('top-right')
    expect(minimapCorner(DOOR)).toBe('top-right')

    // Camera clamped at top-right of map and hero under the minimap
    const topRightHero = { x: 30, y: 1 }
    expect(minimapCorner(topRightHero, cameraOrigin(topRightHero))).toBe('top-left')

    // Hero at top-left keeps minimap at top-right
    const topLeftHero = { x: 1, y: 1 }
    expect(minimapCorner(topLeftHero, cameraOrigin(topLeftHero))).toBe('top-right')

    // Respects custom minimap box size in tiles
    expect(minimapCorner({ x: 28, y: 2 }, { x: 18, y: 0 }, { cols: 5, rows: 4 })).toBe('top-left')
    expect(minimapCorner({ x: 28, y: 2 }, { x: 18, y: 0 }, { cols: 4, rows: 2 })).toBe('top-right')
  })

  it('computes integer minimap scale (2-3 px mobile, 3-4 px desktop)', () => {
    expect(minimapTilePx(24)).toBe(2)
    expect(minimapTilePx(32)).toBe(3)
    expect(minimapTilePx(48)).toBe(4)
  })
})
