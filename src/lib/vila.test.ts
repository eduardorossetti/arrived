import { describe, expect, it } from 'vitest'

import {
  COMPASS_LABELS,
  cameraOrigin,
  compassDirection,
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
  VILA_HEIGHT,
  VILA_MAP,
  VILA_WIDTH,
} from './vila'

describe('vila.ts — mapa 33×22 e regras de movimento', () => {
  it('tem dimensões exatas 33×22 com START e DOOR válidos', () => {
    expect(VILA_MAP).toHaveLength(VILA_HEIGHT)
    for (const row of VILA_MAP) {
      expect(row).toHaveLength(VILA_WIDTH)
    }
    expect(START).toEqual({ x: 5, y: 5 })
    expect(DOOR).toEqual({ x: 28, y: 19 })
    expect(tileAt(START.x, START.y)).toBe('=')
    expect(tileAt(DOOR.x, DOOR.y)).toBe('D')
    expect(isDoor(DOOR)).toBe(true)
    expect(isDoor(START)).toBe(false)
  })

  it('reconhece corretamente casas andáveis e bloqueios', () => {
    // Andáveis: '.', ',', '=', 'f', 'b', 'D'
    expect(isWalkable(3, 1)).toBe(true) // '.'
    expect(isWalkable(16, 1)).toBe(true) // ','
    expect(isWalkable(5, 5)).toBe(true) // '='
    expect(isWalkable(4, 1)).toBe(true) // 'f'
    expect(isWalkable(15, 9)).toBe(true) // 'b'
    expect(isWalkable(28, 19)).toBe(true) // 'D'

    // Bloqueiam: 'T', '~', 'F', 'r', 's', 'o', 'n', 'P', 'H', 'L'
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

  it('respeita as bordas do mapa em isWalkable e nextPos', () => {
    expect(isWalkable(-1, 5)).toBe(false)
    expect(isWalkable(5, -1)).toBe(false)
    expect(isWalkable(VILA_WIDTH, 5)).toBe(false)
    expect(isWalkable(5, VILA_HEIGHT)).toBe(false)

    // Borda esquerda (0, 9) tentando ir para a esquerda
    expect(nextPos({ x: 0, y: 9 }, 'left')).toEqual({
      pos: { x: 0, y: 9 },
      moved: false,
      jumped: false,
      steps: 0,
      bumpedTile: null,
      bumpedPos: null,
    })
    // Borda superior (5, 0) tentando subir
    expect(nextPos({ x: 5, y: 0 }, 'up').moved).toBe(false)
    // Borda direita (32, 10) tentando ir para a direita
    expect(nextPos({ x: 32, y: 10 }, 'right').moved).toBe(false)
    // Borda inferior (10, 21) tentando descer
    expect(nextPos({ x: 10, y: 21 }, 'down').moved).toBe(false)
  })

  it('bloqueia movimento contra obstáculos e informa o tile encostado', () => {
    // Acima de START (5,5) está a casa do jogador P em (5,4)
    const hitHouse = nextPos(START, 'up')
    expect(hitHouse.moved).toBe(false)
    expect(hitHouse.pos).toEqual(START)
    expect(hitHouse.bumpedTile).toBe('P')

    // Ao lado da placa de cima (19,6)
    const hitSign = nextPos({ x: 18, y: 6 }, 'right')
    expect(hitSign.moved).toBe(false)
    expect(hitSign.bumpedTile).toBe('s')
    expect(hitSign.bumpedPos).toEqual({ x: 19, y: 6 })
    expect(interactionDialog(hitSign.bumpedPos!)).toEqual({
      speaker: 'PLACA',
      text: '↓ Ponte · Loja do bairro',
    })

    // Placa de baixo (12,19)
    expect(interactionDialog({ x: 12, y: 19 })).toEqual({
      speaker: 'PLACA',
      text: '→ Loja do bairro',
    })

    // Morador (23,5) alterna falas
    expect(interactionDialog({ x: 23, y: 5 }, 0)).toEqual({
      speaker: 'MORADOR',
      text: 'Dizem que o Nébula chega hoje!',
    })
    expect(interactionDialog({ x: 23, y: 5 }, 1)).toEqual({
      speaker: 'MORADOR',
      text: 'Fui na loja 3 vezes já…',
    })
  })

  it('aplica a regra do desnível (_): só permite descer pulando uma casa, nunca subir nem andar ao longo', () => {
    // (16, 13) é '_', (16, 12) acima e (16, 14) abaixo são '.'
    expect(tileAt(16, 13)).toBe('_')
    expect(isWalkable(16, 13, 'down')).toBe(true)
    expect(isWalkable(16, 13, 'up')).toBe(false)
    expect(isWalkable(16, 13, 'left')).toBe(false)
    expect(isWalkable(16, 13, 'right')).toBe(false)
    expect(isWalkable(16, 13)).toBe(false)

    // Descendo de (16, 12) pula o desnível e cai em (16, 14)
    expect(nextPos({ x: 16, y: 12 }, 'down')).toEqual({
      pos: { x: 16, y: 14 },
      moved: true,
      jumped: true,
      steps: 2,
      bumpedTile: null,
      bumpedPos: null,
    })

    // Tentando subir de (16, 14) contra o desnível (16, 13): bloqueia
    const climb = nextPos({ x: 16, y: 14 }, 'up')
    expect(climb.moved).toBe(false)
    expect(climb.pos).toEqual({ x: 16, y: 14 })
    expect(climb.bumpedTile).toBe('_')

    // Tentando entrar lateralmente em (16, 13) vindo da estrada (15, 13): bloqueia
    const side = nextPos({ x: 15, y: 13 }, 'right')
    expect(side.moved).toBe(false)
    expect(side.pos).toEqual({ x: 15, y: 13 })

    // Desnível com pedra logo abaixo: (21, 13) é '_' e (21, 14) é 'r' -> não pode pular na pedra
    expect(tileAt(21, 13)).toBe('_')
    expect(tileAt(21, 14)).toBe('r')
    expect(isWalkable(21, 13, 'down')).toBe(false)
    expect(nextPos({ x: 21, y: 12 }, 'down').moved).toBe(false)
  })

  it('BFS de START até DOOR encontra exatamente 39 passos e caminho válido', () => {
    const result = shortestPath(START, DOOR)
    expect(result).not.toBeNull()
    expect(result!.steps).toBe(39)

    // Reproduz o caminho passo a passo e confirma chegada em DOOR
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

  it('trava a câmera 15×10 dentro das bordas do mapa', () => {
    const atStart = cameraOrigin(START)
    expect(atStart.x).toBeGreaterThanOrEqual(0)
    expect(atStart.y).toBeGreaterThanOrEqual(0)
    expect(atStart.x + VIEW_WIDTH).toBeLessThanOrEqual(VILA_WIDTH)
    expect(atStart.y + VIEW_HEIGHT).toBeLessThanOrEqual(VILA_HEIGHT)

    const atDoor = cameraOrigin(DOOR)
    expect(atDoor.x).toBe(VILA_WIDTH - VIEW_WIDTH)
    expect(atDoor.y).toBe(VILA_HEIGHT - VIEW_HEIGHT)

    const atCorner = cameraOrigin({ x: 0, y: 0 })
    expect(atCorner).toEqual({ x: 0, y: 0 })
  })
})

describe('vila.ts — referência da loja (mini-mapa e seta)', () => {
  it('calcula todas as 8 direções cardeais e colaterais entre duas posições', () => {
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
    expect(COMPASS_LABELS.SE).toBe('sudeste')
  })

  it('calcula distância em passos pelo menor caminho (BFS) com fallback Manhattan quando inalcançável', () => {
    expect(stepsToTarget(START, DOOR)).toBe(39)
    expect(stepsToTarget(DOOR, DOOR)).toBe(0)
    expect(stepsToTarget({ x: 28, y: 20 }, DOOR)).toBe(1)
    // Posição bloqueada/inalcançável por BFS (árvore em 0,0) cai para distância Manhattan
    expect(stepsToTarget({ x: 0, y: 0 }, DOOR)).toBe(28 + 19)
  })

  it('detecta quando a porta da loja está fora ou dentro da câmera', () => {
    expect(isTileInCamera(DOOR, cameraOrigin(START))).toBe(false)
    // (20, 19): cam.x = 13 → viewport cobre x=[13,28], porta em x=28 ainda está fora
    expect(isTileInCamera(DOOR, cameraOrigin({ x: 20, y: 19 }))).toBe(false)
    // (21, 19): cam.x = 14 → viewport cobre x=[14,29] e y=[12,22], porta (28,19) inteira na tela
    expect(isTileInCamera(DOOR, cameraOrigin({ x: 21, y: 19 }))).toBe(true)
    // (25, 14): cam.y = 9.5 → viewport termina em y=19.5, metade inferior da porta (y=19..20) fora
    expect(isTileInCamera(DOOR, cameraOrigin({ x: 25, y: 14 }))).toBe(false)
    // (25, 15): cam.y = 10.5 → viewport termina em y=20.5, porta inteira visível
    expect(isTileInCamera(DOOR, cameraOrigin({ x: 25, y: 15 }))).toBe(true)
  })

  it('monta shopIndicator com direção, passos e rótulo acessível no início e some perto da loja', () => {
    const atStart = shopIndicator(START)
    expect(atStart.visible).toBe(true)
    expect(atStart.direction).toBe('SE')
    expect(atStart.steps).toBe(39)
    expect(atStart.ariaLabel).toBe('Loja a 39 passos, sudeste')

    // Ao oeste da porta, ainda fora da câmera
    const westOfShop = shopIndicator({ x: 20, y: 19 })
    expect(westOfShop.visible).toBe(true)
    expect(westOfShop.direction).toBe('E')
    expect(westOfShop.ariaLabel).toContain('leste')

    // Perto da porta, já dentro da câmera → seta some
    const nearShop = shopIndicator({ x: 22, y: 19 })
    expect(nearShop.visible).toBe(false)

    // Singular para 1 passo quando alvo está fora da câmera
    const oneStepAway = shopIndicator({ x: 5, y: 5 }, { x: 5, y: 6 })
    expect(oneStepAway.steps).toBe(1)
    expect(shopIndicator({ x: 1, y: 1 }, { x: 2, y: 1 }).steps).toBe(1)
  })

  it('mantém o mini-mapa no canto superior direito e move para o canto oposto se cobrir o herói', () => {
    expect(minimapCorner(START)).toBe('top-right')
    expect(minimapCorner(DOOR)).toBe('top-right')

    // Câmera travada no canto superior direito do mapa e herói sob o mini-mapa
    const topRightHero = { x: 30, y: 1 }
    expect(minimapCorner(topRightHero, cameraOrigin(topRightHero))).toBe('top-left')

    // Herói no canto superior esquerdo mantém mini-mapa no canto superior direito
    const topLeftHero = { x: 1, y: 1 }
    expect(minimapCorner(topLeftHero, cameraOrigin(topLeftHero))).toBe('top-right')

    // Respeita tamanho customizado do quadro do mini-mapa em tiles
    expect(minimapCorner({ x: 28, y: 2 }, { x: 18, y: 0 }, { cols: 5, rows: 4 })).toBe('top-left')
    expect(minimapCorner({ x: 28, y: 2 }, { x: 18, y: 0 }, { cols: 4, rows: 2 })).toBe('top-right')
  })

  it('calcula escala inteira do mini-mapa (2–3 px celular, 3–4 px desktop)', () => {
    expect(minimapTilePx(24)).toBe(2)
    expect(minimapTilePx(32)).toBe(3)
    expect(minimapTilePx(48)).toBe(4)
  })
})
