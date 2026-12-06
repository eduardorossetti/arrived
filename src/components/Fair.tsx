import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  countSubscriberTotals,
  deliveriesForEvent,
  type FairEvent,
  type FairPublisher,
  type FairSubscription,
  fairPanelStats,
  layoutFairNodes,
} from '../lib/fair'
import { prefersReducedMotion } from './retro/fx'

type Flight = {
  id: string
  fromId: string
  toId: string
  startedAt: number
}

const FLIGHT_MS = 1400

/** Live Observer Fair SVG graph on the main screen: circular nodes, subscription arrows, and flying envelopes. */
export function FairGraph({
  publishers,
  subscriptions,
  events,
}: {
  publishers: readonly FairPublisher[]
  subscriptions: readonly FairSubscription[]
  events: readonly FairEvent[]
}) {
  const { t } = useTranslation('fair')
  const reduced = prefersReducedMotion()
  const seenEvents = useRef(new Set<string>())
  const [flights, setFlights] = useState<Flight[]>([])
  const [, tick] = useState(0)
  const stats = fairPanelStats(subscriptions, events)
  const nodes = useMemo(
    () => layoutFairNodes(publishers, { cx: 400, cy: 260, radius: publishers.length > 12 ? 200 : 220 }),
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

  const recentNames = stats.recent.map((e) => {
    const pub = byId.get(e.publisher_id)
    return {
      id: e.id,
      label: `${pub?.name ?? t('common:customer_fallback')} · ${e.event}`,
      delivered: deliveriesForEvent(e, subscriptions).length,
    }
  })

  return (
    <div className="fair-stage">
      <div className="fair-graph-wrap">
        <svg className="fair-graph" viewBox="0 0 800 520" role="img" aria-label={t('network_aria')}>
          <defs>
            <marker id="fair-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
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
                className="fair-edge"
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                markerEnd="url(#fair-arrow)"
              />
            )
          })}
          {!reduced &&
            flights.map((f) => {
              const from = byId.get(f.fromId)
              const to = byId.get(f.toId)
              if (!from || !to) return null
              const progress = Math.min(1, (Date.now() - f.startedAt) / FLIGHT_MS)
              const x = from.x + (to.x - from.x) * progress
              const y = from.y + (to.y - from.y) * progress
              return (
                <g key={f.id} className="fair-envelope" transform={`translate(${x} ${y})`}>
                  <rect x={-10} y={-7} width={20} height={14} rx={2} />
                  <path d="M-10,-7 L0,2 L10,-7" />
                </g>
              )
            })}
          {nodes.map((n) => (
            <g key={n.userId} className="fair-node" transform={`translate(${n.x} ${n.y})`}>
              <circle r={28} />
              <text className="fair-node-name" y={-4}>
                {n.name}
              </text>
              <text className="fair-node-pub" y={10}>
                {n.publisher}
              </text>
              <text className="fair-node-count" y={40}>
                {t('node_subs', { count: totals.get(n.userId) ?? 0 })}
              </text>
            </g>
          ))}
          {nodes.length === 0 && (
            <text x={400} y={260} textAnchor="middle" className="fair-empty">
              {t('waiting_models')}
            </text>
          )}
        </svg>
      </div>
      <aside className="fair-panel">
        <h3>{t('title')}</h3>
        <p className="fair-counters">
          {t('counters', {
            subs: stats.subscriptions,
            triggers: stats.triggers,
            delivered: stats.notifications,
            spam: stats.spam,
          })}
        </p>
        <h4>{t('recent_triggers')}</h4>
        {recentNames.length === 0 ? (
          <p className="hint">{t('no_triggers_yet')}</p>
        ) : (
          <ul className="fair-recent">
            {recentNames.map((r) => (
              <li key={r.id}>
                <b>{r.label}</b>
                <small>{t('delivered', { count: r.delivered })}</small>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  )
}
