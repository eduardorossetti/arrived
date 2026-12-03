import { type E2OptionId, ESTACAO1, ESTACAO2 } from './content'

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
  const atraso = nonNegInt(payloadField(payload, 'atraso_ms'), 600000)
  return {
    visitas: nonNegInt(payloadField(payload, 'visitas'), 1000) ?? 0,
    atraso_ms: atraso,
    esgotado: atraso === null && payloadField(payload, 'esgotado') === true,
  }
}

export function round2(payload: unknown) {
  const certo = payloadField(payload, 'certo') === true
  const rawComprou = payloadField(payload, 'comprou')
  const atraso = nonNegInt(payloadField(payload, 'atraso_ms'), 600000)
  return {
    inuteis: nonNegInt(payloadField(payload, 'inuteis'), 100) ?? 0,
    atraso_ms: certo ? atraso : null,
    certo,
    comprou: typeof rawComprou === 'boolean' ? rawComprou : certo || atraso !== null,
  }
}

export function round3(payload: unknown) {
  const assinou = payloadString(payload, 'assinou').trim().slice(0, 60)
  return {
    assinou,
    atraso_ms: nonNegInt(payloadField(payload, 'atraso_ms'), 600000),
  }
}

export function votePayload(payload: unknown) {
  const rodada = payloadField(payload, 'rodada')
  return {
    rodada: rodada === 1 || rodada === 2 || rodada === 3 ? (rodada as 1 | 2 | 3) : 0,
    justificativa: payloadString(payload, 'justificativa'),
  }
}

const e1Allowed = Object.fromEntries(ESTACAO1.perguntas.map((q) => [q.id, new Set(q.opcoes.map((o) => o.id))]))

export type Station1Answer = {
  publicadora: string
  assinante: string
  evento: string
  subscribe: string
}

export function station1(payload: unknown): Station1Answer {
  const pick = (id: keyof Station1Answer) => {
    const v = payloadString(payload, id)
    return e1Allowed[id]?.has(v) ? v : ''
  }
  return {
    publicadora: pick('publicadora'),
    assinante: pick('assinante'),
    evento: pick('evento'),
    subscribe: pick('subscribe'),
  }
}

const e2Allowed = new Set<string>(ESTACAO2.opcoes.map((o) => o.id))

function normalizeE2List(value: unknown): E2OptionId[] {
  if (!Array.isArray(value)) return []
  const unique = new Set<E2OptionId>()
  for (const item of value) {
    if (typeof item === 'string' && e2Allowed.has(item)) unique.add(item as E2OptionId)
  }
  return [...unique].sort()
}

export type Station2Answer = {
  dimensoes: E2OptionId[]
  rodada3: E2OptionId[]
  justificativa: string
}

export function station2(payload: unknown): Station2Answer {
  return {
    dimensoes: normalizeE2List(payloadField(payload, 'dimensoes')),
    rodada3: normalizeE2List(payloadField(payload, 'rodada3')),
    justificativa: payloadString(payload, 'justificativa'),
  }
}

export type Station3Answer = {
  escolha: '' | 'A' | 'B'
  justificativa: string
}

export function station3(payload: unknown): Station3Answer {
  const escolha = payloadString(payload, 'escolha')
  return {
    escolha: escolha === 'A' || escolha === 'B' ? escolha : '',
    justificativa: payloadString(payload, 'justificativa'),
  }
}

export type OrderPayload = {
  cenario: string
  publicadora: string
  evento: string
  assinantes: string[]
}

export function orderPayload(payload: unknown): OrderPayload {
  const rawList = payloadField(payload, 'assinantes')
  const assinantes = Array.isArray(rawList)
    ? rawList
        .filter((x): x is string => typeof x === 'string')
        .map((x) => x.trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 3)
    : []
  return {
    cenario: payloadString(payload, 'cenario').trim().slice(0, 120),
    publicadora: payloadString(payload, 'publicadora').trim().slice(0, 60),
    evento: payloadString(payload, 'evento').trim().slice(0, 60),
    assinantes,
  }
}
