/** Observer Fair — graph layout, counters, and delivery filter (fair phase). */

export type FairSubscription = {
  room_code: string
  subscriber_id: string
  publisher_id: string
  created_at: string
}

export type FairEvent = {
  id: string
  room_code: string
  publisher_id: string
  event: string
  created_at: string
}

export type FairPublisher = {
  userId: string
  name: string
  publisher: string
  event: string
  scenario: string
}

export type FairNode = FairPublisher & { x: number; y: number }

export type FairLayoutOpts = { cx: number; cy: number; radius: number }

/** Arranges nodes on a circle (first at the top); a single node sits in the center. */
export function layoutFairNodes(publishers: readonly FairPublisher[], opts: FairLayoutOpts): FairNode[] {
  const { cx, cy, radius } = opts
  const n = publishers.length
  if (n === 0) return []
  if (n === 1) {
    const p = publishers[0]
    return [{ ...p, x: cx, y: cy }]
  }
  return publishers.map((p, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n
    return {
      ...p,
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    }
  })
}

/** Subscriber IDs that should receive the event given current subscriptions. */
export function deliveriesForEvent(
  event: Pick<FairEvent, 'publisher_id'>,
  subscriptions: readonly FairSubscription[],
): string[] {
  return subscriptions.filter((s) => s.publisher_id === event.publisher_id).map((s) => s.subscriber_id)
}

/** Student inbox: events from publishers the student currently subscribes to (excluding self). */
export function filterInboxEvents(
  events: readonly FairEvent[],
  myUserId: string,
  subscriptions: readonly FairSubscription[],
): FairEvent[] {
  const subscribedPublishers = new Set(
    subscriptions.filter((s) => s.subscriber_id === myUserId).map((s) => s.publisher_id),
  )
  return events.filter((e) => e.publisher_id !== myUserId && subscribedPublishers.has(e.publisher_id))
}

export function countSubscriberTotals(subscriptions: readonly FairSubscription[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const s of subscriptions) {
    map.set(s.publisher_id, (map.get(s.publisher_id) ?? 0) + 1)
  }
  return map
}

export type FairPanelStats = {
  subscriptions: number
  triggers: number
  notifications: number
  spam: 0
  recent: FairEvent[]
}

/** Host panel counters; notifications = sum of current subscribers per trigger. */
export function fairPanelStats(
  subscriptions: readonly FairSubscription[],
  events: readonly FairEvent[],
): FairPanelStats {
  const byPub = countSubscriberTotals(subscriptions)
  let notifications = 0
  for (const e of events) {
    notifications += byPub.get(e.publisher_id) ?? 0
  }
  const recent = [...events].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5)
  return {
    subscriptions: subscriptions.length,
    triggers: events.length,
    notifications,
    spam: 0,
    recent,
  }
}

export function fairStatsForStudent(
  userId: string,
  subscriptions: readonly FairSubscription[],
  events: readonly FairEvent[],
): { subscribed: number; triggered: number; received: number } {
  const mine = subscriptions.filter((s) => s.subscriber_id === userId)
  const subscribed = new Set(mine.map((s) => s.publisher_id))
  return {
    subscribed: mine.length,
    triggered: events.filter((e) => e.publisher_id === userId).length,
    received: events.filter((e) => e.publisher_id !== userId && subscribed.has(e.publisher_id)).length,
  }
}

/** Builds the publisher list from published Observer models. */
export function publishersFromOrders(
  orders: readonly {
    userId: string
    author: string
    order: { scenario: string; publisher: string; event: string }
  }[],
): FairPublisher[] {
  return orders.map((o) => ({
    userId: o.userId,
    name: o.author,
    publisher: o.order.publisher,
    event: o.order.event,
    scenario: o.order.scenario,
  }))
}
