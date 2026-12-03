import { useCallback, useEffect, useRef, useState } from 'react'

import { createClient, type RealtimeChannel } from '@supabase/supabase-js'

import {
  adjustedTargetArrivalMs,
  adjustedTargetSoldOutMs,
  type RoundStep,
  targetArrivalMs,
  targetSoldOutMs,
} from './game'
import { type PhaseId, phaseOf } from './phases'
import { SCORING_STEPS } from './report'

import type { FeiraEvent, FeiraSubscription } from './feira'

export type { FeiraEvent, FeiraSubscription }

const rawUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
// 'same-origin': a API do Supabase é servida pelo mesmo endereço do app (proxy do Vite + túnel), ver README.
const url = rawUrl === 'same-origin' ? window.location.origin : rawUrl
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const configured = Boolean(url && key)
const supabase = createClient(url ?? 'http://localhost', key ?? 'missing', {
  realtime: { params: { eventsPerSecond: 20 } },
})

export type Room = {
  code: string
  host_id: string
  phase: PhaseId
  phase_started_at: string
  timer_seconds: number | null
  timer_started_at: string | null
  /** null = timer correndo; preenchido = pausado desde esse instante (relógio do servidor). */
  timer_paused_at?: string | null
  /** Carimbo do servidor da última mudança de fase/timer, para descartar leituras antigas. */
  timer_changed_at?: string
  data: {
    mural?: { id?: string | null; revealPlatform?: boolean }
    diagnosticoQuadro?: 0 | 1
    seed?: string
    chegadaAlvoMs?: Partial<Record<RoundStep, number>>
    esgotaAlvoMs?: Partial<Record<RoundStep, number>>
  }
}

export type Player = { room_code: string; user_id: string; name: string; joined_at: string }

export type Submission<P = Record<string, unknown>> = {
  id: string
  room_code: string
  user_id: string
  step: string
  payload: P
  created_at: string
  updated_at: string
}

/* ---------- sessão anônima ---------- */

let sessionPromise: Promise<string> | null = null

function ensureSession(): Promise<string> {
  sessionPromise ??= (async () => {
    const { data } = await supabase.auth.getSession()
    if (data.session) return data.session.user.id
    const { data: signed, error } = await supabase.auth.signInAnonymously()
    if (error || !signed.user) {
      sessionPromise = null
      throw error ?? new Error('Falha no login anônimo')
    }
    return signed.user.id
  })()
  return sessionPromise
}

export function useSession(): { uid: string | null; error: string | null } {
  const [uid, setUid] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    ensureSession().then(setUid, (e: Error) => setError(e.message))
  }, [])
  return { uid, error }
}

/* ---------- relógio do servidor ---------- */

let clockOffset = 0
let clockSynced = false
let clockNeedsSync = true
let clockPromise: Promise<void> | null = null

function syncClock(): Promise<void> {
  clockPromise ??= (async () => {
    clockNeedsSync = true
    const t0 = Date.now()
    const { data, error } = await supabase.rpc('server_now')
    const t1 = Date.now()
    const timestamp = new Date(data as string).getTime()
    if (!error && data && Number.isFinite(timestamp)) {
      clockOffset = timestamp - (t0 + t1) / 2
      clockSynced = true
      clockNeedsSync = false
    }
  })()
    .catch(() => {
      /* tenta novamente no próximo ciclo */
    })
    .finally(() => {
      clockPromise = null
    })
  return clockPromise
}

export const serverNow = () => Date.now() + clockOffset

/** Segundos restantes do timer da sala (null = sem timer). Atualiza 4x por segundo; congela enquanto pausado. */
export function useRemaining(room: Room | null): {
  remaining: number | null
  synced: boolean
  paused: boolean
  /** Parado no tempo cheio, aguardando o ▶ Iniciar (o servidor carimba início e pausa no mesmo instante). */
  waiting: boolean
} {
  const [, tick] = useState(0)
  useEffect(() => {
    const sync = () => {
      if (document.visibilityState === 'visible') void syncClock().then(() => tick((n) => n + 1))
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    const retry = setInterval(() => {
      if (clockNeedsSync) sync()
    }, 3000)
    const id = setInterval(() => tick((n) => n + 1), 250)
    return () => {
      clearInterval(id)
      clearInterval(retry)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])
  const paused = Boolean(room?.timer_paused_at)
  const waiting =
    paused &&
    Boolean(room?.timer_started_at) &&
    Date.parse(room!.timer_paused_at!) === Date.parse(room!.timer_started_at!)
  if (!room || room.timer_seconds === null || !room.timer_started_at)
    return { remaining: null, synced: clockSynced, paused: false, waiting: false }
  const started = Date.parse(room.timer_started_at)
  // Pausado: o restante só depende de horários do servidor, então não precisa do relógio sincronizado.
  if (room.timer_paused_at) {
    const elapsed = (Date.parse(room.timer_paused_at) - started) / 1000
    return { remaining: Math.max(0, room.timer_seconds - elapsed), synced: clockSynced, paused, waiting }
  }
  if (!clockSynced) return { remaining: null, synced: clockSynced, paused, waiting }
  const elapsed = (serverNow() - started) / 1000
  return { remaining: Math.max(0, room.timer_seconds - elapsed), synced: clockSynced, paused, waiting }
}

/* ---------- assinaturas em tempo real ---------- */

/** Rede de segurança: além do Realtime, relê o banco a cada POLL_MS (eventos podem se perder numa reconexão). */
const POLL_MS = 4000

function useChannel(
  name: string,
  enabled: boolean,
  setup: (ch: RealtimeChannel) => RealtimeChannel,
  onReady: () => void,
) {
  const ready = useRef(onReady)
  ready.current = onReady
  useEffect(() => {
    if (!enabled) return
    let ch: RealtimeChannel | null = null
    let cancelled = false
    ensureSession()
      .then(() => {
        if (cancelled) return
        void Promise.resolve(ready.current()).catch(() => {
          /* preserva o estado */
        })
        ch = setup(supabase.channel(name)).subscribe((status) => {
          // Refaz a leitura a cada (re)conexão para não perder eventos.
          if (status === 'SUBSCRIBED')
            void Promise.resolve(ready.current()).catch(() => {
              /* tenta no polling */
            })
        })
      })
      .catch(() => {
        /* o polling repete a leitura */
      })
    const poll = setInterval(() => {
      if (!cancelled && document.visibilityState === 'visible')
        void Promise.resolve(ready.current()).catch(() => {
          /* tenta no próximo polling */
        })
    }, POLL_MS)
    return () => {
      cancelled = true
      clearInterval(poll)
      if (ch) supabase.removeChannel(ch)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, enabled])
}

function newerRoom(prev: Room | null | 'notfound', next: Room): Room {
  if (!prev || prev === 'notfound' || prev.code !== next.code) return next
  if (Date.parse(next.phase_started_at) < Date.parse(prev.phase_started_at)) return prev
  if (
    next.timer_changed_at &&
    prev.timer_changed_at &&
    Date.parse(next.timer_changed_at) < Date.parse(prev.timer_changed_at)
  )
    return prev
  if (
    next.timer_started_at &&
    prev.timer_started_at &&
    Date.parse(next.timer_started_at) < Date.parse(prev.timer_started_at)
  )
    return prev
  return next
}

export function useRoom(code: string): Room | null | 'notfound' {
  const generation = useRef(0)
  useEffect(() => {
    generation.current++
    return () => {
      generation.current++
    }
  }, [code])
  const [room, setRoom] = useState<Room | null | 'notfound'>(null)
  const load = useCallback(async () => {
    const current = ++generation.current
    const { data, error } = await supabase.from('rooms').select('*').eq('code', code).maybeSingle()
    if (error || current !== generation.current) return
    setRoom((prev) => (data ? newerRoom(prev, data as Room) : 'notfound'))
  }, [code])
  useChannel(
    `room:${code}`,
    true,
    (ch) =>
      ch.on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `code=eq.${code}` },
        (p) => {
          generation.current++
          setRoom((prev) => newerRoom(prev, p.new as Room))
        },
      ),
    load,
  )
  return room
}

export function usePlayers(code: string, enabled = true): Player[] {
  const generation = useRef(0)
  useEffect(() => {
    generation.current++
    return () => {
      generation.current++
    }
  }, [code])
  const [players, setPlayers] = useState<Map<string, Player>>(new Map())
  const load = useCallback(async () => {
    const current = ++generation.current
    const { data, error } = await supabase.from('players').select('*').eq('room_code', code).order('joined_at')
    if (error || current !== generation.current) return
    setPlayers(new Map((data as Player[] | null)?.map((p) => [p.user_id, p]) ?? []))
  }, [code])
  useChannel(
    `players:${code}`,
    enabled,
    (ch) =>
      ch.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'players', filter: `room_code=eq.${code}` },
        (p) => {
          generation.current++
          const row = p.new as Player
          if (row?.user_id) setPlayers((m) => new Map(m).set(row.user_id, row))
        },
      ),
    load,
  )
  return [...players.values()]
}

/** Todos os envios da sala (usado pelo telão e pelas visões da turma no celular). */

export function useSubmissions(code: string, enabled = true): Submission[] {
  const generation = useRef(0)
  useEffect(() => {
    generation.current++
    return () => {
      generation.current++
    }
  }, [code])
  const [subs, setSubs] = useState<Map<string, Submission>>(new Map())
  const load = useCallback(async () => {
    const current = ++generation.current
    const { data, error } = await supabase.from('submissions').select('*').eq('room_code', code)
    if (error || current !== generation.current) return
    setSubs(new Map((data as Submission[] | null)?.map((s) => [s.id, s]) ?? []))
  }, [code])
  useChannel(
    `subs:${code}`,
    enabled,
    (ch) =>
      ch.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'submissions', filter: `room_code=eq.${code}` },
        (p) => {
          generation.current++
          const row = p.new as Submission
          if (row?.id) setSubs((m) => new Map(m).set(row.id, row))
        },
      ),
    load,
  )
  return [...subs.values()]
}

/** Envios do próprio aluno, indexados por step. */

export function useMySubmissions(code: string, uid: string | null) {
  const generation = useRef(0)
  useEffect(() => {
    generation.current++
    return () => {
      generation.current++
    }
  }, [code, uid])
  const [loadedFor, setLoadedFor] = useState('')
  const identity = `${code}:${uid}`
  const [mine, setMine] = useState<Record<string, Submission>>({})
  const reload = useCallback(async () => {
    if (!uid) return
    const current = ++generation.current
    const { data, error } = await supabase.from('submissions').select('*').eq('room_code', code).eq('user_id', uid)
    if (error || current !== generation.current) return
    setLoadedFor(identity)
    setMine(Object.fromEntries(((data as Submission[] | null) ?? []).map((s) => [s.step, s])))
  }, [code, uid, identity])
  useChannel(
    `mine:${code}:${uid}`,
    Boolean(uid),
    (ch) =>
      ch.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'submissions', filter: `user_id=eq.${uid}` },
        () => {
          generation.current++
          void reload()
        },
      ),
    reload,
  )
  const submit = useCallback(
    async (step: string, payload: Record<string, unknown>) => {
      const { data, error } = await supabase
        .from('submissions')
        .upsert({ room_code: code, step, payload }, { onConflict: 'room_code,user_id,step' })
        .select()
        .single()
      if (error) throw error
      generation.current++
      setMine((m) => ({ ...m, [step]: data as Submission }))
    },
    [code],
  )
  return { mine, submit, reload, loaded: loadedFor === identity }
}

export async function fetchSubmission(id: string): Promise<Submission | null> {
  const { data, error } = await supabase.from('submissions').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data as Submission | null
}

/** Assinaturas da Feira de Observers (fase mural). */
export function useFeiraSubscriptions(code: string, enabled = true): FeiraSubscription[] {
  const generation = useRef(0)
  useEffect(() => {
    generation.current++
    return () => {
      generation.current++
    }
  }, [code])
  const [rows, setRows] = useState<Map<string, FeiraSubscription>>(new Map())
  const load = useCallback(async () => {
    const current = ++generation.current
    const { data, error } = await supabase.from('feira_subscriptions').select('*').eq('room_code', code)
    if (error || current !== generation.current) return
    setRows(
      new Map(((data as FeiraSubscription[] | null) ?? []).map((s) => [`${s.subscriber_id}:${s.publisher_id}`, s])),
    )
  }, [code])
  useChannel(
    `feira-subs:${code}`,
    enabled,
    (ch) =>
      ch.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'feira_subscriptions', filter: `room_code=eq.${code}` },
        (p) => {
          generation.current++
          if (p.eventType === 'DELETE') {
            const old = p.old as Partial<FeiraSubscription>
            if (old.subscriber_id && old.publisher_id) {
              setRows((m) => {
                const next = new Map(m)
                next.delete(`${old.subscriber_id}:${old.publisher_id}`)
                return next
              })
            } else {
              void load()
            }
            return
          }
          const row = p.new as FeiraSubscription
          if (row?.subscriber_id && row?.publisher_id) {
            setRows((m) => new Map(m).set(`${row.subscriber_id}:${row.publisher_id}`, row))
          }
        },
      ),
    load,
  )
  return [...rows.values()]
}

/** Disparos da Feira de Observers (fase mural). */
export function useFeiraEvents(code: string, enabled = true): FeiraEvent[] {
  const generation = useRef(0)
  useEffect(() => {
    generation.current++
    return () => {
      generation.current++
    }
  }, [code])
  const [rows, setRows] = useState<Map<string, FeiraEvent>>(new Map())
  const load = useCallback(async () => {
    const current = ++generation.current
    const { data, error } = await supabase
      .from('feira_events')
      .select('*')
      .eq('room_code', code)
      .order('created_at', { ascending: true })
    if (error || current !== generation.current) return
    setRows(new Map(((data as FeiraEvent[] | null) ?? []).map((e) => [e.id, e])))
  }, [code])
  useChannel(
    `feira-events:${code}`,
    enabled,
    (ch) =>
      ch.on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'feira_events', filter: `room_code=eq.${code}` },
        (p) => {
          generation.current++
          const row = p.new as FeiraEvent
          if (row?.id) setRows((m) => new Map(m).set(row.id, row))
        },
      ),
    load,
  )
  return [...rows.values()]
}

export async function subscribeFeira(code: string, publisherId: string) {
  const { error } = await supabase.from('feira_subscriptions').insert({
    room_code: code,
    publisher_id: publisherId,
  })
  if (error) throw error
}

export async function unsubscribeFeira(code: string, publisherId: string) {
  const uid = await ensureSession()
  const { error } = await supabase
    .from('feira_subscriptions')
    .delete()
    .eq('room_code', code)
    .eq('subscriber_id', uid)
    .eq('publisher_id', publisherId)
  if (error) throw error
}

export async function fireFeiraEvent(code: string, evento: string) {
  const { data, error } = await supabase.from('feira_events').insert({ room_code: code, evento }).select().single()
  if (error) throw error
  return data as FeiraEvent
}

/** Lê envios pontuados da aula (r1–r3, e1–e3, encomenda) e nomes da sala apenas na fase `podio`. */
export function useRoomLessonScores(code: string, enabled: boolean, refreshKey = '') {
  const [rows, setRows] = useState<{ user_id: string; step: string; payload: unknown }[]>([])
  const [names, setNames] = useState<Map<string, string>>(() => new Map())
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!enabled) return
    let active = true
    const load = async () => {
      try {
        await ensureSession()
        const [subsRes, playersRes] = await Promise.all([
          supabase
            .from('submissions')
            .select('user_id, step, payload')
            .eq('room_code', code)
            .in('step', [...SCORING_STEPS]),
          supabase.from('players').select('user_id, name').eq('room_code', code),
        ])
        if (!active || subsRes.error || playersRes.error) return
        setRows((subsRes.data as { user_id: string; step: string; payload: unknown }[] | null) ?? [])
        setNames(
          new Map(
            ((playersRes.data as { user_id: string; name: string }[] | null) ?? []).map((p) => [p.user_id, p.name]),
          ),
        )
        setLoaded(true)
      } catch {
        /* mantém última leitura */
      }
    }
    void load()
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') void load()
    }, 5000)
    return () => {
      active = false
      clearInterval(id)
    }
  }, [code, enabled, refreshKey])

  return { rows, names, loaded }
}

/* ---------- ações ---------- */

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export async function createRoom(): Promise<string> {
  await ensureSession()
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => ALPHABET[b % ALPHABET.length]).join('')
    const { error } = await supabase.from('rooms').insert({ code })
    if (!error) {
      rememberHostedRoom(code)
      return code
    }
    if (error.code !== '23505') throw error
  }
  throw new Error('Não consegui gerar um código de sala livre.')
}

function isRoundPhase(phase: PhaseId): phase is RoundStep {
  return phase === 'r1' || phase === 'r2' || phase === 'r3'
}

function roundPhaseData(code: string, phase: RoundStep, seed: string): Room['data'] {
  const durationSec = phaseOf(phase).timer ?? (phase === 'r1' ? 60 : 40)
  const soldOut = targetSoldOutMs(code, phase, seed, durationSec)
  return {
    seed,
    chegadaAlvoMs: { [phase]: targetArrivalMs(code, phase, seed, durationSec) },
    ...(soldOut !== null ? { esgotaAlvoMs: { [phase]: soldOut } } : {}),
  }
}

/** Ao entrar numa fase com timer, ele fica parado no tempo cheio até o professor apertar ▶ Iniciar. */
export async function goToPhase(code: string, phase: PhaseId) {
  const timer = phaseOf(phase).timer ?? null
  const now = new Date().toISOString()
  const { error } = await supabase
    .from('rooms')
    .update({
      phase,
      timer_seconds: timer,
      timer_started_at: timer === null ? null : now,
      timer_paused_at: timer === null ? null : now,
      data: isRoundPhase(phase) ? roundPhaseData(code, phase, now) : {},
    })
    .eq('code', code)
  if (error) throw error
}

/**
 * Reinicia o timer com `seconds` (o servidor carimba o início). Com `keepPaused`, o novo tempo
 * fica congelado (ex.: +15 s durante a pausa); sem ele, o timer volta a correr.
 */
export async function setTimer(
  code: string,
  seconds: number | null,
  keepPaused = false,
  freshSeed = false,
  room?: Room,
) {
  const now = new Date().toISOString()
  const roundedSeconds = seconds === null ? null : Math.max(0, Math.round(seconds))
  const patch: Record<string, unknown> = {
    timer_seconds: roundedSeconds,
    timer_started_at: roundedSeconds === null ? null : now,
    timer_paused_at: keepPaused ? now : null,
  }
  if (freshSeed) {
    patch.data = room && isRoundPhase(room.phase) ? roundPhaseData(code, room.phase, now) : { seed: now }
  } else if (room && roundedSeconds !== null && isRoundPhase(room.phase)) {
    const baseSec = phaseOf(room.phase).timer ?? (room.phase === 'r1' ? 60 : 40)
    const nowMs = serverNow()
    const adjusted = adjustedTargetArrivalMs(room, roundedSeconds, nowMs, baseSec)
    const adjustedSoldOut = adjustedTargetSoldOutMs(room, roundedSeconds, nowMs, baseSec)
    if (adjusted !== null) {
      patch.data = {
        ...room.data,
        chegadaAlvoMs: { ...room.data.chegadaAlvoMs, [room.phase]: adjusted },
        ...(adjustedSoldOut !== null
          ? { esgotaAlvoMs: { ...room.data.esgotaAlvoMs, [room.phase]: adjustedSoldOut } }
          : {}),
      }
    }
  }
  const { error } = await supabase.from('rooms').update(patch).eq('code', code)
  if (error) throw error
}

/** Pausa o timer para todos (o servidor carimba o instante da pausa). */
export async function pauseTimer(code: string) {
  const { error } = await supabase.from('rooms').update({ timer_paused_at: new Date().toISOString() }).eq('code', code)
  if (error) throw error
}

/** Retoma de onde parou: o servidor desloca o início pelo tempo em que ficou pausado. */
export async function resumeTimer(code: string) {
  const { error } = await supabase.from('rooms').update({ timer_paused_at: null }).eq('code', code)
  if (error) throw error
}

export async function setRoomData(code: string, data: Room['data']) {
  const { error } = await supabase.from('rooms').update({ data }).eq('code', code)
  if (error) throw error
}

export async function joinRoom(code: string, name: string) {
  await ensureSession()
  const { error } = await supabase.from('players').upsert({ room_code: code, name: name.trim().slice(0, 40) })
  if (error) throw error
}

export async function fetchMe(code: string, uid: string): Promise<Player | null> {
  const { data, error } = await supabase
    .from('players')
    .select('*')
    .eq('room_code', code)
    .eq('user_id', uid)
    .maybeSingle()
  if (error) throw error
  return data as Player | null
}

/* ---------- salas criadas neste navegador ---------- */

const HOSTED_KEY = 'chegou:salas'

export function hostedRooms(): string[] {
  try {
    return JSON.parse(localStorage.getItem(HOSTED_KEY) ?? '[]') as string[]
  } catch {
    return []
  }
}

function rememberHostedRoom(code: string) {
  try {
    localStorage.setItem(HOSTED_KEY, JSON.stringify([code, ...hostedRooms().filter((c) => c !== code)].slice(0, 10)))
  } catch {
    /* armazenamento indisponível: só perde o atalho */
  }
}
