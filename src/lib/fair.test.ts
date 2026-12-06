import { describe, expect, it } from 'vitest'

import {
  countSubscriberTotals,
  deliveriesForEvent,
  type FairEvent,
  type FairPublisher,
  type FairSubscription,
  fairPanelStats,
  fairStatsForStudent,
  filterInboxEvents,
  layoutFairNodes,
} from './fair'

const sub = (subscriber_id: string, publisher_id: string): FairSubscription => ({
  room_code: 'ABCD',
  subscriber_id,
  publisher_id,
  created_at: '2026-01-01T00:00:00Z',
})

const ev = (id: string, publisher_id: string, event = 'arrived'): FairEvent => ({
  id,
  room_code: 'ABCD',
  publisher_id,
  event,
  created_at: '2026-01-01T00:00:00Z',
})

describe('layoutFairNodes', () => {
  it('places nodes on a circle with stable angles', () => {
    const pubs: FairPublisher[] = [
      { userId: 'a', name: 'Ana', publisher: 'Store', event: 'arrived', scenario: 'C1' },
      { userId: 'b', name: 'Bia', publisher: 'App', event: 'notified', scenario: 'C2' },
      { userId: 'c', name: 'Caio', publisher: 'Sensor', event: 'triggered', scenario: 'C3' },
    ]
    const nodes = layoutFairNodes(pubs, { cx: 100, cy: 100, radius: 50 })
    expect(nodes).toHaveLength(3)
    expect(nodes.map((n) => n.userId)).toEqual(['a', 'b', 'c'])
    for (const n of nodes) {
      const dx = n.x - 100
      const dy = n.y - 100
      expect(Math.hypot(dx, dy)).toBeCloseTo(50, 5)
    }
    // first node at the top (-pi/2)
    expect(nodes[0].x).toBeCloseTo(100, 5)
    expect(nodes[0].y).toBeCloseTo(50, 5)
  })

  it('centers a single node', () => {
    const nodes = layoutFairNodes(
      [{ userId: 'a', name: 'Ana', publisher: 'Store', event: 'arrived', scenario: 'C1' }],
      { cx: 200, cy: 150, radius: 80 },
    )
    expect(nodes[0].x).toBe(200)
    expect(nodes[0].y).toBe(150)
  })
})

describe('deliveriesForEvent and filterInboxEvents', () => {
  it('delivers only to current subscribers of the publisher', () => {
    const subscriptions = [sub('bia', 'ana'), sub('caio', 'ana'), sub('ana', 'bia')]
    expect(deliveriesForEvent(ev('1', 'ana'), subscriptions).sort()).toEqual(['bia', 'caio'])
    expect(deliveriesForEvent(ev('2', 'bia'), subscriptions)).toEqual(['ana'])
    expect(deliveriesForEvent(ev('3', 'caio'), subscriptions)).toEqual([])
  })

  it('filters the inbox by current subscriptions', () => {
    const events = [ev('1', 'ana', 'arrived'), ev('2', 'bia', 'alert'), ev('3', 'ana', 'arrived')]
    const subscribed = [sub('bia', 'ana')]
    expect(filterInboxEvents(events, 'bia', subscribed).map((e) => e.id)).toEqual(['1', '3'])

    // after unsubscribing, stops receiving (even if old events remain in the list)
    expect(filterInboxEvents(events, 'bia', [])).toEqual([])
  })

  it('excludes own triggers from the inbox', () => {
    const events = [ev('1', 'ana')]
    expect(filterInboxEvents(events, 'ana', [sub('ana', 'ana')])).toEqual([])
  })
})

describe('fairPanelStats and counters', () => {
  it('counts subscriptions, triggers, delivered notifications, and 0 spam', () => {
    const subscriptions = [sub('bia', 'ana'), sub('caio', 'ana'), sub('ana', 'bia')]
    const events = [ev('1', 'ana'), ev('2', 'ana'), ev('3', 'bia')]
    expect(fairPanelStats(subscriptions, events)).toMatchObject({
      subscriptions: 3,
      triggers: 3,
      notifications: 5, // ana x 2 -> 2 each = 4; bia x 1 -> 1
      spam: 0,
    })
    expect(countSubscriberTotals(subscriptions).get('ana')).toBe(2)
    expect(countSubscriberTotals(subscriptions).get('bia')).toBe(1)
  })

  it('lists the 5 most recent triggers in reverse chronological order', () => {
    const events = [
      { ...ev('1', 'ana'), created_at: '2026-01-01T00:00:01Z' },
      { ...ev('2', 'bia'), created_at: '2026-01-01T00:00:05Z' },
      { ...ev('3', 'caio'), created_at: '2026-01-01T00:00:03Z' },
      { ...ev('4', 'ana'), created_at: '2026-01-01T00:00:08Z' },
      { ...ev('5', 'bia'), created_at: '2026-01-01T00:00:07Z' },
      { ...ev('6', 'caio'), created_at: '2026-01-01T00:00:06Z' },
    ]
    const recent = fairPanelStats([sub('bia', 'ana')], events).recent
    expect(recent.map((e) => e.id)).toEqual(['4', '5', '6', '2', '3'])
  })
})

describe('fairStatsForStudent', () => {
  it('summarizes subscribed / triggered / received counts for the report', () => {
    const subscriptions = [sub('ana', 'bia'), sub('ana', 'caio'), sub('bia', 'ana')]
    const events = [ev('1', 'ana'), ev('2', 'bia'), ev('3', 'caio'), ev('4', 'bia')]
    expect(fairStatsForStudent('ana', subscriptions, events)).toEqual({
      subscribed: 2,
      triggered: 1,
      received: 3,
    })
  })
})
