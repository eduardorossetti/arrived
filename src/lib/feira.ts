/** Feira de Observers — grafo, contadores e filtro de entrega (fase mural). */

export type FeiraSubscription = {
  room_code: string
  subscriber_id: string
  publisher_id: string
  created_at: string
}

export type FeiraEvent = {
  id: string
  room_code: string
  publisher_id: string
  evento: string
  created_at: string
}

export type FeiraPublisher = {
  userId: string
  name: string
  publicadora: string
  evento: string
  cenario: string
}

export type FeiraNode = FeiraPublisher & { x: number; y: number }

export type FeiraLayoutOpts = { cx: number; cy: number; radius: number }

/** Nós em círculo (primeiro no topo); um único nó fica no centro. */
export function layoutFeiraNodes(publishers: readonly FeiraPublisher[], opts: FeiraLayoutOpts): FeiraNode[] {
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

/** IDs dos assinantes que devem receber o disparo no estado atual. */
export function deliveriesForEvent(
  event: Pick<FeiraEvent, 'publisher_id'>,
  subscriptions: readonly FeiraSubscription[],
): string[] {
  return subscriptions.filter((s) => s.publisher_id === event.publisher_id).map((s) => s.subscriber_id)
}

/** Caixa de entrada: eventos de publishers que o aluno assina agora (exceto os próprios). */
export function filterInboxEvents(
  events: readonly FeiraEvent[],
  myUserId: string,
  subscriptions: readonly FeiraSubscription[],
): FeiraEvent[] {
  const subscribedPublishers = new Set(
    subscriptions.filter((s) => s.subscriber_id === myUserId).map((s) => s.publisher_id),
  )
  return events.filter((e) => e.publisher_id !== myUserId && subscribedPublishers.has(e.publisher_id))
}

export function countSubscriberTotals(subscriptions: readonly FeiraSubscription[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const s of subscriptions) {
    map.set(s.publisher_id, (map.get(s.publisher_id) ?? 0) + 1)
  }
  return map
}

export type FeiraPanelStats = {
  assinaturas: number
  disparos: number
  notificacoes: number
  spam: 0
  ultimos: FeiraEvent[]
}

/** Contadores do painel do telão; notificações = soma dos assinantes atuais por disparo. */
export function feiraPanelStats(
  subscriptions: readonly FeiraSubscription[],
  events: readonly FeiraEvent[],
): FeiraPanelStats {
  const byPub = countSubscriberTotals(subscriptions)
  let notificacoes = 0
  for (const e of events) {
    notificacoes += byPub.get(e.publisher_id) ?? 0
  }
  const ultimos = [...events].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5)
  return {
    assinaturas: subscriptions.length,
    disparos: events.length,
    notificacoes,
    spam: 0,
    ultimos,
  }
}

export function feiraStatsForStudent(
  userId: string,
  subscriptions: readonly FeiraSubscription[],
  events: readonly FeiraEvent[],
): { assinou: number; disparou: number; recebeu: number } {
  const mine = subscriptions.filter((s) => s.subscriber_id === userId)
  const subscribed = new Set(mine.map((s) => s.publisher_id))
  return {
    assinou: mine.length,
    disparou: events.filter((e) => e.publisher_id === userId).length,
    recebeu: events.filter((e) => e.publisher_id !== userId && subscribed.has(e.publisher_id)).length,
  }
}

/** Constrói a lista de publicadoras a partir das encomendas publicadas. */
export function publishersFromOrders(
  orders: readonly {
    userId: string
    author: string
    order: { cenario: string; publicadora: string; evento: string }
  }[],
): FeiraPublisher[] {
  return orders.map((o) => ({
    userId: o.userId,
    name: o.author,
    publicadora: o.order.publicadora,
    evento: o.order.evento,
    cenario: o.order.cenario,
  }))
}
