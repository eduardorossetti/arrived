import { ESTACAO1, ESTACAO2, ESTACAO3, VOTO } from './content'
import { type OrderPayload, orderPayload, payloadString, station1, station2, station3, votePayload } from './payload'
import { correctE1, correctE2 } from './report'

import type { NamedEntry } from './game'
import type { Player, Submission } from './room'

export function namedSubs(
  subs: readonly Pick<Submission, 'user_id' | 'step' | 'payload'>[],
  step: string,
  names: ReadonlyMap<string, string>,
): NamedEntry[] {
  return subs
    .filter((s) => s.step === step)
    .map((s) => ({ userId: s.user_id, name: names.get(s.user_id) ?? 'Cliente', payload: s.payload }))
}

export function buildNamesMap(
  players: readonly Pick<Player, 'user_id' | 'name'>[],
  me?: Pick<Player, 'user_id' | 'name'> | null,
): Map<string, string> {
  const map = new Map<string, string>()
  if (me) map.set(me.user_id, me.name)
  for (const p of players) map.set(p.user_id, p.name)
  return map
}

function isNotOlder(candidate: string, current: string): boolean {
  const a = Date.parse(candidate)
  const b = Date.parse(current)
  if (Number.isFinite(a) && Number.isFinite(b)) return a >= b
  return candidate >= current
}

/** Mescla envios da sala com os envios locais do aluno para evitar atraso visual logo após enviar. */
export function mergeRoomSubmissions(
  roomSubs: readonly Submission[],
  mine: Readonly<Record<string, Submission>>,
  roomCode: string,
): Submission[] {
  const byKey = new Map<string, Submission>()
  for (const s of roomSubs) {
    if (s.room_code !== roomCode) continue
    byKey.set(`${s.user_id}:${s.step}`, s)
  }
  for (const s of Object.values(mine)) {
    if (s.room_code !== roomCode) continue
    const key = `${s.user_id}:${s.step}`
    const existing = byKey.get(key)
    if (!existing || isNotOlder(s.updated_at, existing.updated_at)) {
      byKey.set(key, s)
    }
  }
  return [...byKey.values()]
}

export type TextAnswerItem = {
  id: string
  who: string
  text: string
}

export function extractTextAnswers(
  subs: readonly Pick<Submission, 'id' | 'user_id' | 'step' | 'payload'>[],
  step: string,
  names: ReadonlyMap<string, string>,
  field: string,
): TextAnswerItem[] {
  return subs
    .filter((s) => s.step === step)
    .map((s) => ({
      id: s.id,
      who: names.get(s.user_id) ?? 'Cliente',
      text: payloadString(s.payload, field).trim(),
    }))
    .filter((a) => a.text)
}

export function summarizeVotes(subs: readonly Pick<Submission, 'step' | 'payload'>[]) {
  const votes = subs.filter((s) => s.step === 'voto')
  const parsed = votes.map((s) => votePayload(s.payload))
  const total = parsed.length
  const options = VOTO.opcoes.map((o) => {
    const count = parsed.filter((v) => v.rodada === o.id).length
    return {
      id: o.id,
      nome: o.nome,
      count,
      ratio: total === 0 ? 0 : count / total,
      correct: o.id === 3,
    }
  })
  return { total, options }
}

export function summarizeE1(subs: readonly Pick<Submission, 'step' | 'payload'>[]) {
  const answers = subs.filter((s) => s.step === 'e1')
  const parsed = answers.map((s) => station1(s.payload))
  const total = answers.length
  const allCorrect = answers.filter((s) => correctE1(s.payload)).length
  const questions = ESTACAO1.perguntas.map((q) => {
    const options = q.opcoes.map((o) => {
      const count = parsed.filter((a) => a[q.id] === o.id).length
      return {
        id: o.id,
        texto: o.texto,
        count,
        ratio: total === 0 ? 0 : count / total,
        correct: o.id === q.gabarito,
      }
    })
    const correctCount = options.find((o) => o.correct)?.count ?? 0
    return {
      id: q.id,
      rotulo: q.rotulo,
      gabarito: q.gabarito,
      correctCount,
      correctRatio: total === 0 ? 0 : correctCount / total,
      options,
    }
  })
  return {
    total,
    allCorrect,
    allCorrectRatio: total === 0 ? 0 : allCorrect / total,
    questions,
  }
}

export function summarizeE2(subs: readonly Pick<Submission, 'step' | 'payload'>[]) {
  const answers = subs.filter((s) => s.step === 'e2')
  const parsed = answers.map((s) => station2(s.payload))
  const total = parsed.length
  const gDim = new Set<string>(ESTACAO2.gabarito.dimensoes)
  const gR3 = new Set<string>(ESTACAO2.gabarito.rodada3)
  const allCorrect = answers.filter((s) => correctE2(s.payload)).length
  const dimensoes = ESTACAO2.opcoes.map((o) => {
    const count = parsed.filter((a) => a.dimensoes.includes(o.id)).length
    return {
      id: o.id,
      nome: o.nome,
      count,
      ratio: total === 0 ? 0 : count / total,
      correct: gDim.has(o.id),
    }
  })
  const rodada3 = ESTACAO2.opcoes.map((o) => {
    const count = parsed.filter((a) => a.rodada3.includes(o.id)).length
    return {
      id: o.id,
      nome: o.nome,
      count,
      ratio: total === 0 ? 0 : count / total,
      correct: gR3.has(o.id),
    }
  })
  return {
    total,
    allCorrect,
    allCorrectRatio: total === 0 ? 0 : allCorrect / total,
    dimensoes,
    rodada3,
  }
}

export function summarizeE3(subs: readonly Pick<Submission, 'step' | 'payload'>[]) {
  const answers = subs.filter((s) => s.step === 'e3')
  const parsed = answers.map((s) => station3(s.payload))
  const total = parsed.length
  const options = ESTACAO3.ordens.map((o) => {
    const count = parsed.filter((a) => a.escolha === o.id).length
    return {
      id: o.id,
      titulo: o.titulo,
      count,
      ratio: total === 0 ? 0 : count / total,
      correct: o.id === ESTACAO3.gabarito,
    }
  })
  return { total, options }
}

export type PublishedOrderItem = {
  id: string
  userId: string
  author: string
  order: OrderPayload
}

export function listPublishedOrders(
  subs: readonly Pick<Submission, 'id' | 'user_id' | 'step' | 'payload' | 'created_at'>[],
  names: ReadonlyMap<string, string>,
): PublishedOrderItem[] {
  return subs
    .filter((s) => s.step === 'encomenda')
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((s) => ({
      id: s.id,
      userId: s.user_id,
      author: names.get(s.user_id) ?? 'Cliente',
      order: orderPayload(s.payload),
    }))
}
