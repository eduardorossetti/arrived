import { useEffect, useMemo, useRef, useState } from 'react'

import {
  countSubscriberTotals,
  deliveriesForEvent,
  type FeiraEvent,
  type FeiraPublisher,
  type FeiraSubscription,
  feiraPanelStats,
  layoutFeiraNodes,
} from '../lib/feira'
import { prefersReducedMotion } from './retro/fx'

type Flight = {
  id: string
  fromId: string
  toId: string
  startedAt: number
}

const FLIGHT_MS = 1400

/** Grafo SVG ao vivo da Feira no telão: nós em círculo, setas de assinatura e envelopes animados. */
export function FeiraGraph({
  publishers,
  subscriptions,
  events,
}: {
  publishers: readonly FeiraPublisher[]
  subscriptions: readonly FeiraSubscription[]
  events: readonly FeiraEvent[]
}) {
  const reduced = prefersReducedMotion()
  const seenEvents = useRef(new Set<string>())
  const [flights, setFlights] = useState<Flight[]>([])
  const [, tick] = useState(0)
  const stats = feiraPanelStats(subscriptions, events)
  const nodes = useMemo(
    () => layoutFeiraNodes(publishers, { cx: 400, cy: 260, radius: publishers.length > 12 ? 200 : 220 }),
    [publishers],
  )
  const byId = useMemo(() => new Map(nodes.map((n) => [n.userId, n])), [nodes])
  const totals = countSubscriberTotals(subscriptions)

  useEffect(() => {
    if (events.length === 0) return
    const fresh: Flight[] = []
    for (const e of events) {
      if (seenEvents.current.has(e.id)) continue
      seenEvents.current.add(e.id)
      const recipients = deliveriesForEvent(e, subscriptions)
      const now = Date.now()
      for (const toId of recipients) {
        fresh.push({ id: `${e.id}:${toId}`, fromId: e.publisher_id, toId, startedAt: now })
      }
    }
    if (fresh.length === 0) return
    setFlights((prev) => [...prev, ...fresh].slice(-80))
  }, [events, subscriptions])

  useEffect(() => {
    if (flights.length === 0 || reduced) return
    const id = setInterval(() => {
      const now = Date.now()
      setFlights((prev) => prev.filter((f) => now - f.startedAt < FLIGHT_MS))
      tick((n) => n + 1)
    }, 50)
    return () => clearInterval(id)
  }, [flights.length, reduced])

  const recentNames = stats.ultimos.map((e) => {
    const pub = byId.get(e.publisher_id)
    return {
      id: e.id,
      label: `${pub?.name ?? 'Cliente'} · ${e.evento}`,
      delivered: deliveriesForEvent(e, subscriptions).length,
    }
  })

  return (
    <div className="feira-stage">
      <div className="feira-graph-wrap">
        <svg className="feira-graph" viewBox="0 0 800 520" role="img" aria-label="Rede de Observers da turma">
          <defs>
            <marker id="feira-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
              <path d="M0,0 L6,3 L0,6 Z" fill="var(--yellow)" />
            </marker>
          </defs>
          {subscriptions.map((s) => {
            const from = byId.get(s.subscriber_id)
            const to = byId.get(s.publisher_id)
            if (!from || !to) return null
            const dx = to.x - from.x
            const dy = to.y - from.y
            const len = Math.hypot(dx, dy) || 1
            const inset = 36
            const x1 = from.x + (dx / len) * inset
            const y1 = from.y + (dy / len) * inset
            const x2 = to.x - (dx / len) * inset
            const y2 = to.y - (dy / len) * inset
            return (
              <line
                key={`${s.subscriber_id}:${s.publisher_id}`}
                className="feira-edge"
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                markerEnd="url(#feira-arrow)"
              />
            )
          })}
          {!reduced &&
            flights.map((f) => {
              const from = byId.get(f.fromId)
              const to = byId.get(f.toId)
              if (!from || !to) return null
              const t = Math.min(1, (Date.now() - f.startedAt) / FLIGHT_MS)
              const x = from.x + (to.x - from.x) * t
              const y = from.y + (to.y - from.y) * t
              return (
                <g key={f.id} className="feira-envelope" transform={`translate(${x} ${y})`}>
                  <rect x={-10} y={-7} width={20} height={14} rx={2} />
                  <path d="M-10,-7 L0,2 L10,-7" />
                </g>
              )
            })}
          {nodes.map((n) => (
            <g key={n.userId} className="feira-node" transform={`translate(${n.x} ${n.y})`}>
              <circle r={28} />
              <text className="feira-node-name" y={-4}>
                {n.name}
              </text>
              <text className="feira-node-pub" y={10}>
                {n.publicadora}
              </text>
              <text className="feira-node-count" y={40}>
                {totals.get(n.userId) ?? 0} ass.
              </text>
            </g>
          ))}
          {nodes.length === 0 && (
            <text x={400} y={260} textAnchor="middle" className="feira-empty">
              Aguardando modelos publicados…
            </text>
          )}
        </svg>
      </div>
      <aside className="feira-panel">
        <h3>Feira de Observers</h3>
        <p className="feira-counters">
          Assinaturas: {stats.assinaturas} · Disparos: {stats.disparos} · Notificações entregues: {stats.notificacoes} ·
          Spam: {stats.spam}
        </p>
        <h4>Últimos disparos</h4>
        {recentNames.length === 0 ? (
          <p className="hint">Nenhum disparo ainda.</p>
        ) : (
          <ul className="feira-recent">
            {recentNames.map((r) => (
              <li key={r.id}>
                <b>{r.label}</b>
                <small>
                  → {r.delivered} assinante{r.delivered === 1 ? '' : 's'}
                </small>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  )
}
