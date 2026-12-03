import { type E1Question, ESTACAO1, VOTO } from './content'
import { orderPayload, station1, station2 } from './payload'

function normalizeText(raw: string): string {
  return raw.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

function normalizeRole(raw: string): string {
  const base = normalizeText(raw)
  const alnum = base.replace(/[^a-z0-9]+/g, '')
  return alnum || base.trim()
}

const PAST_EVENT_WORDS = new Set([
  'chegou',
  'baixou',
  'subiu',
  'caiu',
  'saiu',
  'mudou',
  'abriu',
  'fechou',
  'venceu',
  'passou',
  'entrou',
  'voltou',
  'terminou',
  'comecou',
  'iniciou',
  'acabou',
  'publicado',
  'publicada',
  'entregue',
  'aberto',
  'aberta',
  'feito',
  'feita',
  'pronto',
  'pronta',
  'esgotado',
  'esgotada',
  'veio',
  'foi',
  'deu',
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
])

const NON_EVENT_NOUNS = new Set([
  'pedido',
  'mercado',
  'dado',
  'dados',
  'recado',
  'resultado',
  'teclado',
  'estado',
  'lado',
  'feriado',
  'cuidado',
  'speed',
  'need',
  'seed',
  'feed',
  'bleed',
  'breed',
  'indeed',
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
    if (token.length >= 4 && /(?:ou|eu|iu|ado|ada|ados|adas|ido|ida|idos|idas)$/.test(token)) return true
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
  const pub = order.publicadora
  const ev = order.evento
  const subs = order.assinantes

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
      text: 'A publicadora não deve ser também assinante dela mesma — quem avisa e quem é avisado são papéis diferentes.',
    })
  }
  if (duplicateSubs) {
    items.push({
      kind: 'tip',
      icon: '💡',
      text: 'Há assinantes repetidos — liste assinantes diferentes para representar interessados distintos no evento.',
    })
  }
  if (badEvent) {
    items.push({
      kind: 'tip',
      icon: '💡',
      text: 'Nomeie o evento como algo que aconteceu (ex.: preco_baixou), não como uma ação a fazer.',
    })
  }

  const allRolesFilled = Boolean(pub && ev && subs.length >= 1)
  const hasStructuralIssue = pubEqualsSub || duplicateSubs || badEvent

  if (allRolesFilled && !hasStructuralIssue) {
    items.push({
      kind: 'ok',
      icon: '✔',
      text: 'Papéis bem separados: a publicadora não precisa conhecer as classes concretas dos assinantes.',
    })
  }

  if (allRolesFilled && subs.length === 1 && !pubEqualsSub) {
    items.push({
      kind: 'tip',
      icon: '💡',
      text: 'Funciona! O Observer mostra mais valor com vários assinantes — que outro objeto se interessaria por esse evento?',
    })
  }

  return items
}

const E1_ROLE_LABELS: Record<E1Question['id'], string> = {
  publicadora: 'Publicadora',
  assinante: 'Assinantes',
  evento: 'Evento',
  subscribe: 'Subscribe',
}

export type E1Mistake = {
  id: E1Question['id']
  papel: string
  rotulo: string
  marcou: string | null
  correta: string
  porque: string | null
}

export function e1Mistakes(payload: unknown): E1Mistake[] {
  const ans = station1(payload)
  const mistakes: E1Mistake[] = []
  for (const q of ESTACAO1.perguntas) {
    if (ans[q.id] === q.gabarito) continue
    const chosen = q.opcoes.find((o) => o.id === ans[q.id])
    const right = q.opcoes.find((o) => o.id === q.gabarito)!
    mistakes.push({
      id: q.id,
      papel: E1_ROLE_LABELS[q.id],
      rotulo: q.rotulo,
      marcou: chosen?.texto ?? null,
      correta: right.texto,
      porque: chosen?.porque ?? null,
    })
  }
  return mistakes
}

export function formatE1MistakeShort(m: E1Mistake): string {
  if (m.marcou && m.porque) {
    return `✘ ${m.papel}: marcou "${m.marcou}" — ${m.porque} (Correta: ${m.correta})`
  }
  return `✘ ${m.papel}: sem resposta marcada (Correta: ${m.correta})`
}

/** Feedback formativo para escolhas erradas na Estação 2 (só opções marcadas a mais). */
export function e2MistakeNotes(payload: unknown): string[] {
  const { rodada3 } = station2(payload)
  const notes: string[] = []
  if (rodada3.includes('tempo')) {
    notes.push(
      'Tempo: as partes não precisam estar conectadas ao mesmo tempo; o aviso espera por quem está desconectado. Não foi garantido na rodada 3: a loja só avisou quem estava conectado e inscrito no instante da chegada. Quem entrou ou assinou depois perdeu o aviso, porque ele não ficou guardado.',
    )
  }
  if (rodada3.includes('desempenho') || rodada3.includes('seguranca')) {
    notes.push('Desempenho e segurança não são formas de desacoplamento no artigo.')
  }
  return notes
}

export type GuessFeedback = {
  matched: boolean
  term: string | null
  text: string
}

const GUESS_KEYWORDS: { pattern: RegExp; label: string }[] = [
  { pattern: /\bobserv(?:er|ador(?:es)?)\b/, label: 'o padrão Observer' },
  { pattern: /notific/, label: 'notificações' },
  { pattern: /assin/, label: 'assinaturas (Observer)' },
  { pattern: /\bevento/, label: 'eventos' },
  { pattern: /\bavis(?:o|os|ar|a|ado|ada|ados|adas|ando)\b/, label: 'avisos' },
  { pattern: /acopl/, label: 'desacoplamento' },
  { pattern: /\bpadra|\bpadroe/, label: 'padrões de projeto (Observer)' },
]

export function reviewGuess(raw: string): GuessFeedback | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const norm = normalizeText(trimmed)
  for (const kw of GUESS_KEYWORDS) {
    if (kw.pattern.test(norm)) {
      return {
        matched: true,
        term: kw.label,
        text: `✔ Seu palpite chegou perto: a aula é sobre ${kw.label} sem acoplar quem avisa a quem é avisado.`,
      }
    }
  }
  return {
    matched: false,
    term: null,
    text: 'O objetivo era: avisar objetos sobre eventos sem acoplá-los. Guarde seu palpite — vamos ver onde ele aparece nas estações.',
  }
}

export type VoteFeedback = {
  rodada: 1 | 2 | 3
  nome: string
  correct: boolean
  text: string
}

export function getVoteFeedback(rodada: number): VoteFeedback | null {
  const opt = VOTO.opcoes.find((o) => o.id === rodada)
  if (!opt) return null
  return {
    rodada: opt.id,
    nome: opt.nome,
    correct: opt.id === 3,
    text: opt.devolutiva,
  }
}
