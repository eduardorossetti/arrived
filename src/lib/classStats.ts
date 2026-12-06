import i18n from '../i18n'
import { localizedStation1, localizedStation2, localizedStation3, localizedVote } from '../i18n/lesson'
import { STATION3 } from './content'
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
    .map((s) => ({
      userId: s.user_id,
      name: names.get(s.user_id) ?? i18n.t('common:customer_fallback'),
      payload: s.payload,
    }))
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

/** Merges room submissions with the student's local submissions to avoid visual lag right after submitting. */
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
      who: names.get(s.user_id) ?? i18n.t('common:customer_fallback'),
      text: payloadString(s.payload, field).trim(),
    }))
    .filter((a) => a.text)
}

export function summarizeVotes(subs: readonly Pick<Submission, 'step' | 'payload'>[]) {
  const votes = subs.filter((s) => s.step === 'vote')
  const parsed = votes.map((s) => votePayload(s.payload))
  const total = parsed.length
  const options = localizedVote().options.map((o) => {
    const count = parsed.filter((v) => v.round === o.id).length
    return {
      id: o.id,
      name: o.name,
      count,
      ratio: total === 0 ? 0 : count / total,
      correct: o.id === 3,
    }
  })
  return { total, options }
}

export function summarizeE1(subs: readonly Pick<Submission, 'step' | 'payload'>[]) {
  const station1Copy = localizedStation1()
  const answers = subs.filter((s) => s.step === 'e1')
  const parsed = answers.map((s) => station1(s.payload))
  const total = answers.length
  const allCorrect = answers.filter((s) => correctE1(s.payload)).length
  const questions = station1Copy.questions.map((q) => {
    const options = q.options.map((o) => {
      const count = parsed.filter((a) => a[q.id] === o.id).length
      return {
        id: o.id,
        text: o.text,
        count,
        ratio: total === 0 ? 0 : count / total,
        correct: o.id === q.answerKey,
      }
    })
    const correctCount = options.find((o) => o.correct)?.count ?? 0
    return {
      id: q.id,
      label: q.label,
      answerKey: q.answerKey,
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
  const station2Copy = localizedStation2()
  const answers = subs.filter((s) => s.step === 'e2')
  const parsed = answers.map((s) => station2(s.payload))
  const total = parsed.length
  const answerKey = new Set<string>(station2Copy.answerKey)
  const allCorrect = answers.filter((s) => correctE2(s.payload)).length
  const options = station2Copy.options.map((o) => {
    const count = parsed.filter((a) => a.round3.includes(o.id)).length
    return {
      id: o.id,
      name: o.name,
      count,
      ratio: total === 0 ? 0 : count / total,
      correct: answerKey.has(o.id),
    }
  })
  return {
    total,
    allCorrect,
    allCorrectRatio: total === 0 ? 0 : allCorrect / total,
    options,
  }
}

export function summarizeE3(subs: readonly Pick<Submission, 'step' | 'payload'>[]) {
  const station3Copy = localizedStation3()
  const answers = subs.filter((s) => s.step === 'e3')
  const parsed = answers.map((s) => station3(s.payload))
  const total = parsed.length
  const options = station3Copy.proposals.map((o) => {
    const count = parsed.filter((a) => a.choice === o.id).length
    return {
      id: o.id,
      title: o.title,
      count,
      ratio: total === 0 ? 0 : count / total,
      correct: o.id === STATION3.answerKey,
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
    .filter((s) => s.step === 'order')
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((s) => ({
      id: s.id,
      userId: s.user_id,
      author: names.get(s.user_id) ?? i18n.t('common:customer_fallback'),
      order: orderPayload(s.payload),
    }))
}
