import { describe, expect, it } from 'vitest'

import { buildR2Schedule, buildR3Schedule, R3_ARRIVAL_PRODUCT_IDS, TARGET_PRODUCT_ID } from './game'
import {
  arcPosition,
  assignR3NeighborSubscriptions,
  computeR2SceneState,
  computeR3SceneState,
  envelopeLaunchMs,
  R2_BUBBLE_MS,
  R2_FLIGHT_MS,
  R2_HEIGHT,
  R2_HERO_POS,
  R2_HOUSES,
  R2_MAILBOX_POS,
  R2_MAP,
  R2_SHOP_DOOR,
  R2_WIDTH,
  r2TileAt,
  r3TargetHousesForEvent,
  visibleR2Letters,
} from './vilaR2'

describe('vilaR2.ts — cena 15×10 e estado determinístico da Rodada 2', () => {
  it('tem mapa exato 15×10 com loja, 5 casas vizinhas, casa do jogador, caixa e herói nas posições da spec', () => {
    expect(R2_MAP).toHaveLength(R2_HEIGHT)
    for (const row of R2_MAP) {
      expect(row).toHaveLength(R2_WIDTH)
    }

    // Borda de árvores
    for (let x = 0; x < R2_WIDTH; x++) {
      expect(r2TileAt(x, 0)).toBe('T')
      expect(r2TileAt(x, R2_HEIGHT - 1)).toBe('T')
    }
    for (let y = 0; y < R2_HEIGHT; y++) {
      expect(r2TileAt(0, y)).toBe('T')
      expect(r2TileAt(R2_WIDTH - 1, y)).toBe('T')
    }

    // Loja 4×3 em (6..9, 4..6)
    for (let y = 4; y <= 6; y++) {
      for (let x = 6; x <= 9; x++) {
        expect(r2TileAt(x, y)).toBe('L')
      }
    }

    // 5 casas vizinhas + 1 casa do jogador (todas 3×2 e telhados distintos)
    expect(R2_HOUSES).toHaveLength(6)
    const neighbors = R2_HOUSES.filter((h) => h.kind === 'neighbor')
    const players = R2_HOUSES.filter((h) => h.kind === 'player')
    expect(neighbors).toHaveLength(5)
    expect(players).toHaveLength(1)
    expect(new Set(R2_HOUSES.map((h) => h.roofMain)).size).toBe(6)

    for (const h of R2_HOUSES) {
      const expected = h.kind === 'player' ? 'P' : 'h'
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 3; dx++) {
          expect(r2TileAt(h.tx + dx, h.ty + dy)).toBe(expected)
        }
      }
    }

    // Herói em (9,7) sobre grama e caixa de correio em (9,8)
    expect(R2_HERO_POS).toEqual({ x: 9, y: 7 })
    expect(r2TileAt(R2_HERO_POS.x, R2_HERO_POS.y)).toBe('.')
    expect(R2_MAILBOX_POS).toEqual({ x: 9, y: 8 })
    expect(r2TileAt(R2_MAILBOX_POS.x, R2_MAILBOX_POS.y)).toBe('o')
    expect(r2TileAt(-1, 0)).toBeNull()
    expect(r2TileAt(R2_WIDTH, 0)).toBeNull()
  })

  it('filtra cartas visíveis num instante (mais recente em cima) e oculta tudo enquanto aguardando', () => {
    const schedule = buildR2Schedule('SALA2', 'seed-2026', 40)
    const first = schedule.events[0]
    const third = schedule.events[2]

    expect(visibleR2Letters(schedule, first.atMs + 1000, true)).toEqual([])
    expect(visibleR2Letters(schedule, first.atMs - 1)).toEqual([])
    expect(visibleR2Letters(schedule, first.atMs).map((e) => e.id)).toEqual([first.id])
    expect(visibleR2Letters(schedule, third.atMs).map((e) => e.id)).toEqual([third.id, schedule.events[1].id, first.id])
    expect(visibleR2Letters(schedule, schedule.durationMs)).toHaveLength(12)
  })

  it('calcula arco parabólico começando na origem, subindo no meio e pousando no destino', () => {
    const from = R2_SHOP_DOOR
    const to = R2_HOUSES[0].target
    const p0 = arcPosition(from, to, 0)
    const pMid = arcPosition(from, to, 0.5)
    const p1 = arcPosition(from, to, 1)

    expect(p0).toEqual(from)
    expect(p1).toEqual(to)
    expect(pMid.x).toBeCloseTo((from.x + to.x) / 2, 5)
    expect(pMid.y).toBeLessThan((from.y + to.y) / 2)
  })

  it('anima 6 envelopes em voo antes de ev.atMs e dispara balões QUE?! e bandeirinha ao chegar', () => {
    const schedule = buildR2Schedule('SALA2', 'seed-2026', 40)
    const ev = schedule.events[0]
    const launch = envelopeLaunchMs(ev)
    expect(ev.atMs - launch).toBe(R2_FLIGHT_MS)

    // Antes do lançamento: nenhum envelope nem balão
    const before = computeR2SceneState(schedule, launch - 10)
    expect(before.envelopes).toHaveLength(0)
    expect(before.hasActiveFlight).toBe(false)
    expect(before.bubbles).toHaveLength(0)
    expect(before.mailboxFlagUp).toBe(false)
    expect(before.sentCount).toBe(0)
    expect(before.arrivedCount).toBe(0)

    // Meio do voo: 6 envelopes saindo da loja, sem balões ainda
    const mid = computeR2SceneState(schedule, launch + R2_FLIGHT_MS / 2)
    expect(mid.envelopes).toHaveLength(6)
    expect(mid.hasActiveFlight).toBe(true)
    expect(mid.envelopes.every((e) => !e.landed && e.progress > 0 && e.progress < 1)).toBe(true)
    expect(mid.sentCount).toBe(1)
    expect(mid.arrivedCount).toBe(0)
    expect(mid.bubbles).toHaveLength(0)
    expect(mid.mailboxFlagUp).toBe(false)

    // No instante da chegada: 5 balões "QUE?!", bandeirinha levantada, carta visível no DialogBox
    const arrival = computeR2SceneState(schedule, ev.atMs)
    expect(arrival.arrivedCount).toBe(1)
    expect(arrival.latestIndex).toBe(1)
    expect(arrival.latestLetter?.id).toBe(ev.id)
    expect(arrival.bubbles).toHaveLength(5)
    expect(arrival.mailboxFlagUp).toBe(true)
    expect(arrival.heroReacting).toBe(true)

    // Após R2_BUBBLE_MS: balões somem e bandeirinha abaixa
    const afterBubble = computeR2SceneState(schedule, ev.atMs + R2_BUBBLE_MS)
    if (schedule.events[1].atMs > ev.atMs + R2_BUBBLE_MS) {
      expect(afterBubble.bubbles).toHaveLength(0)
      expect(afterBubble.mailboxFlagUp).toBe(false)
    }
  })

  it('trata a carta do Nébula com a mesma animação das demais (5 balões QUE?! e 6 envelopes)', () => {
    const schedule = buildR2Schedule('SALA2', 'seed-2026', 40)
    const nebula = schedule.events.find((e) => e.product.id === TARGET_PRODUCT_ID)!
    const nebulaIdx = schedule.events.findIndex((e) => e.id === nebula.id)

    const mid = computeR2SceneState(schedule, envelopeLaunchMs(nebula) + 300)
    expect(mid.envelopes.filter((e) => e.eventId === nebula.id)).toHaveLength(6)

    const landed = computeR2SceneState(schedule, nebula.atMs)
    expect(landed.latestLetter?.id).toBe(nebula.id)
    expect(landed.latestIndex).toBe(nebulaIdx + 1)
    expect(landed.bubbles).toHaveLength(5)
    expect(landed.mailboxFlagUp).toBe(true)
  })

  it('respeita prefers-reduced-motion: sem voo prévio, envelopes pousam direto na porta das casas', () => {
    const schedule = buildR2Schedule('SALA2', 'seed-2026', 40)
    const ev = schedule.events[0]

    const pre = computeR2SceneState(schedule, ev.atMs - 200, { reducedMotion: true })
    expect(pre.envelopes).toHaveLength(0)
    expect(pre.hasActiveFlight).toBe(false)
    expect(pre.sentCount).toBe(0)

    const at = computeR2SceneState(schedule, ev.atMs, { reducedMotion: true })
    expect(at.hasActiveFlight).toBe(false)
    expect(at.envelopes).toHaveLength(6)
    expect(at.envelopes.every((e) => e.landed && e.progress === 1)).toBe(true)
    for (const house of R2_HOUSES) {
      const env = at.envelopes.find((e) => e.houseId === house.id)!
      expect({ x: env.x, y: env.y }).toEqual(house.target)
    }
    expect(at.bubbles).toHaveLength(5)
    expect(at.mailboxFlagUp).toBe(true)
    expect(at.heroReacting).toBe(false)
  })
})

describe('vilaR2.ts — Rodada 3 ("Assinatura") na mesma vila 15×10', () => {
  it('atribui de forma determinística os 5 produtos não-Nébula do mapa às 5 casas vizinhas', () => {
    const s1 = buildR3Schedule('SALA3', 'seed-r3', 40)
    const s2 = buildR3Schedule('SALA3', 'seed-r3', 40)
    const subs1 = assignR3NeighborSubscriptions(s1.houseCatalog)
    const subs2 = assignR3NeighborSubscriptions(s2.houseCatalog)

    expect(subs1).toEqual(subs2)
    expect(subs1).toHaveLength(5)
    expect(subs1.every((entry) => entry.house.kind === 'neighbor')).toBe(true)
    expect(new Set(subs1.map((entry) => entry.houseId)).size).toBe(5)
    expect(new Set(subs1.map((entry) => entry.product.id)).size).toBe(5)
    expect(subs1.some((entry) => entry.product.id === TARGET_PRODUCT_ID)).toBe(false)

    const expectedIds = s1.houseCatalog.filter((p) => p.id !== TARGET_PRODUCT_ID).map((p) => p.id)
    expect(subs1.map((entry) => entry.product.id)).toEqual(expectedIds)
    expect(expectedIds).toHaveLength(R3_ARRIVAL_PRODUCT_IDS.length - 1)
    expect(s1.catalog.length).toBeGreaterThan(s1.houseCatalog.length)
  })

  it('envia envelope apenas para as casas assinantes de cada produto (respeitando instante da assinatura)', () => {
    const schedule = buildR3Schedule('SALA3', 'seed-r3', 40)
    const neighborSubs = assignR3NeighborSubscriptions(schedule.houseCatalog)
    const nebulaEv = schedule.events.find((e) => e.product.id === TARGET_PRODUCT_ID)!
    const otherEv = schedule.events.find((e) => e.product.id !== TARGET_PRODUCT_ID)!
    const expectedNeighbor = neighborSubs.find((n) => n.product.id === otherEv.product.id)!

    // Jogador assinou Nébula antes do início
    const nebulaSub = { id: TARGET_PRODUCT_ID, atMs: 0 }
    expect(r3TargetHousesForEvent(otherEv, neighborSubs, nebulaSub).map((h) => h.id)).toEqual([
      expectedNeighbor.houseId,
    ])
    expect(r3TargetHousesForEvent(nebulaEv, neighborSubs, nebulaSub).map((h) => h.id)).toEqual(['player'])

    // Jogador sem assinatura: vizinhos recebem, Nébula não vai para ninguém
    expect(r3TargetHousesForEvent(otherEv, neighborSubs, null).map((h) => h.id)).toEqual([expectedNeighbor.houseId])
    expect(r3TargetHousesForEvent(nebulaEv, neighborSubs, null)).toEqual([])

    // Jogador assinou o mesmo produto de uma casa vizinha: ambos recebem
    const sameAsNeighbor = { id: otherEv.product.id, atMs: 0 }
    expect(r3TargetHousesForEvent(otherEv, neighborSubs, sameAsNeighbor).map((h) => h.id)).toEqual([
      expectedNeighbor.houseId,
      'player',
    ])
    expect(r3TargetHousesForEvent(nebulaEv, neighborSubs, sameAsNeighbor)).toEqual([])

    // Jogador assinou DEPOIS da chegada (sem desacoplamento de tempo): não recebe
    const tooLate = { id: TARGET_PRODUCT_ID, atMs: nebulaEv.atMs + 100 }
    expect(r3TargetHousesForEvent(nebulaEv, neighborSubs, tooLate)).toEqual([])
  })

  it('anima 1 envelope dirigido por chegada com balão "OBA!" só na vizinha certa e sem acionar caixa do jogador', () => {
    const schedule = buildR3Schedule('SALA3', 'seed-r3', 40)
    const otherEv = schedule.events.find((e) => e.product.id !== TARGET_PRODUCT_ID)!
    const neighborSubs = assignR3NeighborSubscriptions(schedule.houseCatalog)
    const expectedNeighbor = neighborSubs.find((n) => n.product.id === otherEv.product.id)!
    const playerSub = { id: TARGET_PRODUCT_ID, atMs: 0 }

    // Aguardando início: ícones das 5 vizinhas + ícone do jogador já visíveis, sem envelopes nem balões
    const waitingState = computeR3SceneState(schedule, otherEv.atMs, { waiting: true, playerSub })
    expect(waitingState.houseIcons).toHaveLength(6)
    expect(waitingState.envelopes).toHaveLength(0)
    expect(waitingState.bubbles).toHaveLength(0)
    expect(waitingState.notifiedCount).toBe(0)

    // Meio do voo de um produto de vizinho: 1 único envelope para a casa correspondente
    const mid = computeR3SceneState(schedule, envelopeLaunchMs(otherEv) + R2_FLIGHT_MS / 2, { playerSub })
    const midForEvent = mid.envelopes.filter((e) => e.eventId === otherEv.id)
    expect(midForEvent).toHaveLength(1)
    expect(midForEvent[0].houseId).toBe(expectedNeighbor.houseId)
    expect(mid.activeTrails.filter((t) => t.key.startsWith(`${otherEv.id}:`))).toHaveLength(1)

    // Chegada do produto do vizinho: 1 balão "OBA!" só naquela casa; jogador não é afetado se Nébula ainda não chegou
    const arrived = computeR3SceneState(schedule, otherEv.atMs, { playerSub })
    const eventBubbles = arrived.bubbles.filter((b) => b.eventId === otherEv.id)
    expect(eventBubbles).toHaveLength(1)
    expect(eventBubbles[0].houseId).toBe(expectedNeighbor.houseId)
    expect(eventBubbles[0].text).toBe('OBA!')
    if (otherEv.atMs < schedule.nebulaAtMs) {
      expect(arrived.mailboxFlagUp).toBe(false)
      expect(arrived.heroReacting).toBe(false)
    }
  })

  it('levanta a bandeirinha e reage quando chega o produto assinado pelo jogador, e conta avisos dirigidos no telão', () => {
    const schedule = buildR3Schedule('SALA3', 'seed-r3', 40)
    const nebulaEv = schedule.events.find((e) => e.product.id === TARGET_PRODUCT_ID)!
    const playerSub = { id: TARGET_PRODUCT_ID, atMs: 0 }

    // Durante voo do Nébula: 1 envelope voando para a caixa do jogador
    const midNebula = computeR3SceneState(schedule, envelopeLaunchMs(nebulaEv) + R2_FLIGHT_MS / 2, { playerSub })
    const envForNebula = midNebula.envelopes.filter((e) => e.eventId === nebulaEv.id)
    expect(envForNebula).toHaveLength(1)
    expect(envForNebula[0].houseId).toBe('player')

    // Ao chegar no modo aluno: bandeirinha levanta e herói reage (sem balões nas vizinhas)
    const atNebulaStudent = computeR3SceneState(schedule, nebulaEv.atMs, { playerSub, showPlayerBubble: false })
    expect(atNebulaStudent.mailboxFlagUp).toBe(true)
    expect(atNebulaStudent.heroReacting).toBe(true)
    expect(atNebulaStudent.bubbles.filter((b) => b.eventId === nebulaEv.id)).toHaveLength(0)

    // Ao chegar no modo telão (showPlayerBubble): casa do jogador também mostra "OBA!"
    const atNebulaHost = computeR3SceneState(schedule, nebulaEv.atMs, { playerSub, showPlayerBubble: true })
    const nebulaBubbles = atNebulaHost.bubbles.filter((b) => b.eventId === nebulaEv.id)
    expect(nebulaBubbles).toHaveLength(1)
    expect(nebulaBubbles[0].houseId).toBe('player')
    expect(nebulaBubbles[0].text).toBe('OBA!')

    // Fim da rodada: no telão foram 6 avisos enviados (1 por assinante); sem assinatura do jogador são 5
    const endHost = computeR3SceneState(schedule, schedule.durationMs, { playerSub, showPlayerBubble: true })
    expect(endHost.notifiedCount).toBe(6)
    expect(endHost.mailboxFlagUp).toBe(true)

    const endNoSub = computeR3SceneState(schedule, schedule.durationMs, { playerSub: null })
    expect(endNoSub.notifiedCount).toBe(5)
    expect(endNoSub.mailboxFlagUp).toBe(false)
    expect(endNoSub.houseIcons).toHaveLength(5)
  })

  it('respeita prefers-reduced-motion na R3: sem voo prévio, envelope pousa só na casa assinante', () => {
    const schedule = buildR3Schedule('SALA3', 'seed-r3', 40)
    const nebulaEv = schedule.events.find((e) => e.product.id === TARGET_PRODUCT_ID)!
    const playerSub = { id: TARGET_PRODUCT_ID, atMs: 0 }

    const pre = computeR3SceneState(schedule, nebulaEv.atMs - 200, { playerSub, reducedMotion: true })
    expect(pre.envelopes.filter((e) => e.eventId === nebulaEv.id)).toHaveLength(0)
    expect(pre.hasActiveFlight).toBe(false)

    const at = computeR3SceneState(schedule, nebulaEv.atMs, {
      playerSub,
      reducedMotion: true,
      showPlayerBubble: true,
    })
    const landed = at.envelopes.filter((e) => e.eventId === nebulaEv.id)
    expect(landed).toHaveLength(1)
    expect(landed[0].houseId).toBe('player')
    expect(landed[0].landed).toBe(true)
    expect(at.mailboxFlagUp).toBe(true)
    expect(at.heroReacting).toBe(false)
  })
})
