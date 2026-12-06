import { translate } from '../i18n'
import { localizedStation1, localizedVote } from '../i18n/lesson'
import { orderPayload, station1, station2 } from './payload'

import type { E1Question } from './content'

const tf = (key: string, options?: Record<string, unknown>) => translate(`feedback:${key}`, options)

function normalizeText(raw: string): string {
  return raw.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

function normalizeRole(raw: string): string {
  const base = normalizeText(raw)
  const alnum = base.replace(/[^a-z0-9]+/g, '')
  return alnum || base.trim()
}

const PAST_EVENT_WORDS = new Set([
  'changed',
  'updated',
  'created',
  'added',
  'removed',
  'deleted',
  'arrived',
  'published',
  'received',
  'sent',
  'opened',
  'closed',
  'completed',
  'finished',
  'dropped',
  'expired',
  'paid',
  'shipped',
  'delivered',
  'triggered',
  'occurred',
  'started',
  'stopped',
  'failed',
  'placed',
  'confirmed',
  'canceled',
  'cancelled',
  'released',
  'posted',
  'uploaded',
  'downloaded',
  'saved',
  'loaded',
  'sold',
  'bought',
  'rose',
  'fell',
  'went',
  'came',
  'began',
  'ended',
  'restocked',
  'done',
  'ready',
  'found',
  'lost',
  'won',
  'left',
])

const NON_EVENT_NOUNS = new Set([
  'speed',
  'need',
  'seed',
  'feed',
  'bleed',
  'breed',
  'indeed',
  'red',
  'bed',
  'shed',
  'sled',
])

export function looksLikePastEvent(raw: string): boolean {
  const trimmed = raw.trim()
  if (!trimmed) return false

  const norm = normalizeText(trimmed)
  if (norm.includes('_') && /[a-z0-9]/.test(norm)) return true

  const spaced = trimmed.replace(/([a-z\p{Ll}0-9])([A-Z\p{Lu}])/gu, '$1 $2')
  const tokens = normalizeText(spaced)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)

  for (const token of tokens) {
    if (PAST_EVENT_WORDS.has(token)) return true
    if (NON_EVENT_NOUNS.has(token)) continue
    if (token.length >= 5 && token.endsWith('ed')) return true
  }
  return false
}

export type ModelFeedbackItem = {
  kind: 'ok' | 'tip'
  icon: '✔' | '💡'
  text: string
}

export function reviewObserverModel(payload: unknown): ModelFeedbackItem[] {
  const order = orderPayload(payload)
  const pub = order.publisher
  const ev = order.event
  const subs = order.subscribers

  const pubNorm = pub ? normalizeRole(pub) : ''
  const subNorms = subs.map(normalizeRole)

  const pubEqualsSub = Boolean(pubNorm) && subNorms.some((s) => s === pubNorm)
  const duplicateSubs = subNorms.length >= 2 && new Set(subNorms).size < subNorms.length
  const badEvent = Boolean(ev) && !looksLikePastEvent(ev)

  const items: ModelFeedbackItem[] = []
  if (pubEqualsSub) {
    items.push({
      kind: 'tip',
      icon: '💡',
      text: tf('model_pub_self_sub'),
    })
  }
  if (duplicateSubs) {
    items.push({
      kind: 'tip',
      icon: '💡',
      text: tf('model_dup_subs'),
    })
  }
  if (badEvent) {
    items.push({
      kind: 'tip',
      icon: '💡',
      text: tf('model_bad_event'),
    })
  }

  const allRolesFilled = Boolean(pub && ev && subs.length >= 1)
  const hasStructuralIssue = pubEqualsSub || duplicateSubs || badEvent

  if (allRolesFilled && !hasStructuralIssue) {
    items.push({
      kind: 'ok',
      icon: '✔',
      text: tf('model_clean'),
    })
  }

  if (allRolesFilled && subs.length === 1 && !pubEqualsSub) {
    items.push({
      kind: 'tip',
      icon: '💡',
      text: tf('model_single_tip'),
    })
  }

  return items
}

function e1RoleLabel(id: E1Question['id']): string {
  return tf(`e1_role_${id}`)
}

export type E1Mistake = {
  id: E1Question['id']
  role: string
  label: string
  selected: string | null
  correct: string
  why: string | null
}

export function e1Mistakes(payload: unknown): E1Mistake[] {
  const ans = station1(payload)
  const mistakes: E1Mistake[] = []
  for (const q of localizedStation1().questions) {
    if (ans[q.id] === q.answerKey) continue
    const chosen = q.options.find((o) => o.id === ans[q.id])
    const right = q.options.find((o) => o.id === q.answerKey)!
    mistakes.push({
      id: q.id,
      role: e1RoleLabel(q.id),
      label: q.label,
      selected: chosen?.text ?? null,
      correct: right.text,
      why: chosen?.why ?? null,
    })
  }
  return mistakes
}

export function formatE1MistakeShort(m: E1Mistake): string {
  if (m.selected && m.why) {
    return tf('e1_mistake_selected', { role: m.role, selected: m.selected, why: m.why, correct: m.correct })
  }
  return tf('e1_mistake_blank', { role: m.role, correct: m.correct })
}

/** Formative feedback for incorrect choices in Station 2 (extra options selected). */
export function e2MistakeNotes(payload: unknown): string[] {
  const { round3 } = station2(payload)
  const notes: string[] = []
  if (round3.includes('time')) {
    notes.push(tf('e2_time'))
  }
  if (round3.includes('performance') || round3.includes('security')) {
    notes.push(tf('e2_other'))
  }
  return notes
}

export type GuessFeedback = {
  matched: boolean
  term: string | null
  text: string
}

const GUESS_KEYWORDS: { pattern: RegExp; labelKey: string }[] = [
  { pattern: /\bobserver\b/, labelKey: 'guess_kw_observer' },
  { pattern: /notific|notify/, labelKey: 'guess_kw_notifications' },
  { pattern: /subscri[bp]/, labelKey: 'guess_kw_subscriptions' },
  { pattern: /\bevent/, labelKey: 'guess_kw_events' },
  { pattern: /\b(?:alert|warn|inform|update|signal)/, labelKey: 'guess_kw_alerts' },
  { pattern: /coupl|decoupl/, labelKey: 'guess_kw_decoupling' },
  { pattern: /\bpattern|\bdesign/, labelKey: 'guess_kw_patterns' },
]

export function reviewGuess(raw: string): GuessFeedback | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const norm = normalizeText(trimmed)
  for (const kw of GUESS_KEYWORDS) {
    if (kw.pattern.test(norm)) {
      const term = tf(kw.labelKey)
      return {
        matched: true,
        term,
        text: tf('guess_matched', { term }),
      }
    }
  }
  return {
    matched: false,
    term: null,
    text: tf('guess_default'),
  }
}

export type VoteFeedback = {
  round: 1 | 2 | 3
  name: string
  correct: boolean
  text: string
}

export function getVoteFeedback(round: number): VoteFeedback | null {
  const opt = localizedVote().options.find((o) => o.id === round)
  if (!opt) return null
  return {
    round: opt.id,
    name: opt.name,
    correct: opt.id === 3,
    text: opt.feedback,
  }
}
