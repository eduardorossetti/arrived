import { type E2OptionId, STATION1, STATION2 } from './content'

function payloadField(payload: unknown, field: string): unknown {
  return payload !== null && typeof payload === 'object' && !Array.isArray(payload)
    ? (payload as Record<string, unknown>)[field]
    : undefined
}

export function payloadString(payload: unknown, field: string, fallback = ''): string {
  const value = payloadField(payload, field)
  return typeof value === 'string' ? value : fallback
}

function nonNegInt(value: unknown, max: number): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max ? value : null
}

export function round1(payload: unknown) {
  const delay = nonNegInt(payloadField(payload, 'delay_ms'), 600000)
  return {
    visits: nonNegInt(payloadField(payload, 'visits'), 1000) ?? 0,
    delay_ms: delay,
    sold_out: delay === null && payloadField(payload, 'sold_out') === true,
  }
}

export function round2(payload: unknown) {
  const correct = payloadField(payload, 'correct') === true
  const rawBought = payloadField(payload, 'bought')
  const delay = nonNegInt(payloadField(payload, 'delay_ms'), 600000)
  return {
    wasted: nonNegInt(payloadField(payload, 'wasted'), 100) ?? 0,
    delay_ms: correct ? delay : null,
    correct,
    bought: typeof rawBought === 'boolean' ? rawBought : correct || delay !== null,
  }
}

export function round3(payload: unknown) {
  const subscribed = payloadString(payload, 'subscribed').trim().slice(0, 60)
  return {
    subscribed,
    delay_ms: nonNegInt(payloadField(payload, 'delay_ms'), 600000),
  }
}

export function votePayload(payload: unknown) {
  const round = payloadField(payload, 'round')
  return {
    round: round === 1 || round === 2 || round === 3 ? (round as 1 | 2 | 3) : 0,
    justification: payloadString(payload, 'justification'),
  }
}

const e1Allowed = Object.fromEntries(STATION1.questions.map((q) => [q.id, new Set(q.options.map((o) => o.id))]))

export type Station1Answer = {
  publisher: string
  subscriber: string
  event: string
  subscribe: string
}

export function station1(payload: unknown): Station1Answer {
  const pick = (id: keyof Station1Answer) => {
    const v = payloadString(payload, id)
    return e1Allowed[id]?.has(v) ? v : ''
  }
  return {
    publisher: pick('publisher'),
    subscriber: pick('subscriber'),
    event: pick('event'),
    subscribe: pick('subscribe'),
  }
}

const e2Allowed = new Set<string>(STATION2.options.map((o) => o.id))

function normalizeE2List(value: unknown): E2OptionId[] {
  if (!Array.isArray(value)) return []
  const unique = new Set<E2OptionId>()
  for (const item of value) {
    if (typeof item === 'string' && e2Allowed.has(item)) unique.add(item as E2OptionId)
  }
  return [...unique].sort()
}

export type Station2Answer = {
  dimensions: E2OptionId[]
  round3: E2OptionId[]
  justification: string
}

export function station2(payload: unknown): Station2Answer {
  return {
    dimensions: normalizeE2List(payloadField(payload, 'dimensions')),
    round3: normalizeE2List(payloadField(payload, 'round3')),
    justification: payloadString(payload, 'justification'),
  }
}

export type Station3Answer = {
  choice: '' | 'A' | 'B'
  justification: string
}

export function station3(payload: unknown): Station3Answer {
  const choice = payloadString(payload, 'choice')
  return {
    choice: choice === 'A' || choice === 'B' ? choice : '',
    justification: payloadString(payload, 'justification'),
  }
}

export type OrderPayload = {
  scenario: string
  publisher: string
  event: string
  subscribers: string[]
}

export function orderPayload(payload: unknown): OrderPayload {
  const rawList = payloadField(payload, 'subscribers')
  const subscribers = Array.isArray(rawList)
    ? rawList
        .filter((x): x is string => typeof x === 'string')
        .map((x) => x.trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 3)
    : []
  return {
    scenario: payloadString(payload, 'scenario').trim().slice(0, 120),
    publisher: payloadString(payload, 'publisher').trim().slice(0, 60),
    event: payloadString(payload, 'event').trim().slice(0, 60),
    subscribers,
  }
}
