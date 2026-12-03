import { describe, expect, it } from 'vitest'

import {
  countSubscriberTotals,
  deliveriesForEvent,
  type FeiraEvent,
  type FeiraPublisher,
  type FeiraSubscription,
  feiraPanelStats,
  feiraStatsForStudent,
  filterInboxEvents,
  layoutFeiraNodes,
} from './feira'

const sub = (subscriber_id: string, publisher_id: string): FeiraSubscription => ({
  room_code: 'ABCD',
  subscriber_id,
  publisher_id,
  created_at: '2026-01-01T00:00:00Z',
})

const ev = (id: string, publisher_id: string, evento = 'chegou'): FeiraEvent => ({
  id,
  room_code: 'ABCD',
  publisher_id,
  evento,
  created_at: '2026-01-01T00:00:00Z',
})

describe('layoutFeiraNodes', () => {
  it('posiciona nós em círculo com ângulos estáveis', () => {
    const pubs: FeiraPublisher[] = [
      { userId: 'a', name: 'Ana', publicadora: 'Loja', evento: 'chegou', cenario: 'C1' },
      { userId: 'b', name: 'Bia', publicadora: 'App', evento: 'aviso', cenario: 'C2' },
      { userId: 'c', name: 'Caio', publicadora: 'Sensor', evento: 'alerta', cenario: 'C3' },
    ]
    const nodes = layoutFeiraNodes(pubs, { cx: 100, cy: 100, radius: 50 })
    expect(nodes).toHaveLength(3)
    expect(nodes.map((n) => n.userId)).toEqual(['a', 'b', 'c'])
    for (const n of nodes) {
      const dx = n.x - 100
      const dy = n.y - 100
      expect(Math.hypot(dx, dy)).toBeCloseTo(50, 5)
    }
    // primeiro nó no topo (−π/2)
    expect(nodes[0].x).toBeCloseTo(100, 5)
    expect(nodes[0].y).toBeCloseTo(50, 5)
  })

  it('centraliza um único nó', () => {
    const nodes = layoutFeiraNodes(
      [{ userId: 'a', name: 'Ana', publicadora: 'Loja', evento: 'chegou', cenario: 'C1' }],
      { cx: 200, cy: 150, radius: 80 },
    )
    expect(nodes[0].x).toBe(200)
    expect(nodes[0].y).toBe(150)
  })
})

describe('deliveriesForEvent e filterInboxEvents', () => {
  it('entrega só para quem assina o publisher no momento', () => {
    const subscriptions = [sub('bia', 'ana'), sub('caio', 'ana'), sub('ana', 'bia')]
    expect(deliveriesForEvent(ev('1', 'ana'), subscriptions).sort()).toEqual(['bia', 'caio'])
    expect(deliveriesForEvent(ev('2', 'bia'), subscriptions)).toEqual(['ana'])
    expect(deliveriesForEvent(ev('3', 'caio'), subscriptions)).toEqual([])
  })

  it('filtra a caixa de entrada pelo estado atual das assinaturas', () => {
    const events = [ev('1', 'ana', 'chegou'), ev('2', 'bia', 'aviso'), ev('3', 'ana', 'chegou')]
    const subscribed = [sub('bia', 'ana')]
    expect(filterInboxEvents(events, 'bia', subscribed).map((e) => e.id)).toEqual(['1', '3'])

    // depois de cancelar, não recebe mais (mesmo com eventos antigos ainda na lista)
    expect(filterInboxEvents(events, 'bia', [])).toEqual([])
  })

  it('não inclui o próprio disparo na caixa de entrada', () => {
    const events = [ev('1', 'ana')]
    expect(filterInboxEvents(events, 'ana', [sub('ana', 'ana')])).toEqual([])
  })
})

describe('feiraPanelStats e contadores', () => {
  it('conta assinaturas, disparos, notificações entregues e spam 0', () => {
    const subscriptions = [sub('bia', 'ana'), sub('caio', 'ana'), sub('ana', 'bia')]
    const events = [ev('1', 'ana'), ev('2', 'ana'), ev('3', 'bia')]
    expect(feiraPanelStats(subscriptions, events)).toMatchObject({
      assinaturas: 3,
      disparos: 3,
      notificacoes: 5, // ana×2 → 2 cada = 4; bia×1 → 1
      spam: 0,
    })
    expect(countSubscriberTotals(subscriptions).get('ana')).toBe(2)
    expect(countSubscriberTotals(subscriptions).get('bia')).toBe(1)
  })

  it('lista os 5 últimos disparos em ordem cronológica decrescente', () => {
    const events = [
      { ...ev('1', 'ana'), created_at: '2026-01-01T00:00:01Z' },
      { ...ev('2', 'bia'), created_at: '2026-01-01T00:00:05Z' },
      { ...ev('3', 'caio'), created_at: '2026-01-01T00:00:03Z' },
      { ...ev('4', 'ana'), created_at: '2026-01-01T00:00:08Z' },
      { ...ev('5', 'bia'), created_at: '2026-01-01T00:00:07Z' },
      { ...ev('6', 'caio'), created_at: '2026-01-01T00:00:06Z' },
    ]
    const recent = feiraPanelStats([sub('bia', 'ana')], events).ultimos
    expect(recent.map((e) => e.id)).toEqual(['4', '5', '6', '2', '3'])
  })
})

describe('feiraStatsForStudent', () => {
  it('resume assinou / disparou / recebeu para o relatório', () => {
    const subscriptions = [sub('ana', 'bia'), sub('ana', 'caio'), sub('bia', 'ana')]
    const events = [ev('1', 'ana'), ev('2', 'bia'), ev('3', 'caio'), ev('4', 'bia')]
    expect(feiraStatsForStudent('ana', subscriptions, events)).toEqual({
      assinou: 2,
      disparou: 1,
      recebeu: 3,
    })
  })
})
