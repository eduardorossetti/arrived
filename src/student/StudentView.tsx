import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'

import {
  AnswersList,
  StudentR1ClassSummary,
  StudentR2ClassSummary,
  StudentR3ClassCompare,
  StudentStationClassSummary,
  StudentVoteResults,
  WordCloud,
} from '../components/ClassPanels'
import {
  AberturaLoja,
  ArticleExcerpt,
  ObjetivoRevelado,
  PaperCard,
  PlatformReveal,
  StationPrompt,
  TeoriaObserver,
} from '../components/docs'
import { StudentReport } from '../components/Reports'
import { ArcadeScore, computeStudentRank } from '../components/retro/ArcadeScore'
import { DialogBox } from '../components/retro/DialogBox'
import {
  beep,
  buzz,
  isMuted,
  prefersReducedMotion,
  setMuted,
  setStudentAudioEnabled,
  unlockAudio,
} from '../components/retro/fx'
import { PixelSprite } from '../components/retro/PixelSprite'
import { RetroStage } from '../components/retro/RetroStage'
import {
  CLIENTE_FELIZ,
  ENVELOPE_8X6,
  ENVELOPE_PALETTE,
  ESTRELA,
  HEROI_BAIXO_A,
  HEROI_PALETTE,
  LOJA_ABERTA,
  NEBULA,
  PRODUTO_GENERICO,
  productMiniIcon,
  SINO_A,
  SINO_B,
  SPRITE_PALETTE,
  TROFEU,
} from '../components/retro/sprites'
import { VilaGame } from '../components/retro/VilaMap'
import { VilaSpamScene } from '../components/retro/VilaSpamScene'
import { BloomRail, Code, Sheet, Timer } from '../components/ui'
import { buildNamesMap, extractTextAnswers, listPublishedOrders, mergeRoomSubmissions } from '../lib/classStats'
import { countWords } from '../lib/cloud'
import {
  type E2OptionId,
  ENCOMENDA,
  ESTACAO1,
  ESTACAO2,
  ESTACAO3,
  PALAVRA,
  PALPITE,
  RODADAS,
  VOTO,
} from '../lib/content'
import { generateObserverSkeleton, validateOrder } from '../lib/encomenda'
import { getVoteFeedback, reviewGuess, reviewObserverModel } from '../lib/feedback'
import { countSubscriberTotals, type FeiraEvent, feiraStatsForStudent, filterInboxEvents } from '../lib/feira'
import {
  buildR1Schedule,
  buildR2Schedule,
  buildR3Schedule,
  computeElapsedMs,
  filterCatalogProducts,
  formatDelay,
  productById,
  roundSeedSalt,
  scoreR1,
  scoreR2,
  scoreR3,
  scoreStudentGame,
  TARGET_PRODUCT_ID,
} from '../lib/game'
import {
  type OrderPayload,
  orderPayload,
  payloadString,
  round1,
  round2,
  round3,
  type Station1Answer,
  type Station2Answer,
  station1,
  station2,
  station3,
  votePayload,
} from '../lib/payload'
import { phaseOf } from '../lib/phases'
import {
  correctE3,
  formatLessonBreakdown,
  gradeE2,
  SCORING_STEPS,
  scoreE1,
  scoreE1Points,
  scoreE2Points,
  scoreE3Points,
  scoreEncomendaPoints,
  scoreLesson,
  scoreStudentLesson,
} from '../lib/report'
import {
  fetchMe,
  fireFeiraEvent,
  joinRoom,
  type Player,
  type Room,
  type Submission,
  serverNow,
  subscribeFeira,
  unsubscribeFeira,
  useFeiraEvents,
  useFeiraSubscriptions,
  useMySubmissions,
  usePlayers,
  useRemaining,
  useRoom,
  useRoomLessonScores,
  useSession,
  useSubmissions,
} from '../lib/room'
import { visibleR2Letters } from '../lib/vilaR2'

type Submit = (step: string, payload: Record<string, unknown>) => Promise<void>
type RoomScores = {
  rows: { user_id: string; step: string; payload: unknown }[]
  names: Map<string, string>
  loaded: boolean
}
type Ctx = {
  room: Room
  me: Player
  mine: Record<string, Submission>
  subs: Submission[]
  names: Map<string, string>
  totalPlayers: number
  submit: Submit
  locked: boolean
  synced: boolean
  paused: boolean
  waiting: boolean
  lessonScores: RoomScores
}

export function StudentView() {
  const { code = '' } = useParams()
  const { uid, error } = useSession()
  const room = useRoom(code)
  const [me, setMe] = useState<Player | null | undefined>(undefined)
  const { mine, submit, loaded } = useMySubmissions(code, uid)
  const validRoom = room && room !== 'notfound' ? room : null
  const { remaining, synced, paused, waiting } = useRemaining(validRoom)
  const [muted, setMutedState] = useState(() => isMuted())

  const locked = synced && remaining !== null && remaining <= 0
  const phaseId = validRoom?.phase ?? null
  const needClassSubs = Boolean(
    me &&
      phaseId &&
      (phaseId === 'r1_resultado' ||
        phaseId === 'r2_resultado' ||
        phaseId === 'r3_resultado' ||
        phaseId === 'objetivo' ||
        phaseId === 'e1_resultado' ||
        phaseId === 'e2_resultado' ||
        phaseId === 'e3_resultado' ||
        phaseId === 'mural' ||
        (phaseId === 'palavra' && (Boolean(mine.palavra) || locked)) ||
        (phaseId === 'palpite' && Boolean(mine.palpite))),
  )
  const needClassPlayers = Boolean(
    me &&
      phaseId &&
      (phaseId === 'r3_resultado' ||
        phaseId === 'objetivo' ||
        phaseId === 'e2_resultado' ||
        phaseId === 'e3_resultado' ||
        phaseId === 'mural' ||
        (phaseId === 'palavra' && (Boolean(mine.palavra) || locked)) ||
        (phaseId === 'palpite' && Boolean(mine.palpite))),
  )
  const roomPlayers = usePlayers(code, needClassPlayers)
  const roomSubs = useSubmissions(code, needClassSubs)
  const names = useMemo(() => buildNamesMap(roomPlayers, me), [roomPlayers, me])
  const subs = useMemo(
    () => (validRoom ? mergeRoomSubmissions(roomSubs, mine, validRoom.code) : []),
    [roomSubs, mine, validRoom],
  )
  const totalPlayers = Math.max(names.size, roomPlayers.length)

  const isPodio = Boolean(me && phaseId === 'podio')
  const mineScoreKey = SCORING_STEPS.map((s) => mine[s]?.updated_at ?? '').join('|')
  const lessonScores = useRoomLessonScores(code, isPodio, mineScoreKey)

  useEffect(() => {
    setStudentAudioEnabled(true)
    const unlock = () => {
      unlockAudio()
    }
    window.addEventListener('pointerdown', unlock, { passive: true })
    window.addEventListener('keydown', unlock, { passive: true })
    return () => {
      setStudentAudioEnabled(false)
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  useEffect(() => {
    if (!uid) return
    let active = true
    const load = () =>
      fetchMe(code, uid)
        .then((p) => {
          if (!active) return
          setMe((prev) => (p === null && prev ? prev : p))
          if (p) clearInterval(id)
        })
        .catch(() => {
          /* preserva o estado e repete */
        })
    void load()
    const id = setInterval(load, 4000)
    return () => {
      active = false
      clearInterval(id)
    }
  }, [uid, code])

  if (error) return <div className="center-screen">Erro de conexão: {error}</div>
  if (room === 'notfound') return <div className="center-screen">Sala {code} não encontrada. Confira o link.</div>
  if (!room || !uid || me === undefined) return <div className="center-screen">Entrando na loja…</div>
  if (me === null) return <Join code={code} onJoined={setMe} uid={uid} />

  const phase = phaseOf(room.phase)
  const isResultPhase =
    room.phase === 'r1_resultado' ||
    room.phase === 'r2_resultado' ||
    room.phase === 'r3_resultado' ||
    room.phase === 'e1_resultado' ||
    room.phase === 'e2_resultado' ||
    room.phase === 'e3_resultado'
  const toggleMute = () => {
    const next = !muted
    setMutedState(next)
    setMuted(next)
    if (!next) unlockAudio()
  }
  return (
    <div className="student">
      <div className="projection-top">
        <BloomRail phase={room.phase} />
        <header className="student-top">
          <span className="student-name">● {me.name}</span>
          <span className="student-phase">{phase.titulo}</span>
          <Timer remaining={remaining} total={room.timer_seconds} paused={paused} waiting={waiting} />
          <button
            type="button"
            className="sound-toggle"
            aria-pressed={muted}
            aria-label={muted ? 'Ativar som do jogo' : 'Silenciar som do jogo'}
            title={muted ? 'Som desligado' : 'Som ligado'}
            onClick={toggleMute}
          >
            {muted ? '🔇' : '🔊'}
          </button>
        </header>
      </div>
      <main className={isResultPhase ? 'student-stage student-stage-result' : 'student-stage'}>
        {loaded ? (
          <StudentStage
            key={`${uid}:${room.code}:${room.phase}`}
            ctx={{ room, me, mine, subs, names, totalPlayers, submit, locked, synced, paused, waiting, lessonScores }}
          />
        ) : (
          <p className="wait">Carregando seus envios…</p>
        )}
      </main>
    </div>
  )
}

function Join({ code, uid, onJoined }: { code: string; uid: string; onJoined: (p: Player) => void }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    try {
      await joinRoom(code, name)
      onJoined((await fetchMe(code, uid))!)
    } catch (e2) {
      setErr((e2 as Error).message)
      setBusy(false)
    }
  }
  return (
    <div className="student center-screen">
      <Sheet kicker={`Sala ${code}`} title="Entrar na loja" className="join-form">
        <form onSubmit={onSubmit}>
          <label htmlFor="nome">Seu nome</label>
          <input
            id="nome"
            value={name}
            maxLength={40}
            // biome-ignore lint/a11y/noAutofocus: a tela de entrada só tem este campo
            autoFocus
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Ana"
          />
          <button type="submit" className="primary big" disabled={busy || !name.trim()}>
            Entrar na loja
          </button>
          {err && <p className="note-red">{err}</p>}
        </form>
      </Sheet>
    </div>
  )
}

function useDraft<T>(key: string, initial: T, sanitize: (raw: unknown) => T | null): [T, (v: T) => void] {
  const [draft, setDraft] = useState<{ value: T } | null>(() => {
    try {
      const raw = localStorage.getItem(key)
      if (!raw) return null
      const clean = sanitize(JSON.parse(raw))
      return clean === null ? null : { value: clean }
    } catch {
      return null
    }
  })
  const set = (v: T) => {
    setDraft({ value: v })
    try {
      localStorage.setItem(key, JSON.stringify(v))
    } catch {
      /* armazenamento indisponível */
    }
  }
  return [draft ? draft.value : initial, set]
}

function SendButton({
  sent,
  busy,
  disabled,
  onClick,
  label = 'Enviar',
}: {
  sent: boolean
  busy: boolean
  disabled?: boolean
  onClick: () => void
  label?: string
}) {
  return (
    <div className="send-row">
      <button type="button" className="primary big" disabled={busy || disabled} onClick={onClick}>
        {busy ? 'Enviando…' : sent ? 'Reenviar' : label}
      </button>
      {sent && <span className="sent">✓ Enviado</span>}
    </div>
  )
}

function useSender(submit: Submit) {
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const [err, setErr] = useState('')
  const send = async (step: string, payload: Record<string, unknown>) => {
    if (pending.current) return false
    pending.current = true
    setBusy(true)
    setErr('')
    try {
      await submit(step, payload)
      return true
    } catch (e) {
      setErr((e as Error).message)
      return false
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  return { busy, err, send }
}

function useAutoSend(when: boolean, timer: string | null, fn: () => Promise<boolean>) {
  const latest = useRef(fn)
  latest.current = fn
  const done = useRef<string | null>(null)
  useEffect(() => {
    if (!when || !timer || done.current === timer) return
    let cancelled = false
    let retry: ReturnType<typeof setTimeout>
    const attempt = async () => {
      const ok = await latest.current()
      if (cancelled) return
      if (ok) done.current = timer
      else retry = setTimeout(attempt, 3000)
    }
    void attempt()
    return () => {
      cancelled = true
      clearTimeout(retry)
    }
  }, [when, timer])
}

function useStudentRoundClock(room: Room, durationSec: number, synced: boolean, paused: boolean, waiting: boolean) {
  const salt = roundSeedSalt(room)
  const highWater = useRef<{ key: string; ms: number }>({ key: '', ms: 0 })
  const [, tick] = useState(0)

  useEffect(() => {
    if (!synced || paused) return
    const id = setInterval(() => tick((n) => n + 1), 100)
    return () => clearInterval(id)
  }, [synced, paused])

  const key = `${room.code}:${room.phase}:${salt}`
  if (waiting || highWater.current.key !== key) {
    highWater.current = { key, ms: 0 }
  }
  const rawMs = waiting ? 0 : computeElapsedMs(room, serverNow(), durationSec)
  const elapsedMs = Math.max(highWater.current.ms, rawMs)
  highWater.current = { key, ms: elapsedMs }

  const liveElapsedMs = () => {
    if (waiting) return 0
    return Math.max(highWater.current.ms, computeElapsedMs(room, serverNow(), durationSec))
  }

  return { elapsedMs, liveElapsedMs, salt }
}

function StudentStage({ ctx }: { ctx: Ctx }) {
  const { room, mine } = ctx
  switch (room.phase) {
    case 'abertura':
      return (
        <>
          <p className="wait retro-wait student-abertura-wait">Você entrou na loja. Aguarde o professor começar.</p>
          <AberturaLoja compact />
        </>
      )
    case 'palavra':
    case 'palpite':
      return <TextResponse ctx={ctx} step={room.phase} />
    case 'r1':
      return <Round1Game key={roundSeedSalt(room)} ctx={ctx} />
    case 'r2':
      return <Round2Game key={roundSeedSalt(room)} ctx={ctx} />
    case 'r3':
      return <Round3Game key={roundSeedSalt(room)} ctx={ctx} />
    case 'r1_resultado': {
      const d = mine.r1 ? round1(mine.r1.payload) : null
      const sc = scoreStudentGame(Object.values(mine), 'r1')
      return (
        <div className="student-result-grid student-result-grid-r1">
          <RetroStage title="SEU RESULTADO" className="student-result-mine">
            {d ? (
              <>
                <p className="lead student-result-lead">
                  {d.atraso_ms !== null
                    ? `Você comprou o Nébula ${formatDelay(d.atraso_ms)} depois que ele chegou à loja.`
                    : d.esgotado
                      ? 'Esgotado! Você chegou tarde à loja.'
                      : 'Você não conseguiu comprar antes do tempo acabar.'}
                </p>
                <p className="student-result-meta">
                  Visitas perdidas até lá: <b>{d.visitas}</b>.
                </p>
              </>
            ) : (
              <p className="student-result-meta">Sem envio registrado nesta rodada.</p>
            )}
            <StudentScoreBox roundLabel="Rodada 1" roundPoints={sc.r1} totalPoints={sc.total} />
          </RetroStage>
          <StudentR1ClassSummary subs={ctx.subs} names={ctx.names} />
        </div>
      )
    }
    case 'r2_resultado': {
      const d = mine.r2 ? round2(mine.r2.payload) : null
      const sc = scoreStudentGame(Object.values(mine), 'r2')
      return (
        <div className="student-result-grid student-result-grid-r2">
          <RetroStage title="SEU RESULTADO" className="student-result-mine">
            {d ? (
              <>
                <p className="lead student-result-lead">
                  {d.certo
                    ? `Você comprou o Nébula ${formatDelay(d.atraso_ms)} depois que ele chegou à loja.`
                    : d.comprou
                      ? 'Você clicou em comprar no produto errado!'
                      : 'Você não comprou antes do tempo acabar.'}
                </p>
                <p className="student-result-meta">
                  Avisos inúteis recebidos: <b>{d.inuteis}</b>.
                </p>
              </>
            ) : (
              <p className="student-result-meta">Sem envio registrado nesta rodada.</p>
            )}
            <StudentScoreBox
              roundLabel="Rodada 2"
              roundPoints={sc.r2}
              totalPoints={sc.total}
              breakdown={`R1: ${sc.r1 ?? '—'} pts · R2: ${sc.r2 ?? '—'} pts`}
            />
          </RetroStage>
          <StudentR2ClassSummary subs={ctx.subs} names={ctx.names} />
        </div>
      )
    }
    case 'r3_resultado':
      return <Round3ResultAndVote ctx={ctx} />
    case 'diagnostico': {
      const diagFrame: 0 | 1 = room.data.diagnosticoQuadro === 1 ? 1 : 0
      return <TeoriaObserver mode="student" frame={diagFrame} />
    }
    case 'objetivo': {
      const guessText = payloadString(mine.palpite?.payload, 'texto')
      const guessFeedback = reviewGuess(guessText)
      return (
        <>
          <ObjetivoRevelado />
          <Sheet title="Seu palpite">
            <p>{guessText || 'Sem envio registrado.'}</p>
            {guessFeedback && (
              <p
                className={`formative-note ${guessFeedback.matched ? 'formative-note-ok' : 'formative-note-tip'}`}
                role="status"
              >
                {guessFeedback.text}
              </p>
            )}
            <p className="hint">Compare sua hipótese com o objetivo desta aula.</p>
          </Sheet>
          <Sheet kicker="Turma" title="Palpites da turma" className="student-class-sheet">
            <AnswersList items={extractTextAnswers(ctx.subs, 'palpite', ctx.names, 'texto')} compact />
          </Sheet>
        </>
      )
    }
    case 'e1':
      return <Station1Form ctx={ctx} />
    case 'e2':
      return <Station2Form ctx={ctx} />
    case 'e3':
      return <Station3Form ctx={ctx} />
    case 'e1_resultado':
    case 'e2_resultado':
    case 'e3_resultado':
      return <StationFeedback ctx={ctx} />
    case 'encomenda':
      return <ObserverBuilder ctx={ctx} />
    case 'mural':
      return <MuralAluno ctx={ctx} />
    case 'podio':
      return <StudentPodium ctx={ctx} />
    case 'relatorio':
      return <StudentRelatorio ctx={ctx} />
  }
}

/* ---------- Jogo "Chegou?" — Rodadas 1, 2 e 3 ---------- */

function StudentScoreBox({
  roundLabel,
  roundPoints,
  totalPoints,
  breakdown,
}: {
  roundLabel: string
  roundPoints: number | null
  totalPoints: number
  breakdown?: string
}) {
  return (
    <div className="student-score-box retro-score-box">
      <div className="student-score-grid">
        <div>
          <small>Pontos ({roundLabel})</small>
          <strong className="retro-score-val">{roundPoints === null ? '—' : `${roundPoints} PTS`}</strong>
        </div>
        <div>
          <small>Total acumulado</small>
          <strong className="retro-score-val">{totalPoints} PTS</strong>
        </div>
      </div>
      {breakdown && <p className="hint student-score-breakdown">{breakdown}</p>}
    </div>
  )
}

function RetroWinScene({ points }: { points: number }) {
  return (
    <figure className="retro-win-scene" aria-label="Loja aberta e cliente feliz segurando o Console Nébula">
      <div className="retro-win-sprites">
        <div className="retro-happy-holder">
          <div className="retro-held-nebula">
            <PixelSprite art={NEBULA} palette={SPRITE_PALETTE} scale={2} title="Console Nébula" />
          </div>
          <PixelSprite art={CLIENTE_FELIZ} palette={SPRITE_PALETTE} scale={3} title="Cliente feliz com o Nébula" />
        </div>
        <PixelSprite art={LOJA_ABERTA} palette={SPRITE_PALETTE} scale={3} title="Loja aberta" />
      </div>
      <div className="retro-ground-strip" aria-hidden="true" />
      <p className="retro-win-banner">Você comprou! +{points} pts</p>
    </figure>
  )
}

function Round1Game({ ctx }: { ctx: Ctx }) {
  const { room, me, mine, submit, locked, synced, paused, waiting } = ctx
  const info = RODADAS[0]
  const durationSec = phaseOf('r1').timer ?? 60
  const { liveElapsedMs, salt } = useStudentRoundClock(room, durationSec, synced, paused, waiting)
  const schedule = useMemo(() => buildR1Schedule(room.code, salt, durationSec), [room.code, salt, durationSec])

  const confirmed = mine.r1 ? round1(mine.r1.payload) : null
  const draftKey = `chegou:${me.user_id}:${room.code}:r1:${salt}`
  const [visitas, setVisitas] = useDraft<number>(draftKey, confirmed?.visitas ?? 0, (raw) =>
    typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw <= 1000 ? raw : null,
  )
  const visitasRef = useRef(visitas)
  visitasRef.current = visitas

  const [bought, setBought] = useState<{ visitas: number; atraso_ms: number } | null>(null)
  const [soldOut, setSoldOut] = useState<{ visitas: number } | null>(null)
  const [doorChecking, setDoorChecking] = useState<'buying' | 'sold_out' | null>(null)
  const { busy, err, send } = useSender(submit)

  const confirmedBought = confirmed && confirmed.atraso_ms !== null ? confirmed : null
  const confirmedSoldOut = confirmed && confirmed.atraso_ms === null && confirmed.esgotado ? confirmed : null
  const showBought = !doorChecking ? (confirmedBought ?? (confirmed ? null : bought)) : null
  const showSoldOut = !doorChecking && !showBought ? (confirmedSoldOut ?? (confirmed ? null : soldOut)) : null
  const roundEnded = Boolean(showBought || showSoldOut)

  useAutoSend(locked && !mine.r1 && !bought && !soldOut && !doorChecking, room.timer_started_at, () =>
    send('r1', { visitas: visitasRef.current, atraso_ms: null }),
  )

  const handleDoorEnter = () => {
    const nowElapsed = liveElapsedMs()
    const alreadySoldOut = typeof room.data.esgotaAlvoMs?.r1 === 'number' && room.data.esgotaAlvoMs.r1 <= 0
    const alreadyArrived = typeof room.data.chegadaAlvoMs?.r1 === 'number' && room.data.chegadaAlvoMs.r1 <= 0
    if (nowElapsed >= schedule.soldOutMs || alreadySoldOut) {
      setDoorChecking('sold_out')
      void send('r1', { visitas: visitasRef.current, atraso_ms: null, esgotado: true })
      return { status: 'sold_out' as const, atrasoMs: null }
    }
    if (nowElapsed >= schedule.arrivalMs || alreadyArrived) {
      const atrasoMs = Math.max(0, Math.round(nowElapsed - schedule.arrivalMs))
      setDoorChecking('buying')
      void send('r1', { visitas: visitasRef.current, atraso_ms: atrasoMs })
      return { status: 'arrived' as const, atrasoMs }
    }
    return { status: 'early' as const, atrasoMs: null }
  }

  const handleVisitMissed = () => {
    const next = Math.min(1000, visitasRef.current + 1)
    visitasRef.current = next
    setVisitas(next)
  }

  const handlePurchase = (atraso_ms: number) => {
    setBought({ visitas: visitasRef.current, atraso_ms })
    setDoorChecking(null)
    beep('buy')
    buzz(80)
  }

  const handleSoldOut = () => {
    setSoldOut({ visitas: visitasRef.current })
    setDoorChecking(null)
  }

  return (
    <RetroStage kicker="Jogo · Chegou?" title={info.nome} showHorizon className="r1-map-stage">
      {showBought ? (
        <div className="game-done retro-done">
          <RetroWinScene points={scoreR1(showBought)} />
          <p>
            Visitas perdidas: <b>{showBought.visitas}</b> · Atraso: <b>{formatDelay(showBought.atraso_ms)}</b>
          </p>
          <StudentScoreBox roundLabel="Rodada 1" roundPoints={scoreR1(showBought)} totalPoints={scoreR1(showBought)} />
          {!mine.r1 && (
            <button type="button" className="primary" disabled={busy} onClick={() => void send('r1', showBought)}>
              {busy ? 'Salvando…' : 'Tentar enviar novamente'}
            </button>
          )}
        </div>
      ) : showSoldOut ? (
        <div className="game-done retro-done retro-done-error" role="status">
          <p className="retro-error-banner">ESGOTOU</p>
          <h3>Esgotado! Você chegou tarde.</h3>
          <p>O Console Nébula acabou na loja — sem compra nesta rodada.</p>
          <p>
            Visitas perdidas: <b>{showSoldOut.visitas}</b> · Sem compra
          </p>
          <StudentScoreBox roundLabel="Rodada 1" roundPoints={0} totalPoints={0} />
          {!mine.r1 && (
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => void send('r1', { visitas: showSoldOut.visitas, atraso_ms: null, esgotado: true })}
            >
              {busy ? 'Salvando…' : 'Tentar enviar novamente'}
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="r1-map-instr">
            Use as setas ou o direcional para ir até a loja — o Nébula chega em algum momento e pode esgotar.
          </p>
          <VilaGame
            active={!waiting && !paused && !locked && synced && !doorChecking}
            waiting={waiting}
            paused={paused && !waiting}
            locked={locked}
            visitas={visitas}
            onDoorEnter={handleDoorEnter}
            onVisitMissed={handleVisitMissed}
            onPurchase={handlePurchase}
            onSoldOut={handleSoldOut}
          />
        </>
      )}
      <Status locked={locked && !roundEnded} error={err} />
    </RetroStage>
  )
}

function Round2Game({ ctx }: { ctx: Ctx }) {
  const { room, mine, submit, locked, synced, paused, waiting } = ctx
  const info = RODADAS[1]
  const durationSec = phaseOf('r2').timer ?? 40
  const { elapsedMs, liveElapsedMs, salt } = useStudentRoundClock(room, durationSec, synced, paused, waiting)
  const schedule = useMemo(() => buildR2Schedule(room.code, salt, durationSec), [room.code, salt, durationSec])

  const [picked, setPicked] = useState<{
    inuteis: number
    atraso_ms: number | null
    certo: boolean
    comprou: boolean
    produto: string
  } | null>(null)
  const { busy, err, send } = useSender(submit)

  // Aviso mais recente em cima (índice 0).
  const visible = useMemo(() => visibleR2Letters(schedule, elapsedMs, waiting), [schedule, elapsedMs, waiting])
  const latestEvent = visible[0] ?? null
  const nonNebulaCount = visible.filter((e) => !e.product.target).length

  const confirmed = mine.r2 ? round2(mine.r2.payload) : null
  const done = confirmed ?? picked

  const prevVisibleCount = useRef(waiting ? 0 : visible.length)
  useEffect(() => {
    if (waiting) {
      prevVisibleCount.current = 0
      return
    }
    if (!paused && !done && visible.length > prevVisibleCount.current) {
      beep('plim')
      buzz(30)
    }
    prevVisibleCount.current = visible.length
  }, [waiting, paused, done, visible.length])

  useAutoSend(locked && !mine.r2 && !picked, room.timer_started_at, () =>
    send('r2', { inuteis: nonNebulaCount, atraso_ms: null, certo: false, comprou: false }),
  )

  const buy = (ev: (typeof schedule.events)[number]) => {
    if (waiting || paused || locked || done || busy) return
    unlockAudio()
    const nowElapsed = liveElapsedMs()
    const inuteis = schedule.events.filter((e) => e.atMs <= nowElapsed && !e.product.target).length
    const certo = Boolean(ev.product.target)
    const atraso_ms = certo ? Math.max(0, Math.round(nowElapsed - schedule.nebulaAtMs)) : null
    const payload = { inuteis, atraso_ms, certo, comprou: true }
    setPicked({ ...payload, produto: ev.product.nome })
    if (certo) {
      beep('buy')
      buzz(80)
    } else {
      beep('nope')
      buzz([60, 40, 60])
    }
    void send('r2', payload)
  }

  const sceneEl = (
    <VilaSpamScene
      schedule={schedule}
      elapsedMs={elapsedMs}
      getElapsedMs={liveElapsedMs}
      waiting={waiting}
      paused={paused && !waiting}
      locked={locked && !done}
      variant="student"
    />
  )

  return (
    <RetroStage kicker="Jogo · Chegou?" title={info.nome} showHorizon className="r2-vila-stage">
      {done ? (
        <div className="r2-done-layout">
          <div className="r2-done-scene-col">
            {sceneEl}
            <p className="hint r2-after-note">A loja continua mandando cartas para toda a vila…</p>
          </div>
          <div
            className={`game-done retro-done r2-done-summary ${!done.certo && done.comprou ? 'retro-done-error' : ''}`.trim()}
            role="status"
          >
            {done.certo ? (
              <RetroWinScene points={scoreR2(done)} />
            ) : done.comprou ? (
              <>
                <p className="retro-error-banner">PRODUTO ERRADO</p>
                <h3>✘ Você comprou o produto errado{picked ? ` (${picked.produto})` : ''}!</h3>
              </>
            ) : (
              <h3>Tempo esgotado sem compra.</h3>
            )}
            <p>
              Avisos inúteis recebidos: <b>{done.inuteis}</b>
              {done.certo && (
                <>
                  {' '}
                  · Atraso: <b>{formatDelay(done.atraso_ms)}</b>
                </>
              )}
            </p>
            {(() => {
              const r1Pts = mine.r1 ? scoreR1(mine.r1.payload) : null
              const r2Pts = scoreR2(done)
              return (
                <StudentScoreBox
                  roundLabel="Rodada 2"
                  roundPoints={r2Pts}
                  totalPoints={(r1Pts ?? 0) + r2Pts}
                  breakdown={`R1: ${r1Pts ?? '—'} pts · R2: ${r2Pts} pts`}
                />
              )
            })()}
            {!mine.r2 && picked && (
              <button
                type="button"
                className="primary"
                disabled={busy}
                onClick={() =>
                  void send('r2', {
                    inuteis: picked.inuteis,
                    atraso_ms: picked.atraso_ms,
                    certo: picked.certo,
                    comprou: picked.comprou,
                  })
                }
              >
                {busy ? 'Salvando…' : 'Tentar enviar novamente'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="r2-play-layout">
          <p className="r2-vila-instr">
            A loja envia cartas para toda a vila. Clique em <b>Comprar</b> só no Console Nébula!
          </p>
          {sceneEl}
          <div className="r2-dialog-wrap">
            {latestEvent ? (
              <DialogBox
                key={latestEvent.id}
                speaker={`Carta da loja · aviso ${visible.length} de ${schedule.events.length}`}
                text={`Chegou: ${latestEvent.product.nome} — ${latestEvent.product.detalhe}`}
                speedMs={10}
                className="r2-dialog-box"
                actions={
                  <div className="r2-dialog-actions">
                    <button
                      type="button"
                      className="primary retro-buy-btn r2-dialog-buy-btn"
                      disabled={paused || locked || busy}
                      onClick={() => buy(latestEvent)}
                    >
                      Comprar
                    </button>
                    <span className="r2-dialog-hint">{paused ? 'Rodada pausada' : '(ou espere a próxima carta…)'}</span>
                  </div>
                }
              />
            ) : (
              <div className="retro-dialog r2-dialog-box r2-dialog-empty" role="status">
                <span className="retro-dialog-speaker">Carta da loja · aviso 0 de {schedule.events.length}</span>
                <p className="r2-dialog-placeholder">
                  {waiting ? 'Aguardando o professor iniciar a rodada…' : 'Fique atento à caixa de correio…'}
                </p>
              </div>
            )}
          </div>
          <div className="r2-stack-wrap">
            <div className="r2-stack-head">
              <span className="r2-stack-title">Cartas recebidas</span>
              <span className="r2-stack-count">
                {visible.length} de {schedule.events.length}
              </span>
            </div>
            <section className="alert-feed r2-letter-stack" aria-live="polite" aria-label="Pilha de cartas recebidas">
              {visible.length === 0 ? (
                <p className="hint r2-stack-empty">Nenhuma carta recebida ainda.</p>
              ) : (
                visible.map((ev) => (
                  <div
                    key={ev.id}
                    className="alert-item retro-alert-item r2-letter-item"
                    data-product-id={ev.product.id}
                  >
                    <div className="retro-alert-icons" aria-hidden="true">
                      <PixelSprite art={ENVELOPE_8X6} palette={ENVELOPE_PALETTE} scale={2} title="" />
                      <PixelSprite
                        art={ev.product.target ? NEBULA : PRODUTO_GENERICO}
                        palette={SPRITE_PALETTE}
                        scale={2}
                        title=""
                      />
                    </div>
                    <div className="retro-alert-copy">
                      <b className="retro-product-name">{ev.product.nome}</b>
                      <small>{ev.product.detalhe}</small>
                    </div>
                    <button
                      type="button"
                      className="primary retro-buy-btn"
                      disabled={paused || locked || busy}
                      onClick={() => buy(ev)}
                    >
                      Comprar
                    </button>
                  </div>
                ))
              )}
            </section>
          </div>
        </div>
      )}
      <Status locked={locked && !done} error={err} />
    </RetroStage>
  )
}

function Round3Game({ ctx }: { ctx: Ctx }) {
  const { room, me, mine, submit, locked, synced, paused, waiting } = ctx
  const info = RODADAS[2]
  const durationSec = phaseOf('r3').timer ?? 40
  const { elapsedMs, liveElapsedMs, salt } = useStudentRoundClock(room, durationSec, synced, paused, waiting)
  const schedule = useMemo(() => buildR3Schedule(room.code, salt, durationSec), [room.code, salt, durationSec])

  const confirmed = mine.r3 ? round3(mine.r3.payload) : null
  const draftKey = `chegou:${me.user_id}:${room.code}:r3:${salt}`
  const [subState, setSubState] = useDraft<{ id: string; atMs: number }>(
    draftKey,
    { id: confirmed?.assinou ?? '', atMs: 0 },
    (raw) => {
      if (!raw || typeof raw !== 'object') return null
      const rec = raw as Record<string, unknown>
      if (typeof rec.id !== 'string' || typeof rec.atMs !== 'number') return null
      return { id: rec.id, atMs: Math.max(0, rec.atMs) }
    },
  )
  const [bought, setBought] = useState<{ assinou: string; atraso_ms: number } | null>(null)
  const [bellFrame, setBellFrame] = useState<0 | 1>(0)
  const [catalogQuery, setCatalogQuery] = useState('')
  const alertedIdRef = useRef<string | null>(null)
  const { busy, err, send } = useSender(submit)

  const finalResult = (confirmed && confirmed.atraso_ms !== null ? confirmed : null) ?? bought
  const filteredCatalog = useMemo(
    () => filterCatalogProducts(schedule.catalog, catalogQuery),
    [schedule.catalog, catalogQuery],
  )

  // Evento do produto assinado, se ele chegou DEPOIS da assinatura (sem desacoplamento de tempo!).
  const subEvent = subState.id ? schedule.events.find((e) => e.product.id === subState.id) : undefined
  const arrivedForSub = Boolean(!waiting && subEvent && elapsedMs >= subEvent.atMs && subState.atMs <= subEvent.atMs)
  const missedEvent = Boolean(!waiting && subEvent && elapsedMs >= subEvent.atMs && subState.atMs > subEvent.atMs)

  const arrivedEventId = arrivedForSub && subEvent && !finalResult ? subEvent.id : null
  useEffect(() => {
    if (!arrivedEventId) return
    if (alertedIdRef.current !== arrivedEventId) {
      alertedIdRef.current = arrivedEventId
      beep('alert')
      buzz([100, 50, 100])
    }
    if (prefersReducedMotion()) {
      setBellFrame(0)
      return
    }
    const id = setInterval(() => setBellFrame((f) => (f === 0 ? 1 : 0)), 140)
    return () => clearInterval(id)
  }, [arrivedEventId])

  useAutoSend(locked && !mine.r3 && !bought, room.timer_started_at, () =>
    send('r3', { assinou: subState.id, atraso_ms: null }),
  )

  const toggleSubscribe = (productId: string) => {
    if (locked || finalResult) return
    unlockAudio()
    beep('step')
    if (subState.id === productId) {
      setSubState({ id: '', atMs: 0 })
    } else {
      const nowElapsed = waiting ? 0 : liveElapsedMs()
      setSubState({ id: productId, atMs: nowElapsed })
    }
  }

  const buyNebula = () => {
    if (waiting || paused || locked || finalResult || busy || subState.id !== TARGET_PRODUCT_ID) return
    unlockAudio()
    const nowElapsed = liveElapsedMs()
    const atraso_ms = Math.max(0, Math.round(nowElapsed - schedule.nebulaAtMs))
    setBought({ assinou: TARGET_PRODUCT_ID, atraso_ms })
    beep('buy')
    buzz(80)
    void send('r3', { assinou: TARGET_PRODUCT_ID, atraso_ms })
  }

  const sceneEl = (
    <VilaSpamScene
      schedule={schedule}
      elapsedMs={elapsedMs}
      getElapsedMs={liveElapsedMs}
      waiting={waiting}
      paused={paused && !waiting}
      locked={locked && !finalResult}
      playerSub={subState.id ? subState : null}
      variant="student"
    />
  )

  return (
    <RetroStage kicker="Jogo · Chegou?" title={info.nome} showHorizon className="r3-vila-stage">
      {finalResult ? (
        <div className="r2-done-layout">
          <div className="r2-done-scene-col">
            {sceneEl}
            <p className="hint r2-after-note">Você já comprou! Os vizinhos recebem só o que assinaram…</p>
          </div>
          <div className="game-done retro-done r2-done-summary" role="status">
            <RetroWinScene points={scoreR3(finalResult)} />
            <p>
              0 visitas perdidas · 0 avisos inúteis · Atraso: <b>{formatDelay(finalResult.atraso_ms)}</b>
            </p>
            {(() => {
              const r1Pts = mine.r1 ? scoreR1(mine.r1.payload) : null
              const r2Pts = mine.r2 ? scoreR2(mine.r2.payload) : null
              const r3Pts = scoreR3(finalResult)
              return (
                <StudentScoreBox
                  roundLabel="Rodada 3"
                  roundPoints={r3Pts}
                  totalPoints={(r1Pts ?? 0) + (r2Pts ?? 0) + r3Pts}
                  breakdown={`R1: ${r1Pts ?? '—'} · R2: ${r2Pts ?? '—'} · R3: ${r3Pts} pts`}
                />
              )
            })()}
            {!mine.r3 && (
              <button type="button" className="primary" disabled={busy} onClick={() => void send('r3', finalResult)}>
                {busy ? 'Salvando…' : 'Tentar enviar novamente'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="r2-play-layout r3-play-layout">
          <p className="r2-vila-instr">
            Assine um produto no catálogo da loja. Só chega carta na sua casa se for o produto que você assinou!
          </p>
          {sceneEl}
          <div className="r2-dialog-wrap r3-dialog-wrap">
            {arrivedForSub && subEvent ? (
              <div
                className={`sub-alert retro-sub-alert r3-arrived-alert ${subEvent.product.target ? 'sub-alert-target retro-sub-alert-target' : ''}`}
                role="alert"
              >
                <div className="retro-alert-hero r3-alert-hero">
                  <div className="retro-bell-ring">
                    <PixelSprite
                      art={bellFrame === 1 ? SINO_B : SINO_A}
                      palette={SPRITE_PALETTE}
                      scale={3}
                      title="Sino tocando"
                    />
                  </div>
                  <PixelSprite
                    art={subEvent.product.target ? NEBULA : productMiniIcon(subEvent.product.id)}
                    palette={SPRITE_PALETTE}
                    scale={subEvent.product.target ? 3 : 4}
                    title={subEvent.product.nome}
                  />
                </div>
                <DialogBox
                  key={subEvent.id}
                  speaker="Aviso da loja · Assinatura"
                  text={`Chegou: ${subEvent.product.nome} — o produto que você assinou!`}
                  speedMs={12}
                  className="r2-dialog-box r3-dialog-box"
                  actions={
                    subEvent.product.target ? (
                      <button
                        type="button"
                        className="primary game-btn retro-action-btn retro-buy-nebula-btn r3-dialog-buy-btn"
                        disabled={paused || locked || busy}
                        onClick={buyNebula}
                      >
                        Comprar {subEvent.product.nome}
                      </button>
                    ) : (
                      <p className="r3-wrong-sub-hint">
                        Para comprar o Nébula, cancele esta assinatura e assine o <b>Console Nébula</b> no catálogo
                        abaixo.
                      </p>
                    )
                  }
                />
              </div>
            ) : (
              <div className="retro-bell-wait r3-bell-wait">
                <PixelSprite art={SINO_A} palette={SPRITE_PALETTE} scale={2} title="Sino aguardando aviso" />
                <p className="retro-bell-wait-text">
                  {subState.id ? (
                    <>
                      <b>{productById(subState.id)?.nome ?? subState.id}</b>
                      <span>{waiting ? ' · Aguardando aviso… (esperando ▶ Iniciar)' : ' · Aguardando aviso…'}</span>
                    </>
                  ) : (
                    'Escolha um produto no catálogo (já pode assinar antes do início):'
                  )}
                </p>
              </div>
            )}

            {missedEvent && subEvent && (
              <p className="note-red r3-missed-note">
                O aviso de {subEvent.product.nome} já foi disparado antes da sua assinatura — quem assina depois do
                evento não recebe.
              </p>
            )}
          </div>

          <div className="r2-stack-wrap r3-catalog-wrap">
            <div className="r2-stack-head">
              <span className="r2-stack-title">Catálogo da loja</span>
              <span className="r2-stack-count">
                {filteredCatalog.length} de {schedule.catalog.length} produtos
                {subState.id ? ' · 1 assinatura ativa' : ''}
              </span>
            </div>
            <label className="r3-catalog-search">
              <span className="sr-only">Buscar produto</span>
              <input
                type="search"
                value={catalogQuery}
                onChange={(e) => setCatalogQuery(e.target.value)}
                placeholder="Buscar produto…"
                autoComplete="off"
                enterKeyHint="search"
              />
            </label>
            <ul className="sub-catalog retro-catalog r3-catalog-list">
              {filteredCatalog.map((p) => {
                const active = subState.id === p.id
                return (
                  <li key={p.id} className={active ? 'sub-active retro-catalog-active' : undefined}>
                    <div className="retro-catalog-left">
                      <span className="r3-catalog-icon" aria-hidden="true">
                        <PixelSprite
                          art={p.target ? NEBULA : productMiniIcon(p.id)}
                          palette={SPRITE_PALETTE}
                          scale={p.target ? 2 : 3}
                          title=""
                        />
                      </span>
                      <div className="retro-catalog-copy">
                        <b className="retro-product-name">{p.nome}</b>
                        <small>{p.detalhe}</small>
                        {active && <span className="retro-sub-badge">ASSINADO ✓</span>}
                      </div>
                    </div>
                    <button
                      type="button"
                      className={active ? 'ghost' : 'primary'}
                      disabled={locked}
                      onClick={() => toggleSubscribe(p.id)}
                    >
                      {active ? 'Cancelar' : 'Assinar'}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      )}
      <Status locked={locked && !finalResult} error={err} />
    </RetroStage>
  )
}

function Round3ResultAndVote({ ctx }: { ctx: Ctx }) {
  const { room, me, mine, subs, names, totalPlayers, submit } = ctx
  const d1 = mine.r1 ? round1(mine.r1.payload) : null
  const d2 = mine.r2 ? round2(mine.r2.payload) : null
  const d3 = mine.r3 ? round3(mine.r3.payload) : null
  const sc = scoreStudentGame(Object.values(mine), 'r3')

  const [answer, setAnswer] = useDraft(
    `chegou:${me.user_id}:${room.code}:voto`,
    votePayload(mine.voto?.payload),
    (raw) => votePayload(raw),
  )
  const { busy, err, send } = useSender(submit)
  const savedVote = mine.voto ? votePayload(mine.voto.payload) : null
  const voteFeedback = savedVote ? getVoteFeedback(savedVote.rodada) : null

  return (
    <div className="student-result-grid student-result-grid-r3">
      <RetroStage title="SEU DESEMPENHO" className="student-result-mine">
        <ul className="report-game-list">
          <li>
            <b>Rodada 1 — Ir à loja:</b>{' '}
            {d1
              ? `${d1.visitas} visitas · ${
                  d1.atraso_ms !== null
                    ? `atraso ${formatDelay(d1.atraso_ms)}`
                    : d1.esgotado
                      ? 'esgotado (chegou tarde)'
                      : 'não comprou'
                } · ${sc.r1} pts`
              : 'Sem envio'}
          </li>
          <li>
            <b>Rodada 2 — A loja avisa todo mundo:</b>{' '}
            {d2
              ? `${d2.inuteis} avisos inúteis · ${d2.certo ? `atraso ${formatDelay(d2.atraso_ms)}` : d2.comprou ? 'comprou errado' : 'não comprou'} · ${sc.r2} pts`
              : 'Sem envio'}
          </li>
          <li>
            <b>Rodada 3 — Assinatura:</b>{' '}
            {d3
              ? `${d3.assinou === TARGET_PRODUCT_ID ? `assinou Nébula · comprou ${formatDelay(d3.atraso_ms)} após a chegada` : 'não assinou o Nébula'} · ${sc.r3} pts`
              : 'Sem envio'}
          </li>
        </ul>
        <StudentScoreBox
          roundLabel="Rodada 3"
          roundPoints={sc.r3}
          totalPoints={sc.total}
          breakdown={`R1: ${sc.r1 ?? '—'} · R2: ${sc.r2 ?? '—'} · R3: ${sc.r3 ?? '—'}`}
        />
      </RetroStage>
      <StudentR3ClassCompare subs={subs} names={names} />
      <Sheet title={VOTO.pergunta} className="student-result-vote">
        <fieldset>
          <legend>Solução escolhida</legend>
          <div className="options">
            {VOTO.opcoes.map((o) => (
              <label className="opt" key={o.id}>
                <input
                  type="radio"
                  name="rodada"
                  checked={answer.rodada === o.id}
                  onChange={() => setAnswer({ ...answer, rodada: o.id })}
                />
                {o.nome}
              </label>
            ))}
          </div>
        </fieldset>
        <label htmlFor="voto-just">Justificativa (até 280 caracteres)</label>
        <textarea
          id="voto-just"
          rows={2}
          maxLength={280}
          value={answer.justificativa}
          onChange={(e) => setAnswer({ ...answer, justificativa: e.target.value })}
        />
        <SendButton
          sent={!!mine.voto}
          busy={busy}
          disabled={!answer.rodada || !answer.justificativa.trim()}
          onClick={() => send('voto', answer)}
        />
        {voteFeedback && (
          <div
            className={`formative-note ${voteFeedback.correct ? 'formative-note-ok' : 'formative-note-tip'}`}
            role="status"
          >
            <b>
              {voteFeedback.correct ? '✔' : '💡'} {voteFeedback.nome}
            </b>
            <p>{voteFeedback.text}</p>
          </div>
        )}
        <Status error={err} />
      </Sheet>
      {mine.voto && <StudentVoteResults subs={subs} names={names} totalPlayers={totalPlayers} />}
    </div>
  )
}

/* ---------- Palavra / Palpite ---------- */

function TextResponse({ ctx, step }: { ctx: Ctx; step: 'palavra' | 'palpite' }) {
  const { room, me, mine, subs, names, totalPlayers, submit, locked } = ctx
  const word = step === 'palavra'
  const content = word ? PALAVRA : PALPITE
  const [texto, setTexto] = useDraft(
    `chegou:${me.user_id}:${room.code}:${step}`,
    payloadString(mine[step]?.payload, 'texto'),
    (raw) => (typeof raw === 'string' ? raw : null),
  )
  const { busy, err, send } = useSender(submit)
  const valid = !!texto.trim() && (!word || !/\s/.test(texto.trim()))
  useAutoSend(word && locked && !mine[step] && valid, room.timer_started_at, () => send(step, { texto: texto.trim() }))

  const showClassData = word ? Boolean(mine.palavra) || locked : Boolean(mine.palpite)
  const wordSubs = showClassData && word ? subs.filter((s) => s.step === 'palavra') : []
  const words = showClassData && word ? countWords(wordSubs.map((s) => payloadString(s.payload, 'texto'))) : []
  const guessItems = showClassData && !word ? extractTextAnswers(subs, 'palpite', names, 'texto') : []
  const guessCount = showClassData && !word ? subs.filter((s) => s.step === 'palpite').length : 0

  return (
    <>
      <Sheet title={content.titulo}>
        <label htmlFor="texto">{content.ajuda}</label>
        <textarea
          id="texto"
          rows={word ? 1 : 3}
          value={texto}
          maxLength={word ? 30 : 200}
          disabled={locked}
          onChange={(e) => setTexto(e.target.value)}
        />
        {word && /\s/.test(texto.trim()) && <p className="note-red">Use apenas uma palavra.</p>}
        <SendButton
          sent={!!mine[step]}
          busy={busy}
          disabled={locked || !valid}
          onClick={() => send(step, { texto: texto.trim() })}
        />
        {mine[step] && !word && <p className="hint">Sua hipótese será comparada ao objetivo na próxima fase.</p>}
        <Status locked={locked} error={err} />
      </Sheet>
      {showClassData && word && (
        <Sheet kicker="Ao vivo" title="Nuvem de palavras da turma" className="student-class-sheet">
          <p className="hint student-class-count">
            {wordSubs.length} de {totalPlayers} enviaram.
          </p>
          <WordCloud words={words} compact />
          <p className="hint">{PALAVRA.devolutiva}</p>
        </Sheet>
      )}
      {showClassData && !word && (
        <Sheet kicker="Ao vivo" title="Palpites da turma" className="student-class-sheet">
          <p className="hint student-class-count">
            {guessCount} de {totalPlayers} enviaram.
          </p>
          <AnswersList items={guessItems} compact />
        </Sheet>
      )}
    </>
  )
}

/* ---------- Estações 1, 2 e 3 ---------- */

function Station1Form({ ctx }: { ctx: Ctx }) {
  const { room, me, mine, submit, locked } = ctx
  const [ans, setAns] = useDraft<Station1Answer>(
    `chegou:${me.user_id}:${room.code}:e1`,
    station1(mine.e1?.payload),
    (raw) => station1(raw),
  )
  const { busy, err, send } = useSender(submit)
  const anyAnswered = Boolean(ans.publicadora || ans.assinante || ans.evento || ans.subscribe)
  const allAnswered = Boolean(ans.publicadora && ans.assinante && ans.evento && ans.subscribe)
  useAutoSend(locked && !mine.e1 && anyAnswered, room.timer_started_at, () => send('e1', ans))

  return (
    <Sheet title={ESTACAO1.titulo}>
      <p className="lead">{ESTACAO1.enunciado}</p>
      {ESTACAO1.perguntas.map((q) => (
        <fieldset key={q.id} disabled={locked}>
          <legend>{q.rotulo}</legend>
          <div className="options">
            {q.opcoes.map((o) => (
              <label className="opt" key={o.id}>
                <input
                  type="radio"
                  name={q.id}
                  checked={ans[q.id] === o.id}
                  onChange={() => setAns({ ...ans, [q.id]: o.id })}
                />
                {o.texto}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <SendButton sent={!!mine.e1} busy={busy} disabled={locked || !allAnswered} onClick={() => send('e1', ans)} />
      <Status locked={locked} error={err} />
    </Sheet>
  )
}

function toggleOption(list: E2OptionId[], id: E2OptionId): E2OptionId[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id].sort()
}

function Station2Form({ ctx }: { ctx: Ctx }) {
  const { room, me, mine, submit, locked } = ctx
  const [ans, setAns] = useDraft<Station2Answer>(
    `chegou:${me.user_id}:${room.code}:e2`,
    station2(mine.e2?.payload),
    (raw) => station2(raw),
  )
  const { busy, err, send } = useSender(submit)
  const hasAny = ans.dimensoes.length > 0 || ans.rodada3.length > 0
  const readyManual = ans.dimensoes.length > 0 && ans.rodada3.length > 0 && !!ans.justificativa.trim()
  useAutoSend(locked && !mine.e2 && hasAny, room.timer_started_at, () => send('e2', ans))

  return (
    <Sheet title={ESTACAO2.titulo} className="e2-student-sheet">
      <PaperCard />
      <p className="e2-student-enunciado">{ESTACAO2.enunciado}</p>
      <div className="e2-student-layout">
        <ArticleExcerpt />
        <div className="e2-student-questions">
          <fieldset disabled={locked}>
            <legend>{ESTACAO2.perguntaDimensoes}</legend>
            <div className="options">
              {ESTACAO2.opcoes.map((o) => (
                <label className="opt" key={o.id}>
                  <input
                    type="checkbox"
                    checked={ans.dimensoes.includes(o.id)}
                    onChange={() => setAns({ ...ans, dimensoes: toggleOption(ans.dimensoes, o.id) })}
                  />
                  {o.nome}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset disabled={locked}>
            <legend>{ESTACAO2.perguntaRodada3}</legend>
            <div className="options">
              {ESTACAO2.opcoes.map((o) => (
                <label className="opt" key={o.id}>
                  <input
                    type="checkbox"
                    checked={ans.rodada3.includes(o.id)}
                    onChange={() => setAns({ ...ans, rodada3: toggleOption(ans.rodada3, o.id) })}
                  />
                  {o.nome}
                </label>
              ))}
            </div>
          </fieldset>
          <label htmlFor="e2-just">Justificativa curta (até 280 caracteres)</label>
          <textarea
            id="e2-just"
            rows={2}
            maxLength={280}
            disabled={locked}
            value={ans.justificativa}
            onChange={(e) => setAns({ ...ans, justificativa: e.target.value })}
            placeholder="Explique por que alguma dimensão foi ou não garantida na rodada 3."
          />
          <SendButton sent={!!mine.e2} busy={busy} disabled={locked || !readyManual} onClick={() => send('e2', ans)} />
          <Status locked={locked} error={err} />
        </div>
      </div>
    </Sheet>
  )
}

function Station3Form({ ctx }: { ctx: Ctx }) {
  const { room, me, mine, submit, locked } = ctx
  const [ans, setAns] = useDraft(`chegou:${me.user_id}:${room.code}:e3`, station3(mine.e3?.payload), (raw) =>
    station3(raw),
  )
  const { busy, err, send } = useSender(submit)
  useAutoSend(locked && !mine.e3 && !!ans.escolha, room.timer_started_at, () => send('e3', ans))

  return (
    <Sheet title={ESTACAO3.titulo} className="e3-student-sheet">
      <StationPrompt id="e3" />
      <fieldset disabled={locked}>
        <legend>Sua escolha</legend>
        <div className="options">
          {ESTACAO3.ordens.map((o) => (
            <label className="opt" key={o.id}>
              <input
                type="radio"
                name="escolha"
                checked={ans.escolha === o.id}
                onChange={() => setAns({ ...ans, escolha: o.id })}
              />
              {o.titulo}
            </label>
          ))}
        </div>
        <label htmlFor="e3-just">Justificativa (até 280 caracteres)</label>
        <textarea
          id="e3-just"
          rows={3}
          maxLength={280}
          value={ans.justificativa}
          onChange={(e) => setAns({ ...ans, justificativa: e.target.value })}
        />
      </fieldset>
      <SendButton
        sent={!!mine.e3}
        busy={busy}
        disabled={locked || !ans.escolha || !ans.justificativa.trim()}
        onClick={() => send('e3', ans)}
      />
      <Status locked={locked} error={err} />
    </Sheet>
  )
}

function StationFeedback({ ctx }: { ctx: Ctx }) {
  const { room, mine, subs, names } = ctx
  const myRows = Object.values(mine)

  if (room.phase === 'e1_resultado') {
    const sub = mine.e1
    const ans = station1(sub?.payload)
    const hits = sub ? scoreE1(sub.payload) : 0
    const pts = sub ? scoreE1Points(sub.payload) : 0
    const accumulated = scoreStudentLesson(myRows, 'e1').total
    return (
      <div className="student-result-grid student-result-grid-e1">
        <Sheet title={ESTACAO1.titulo} className="student-result-mine">
          <div className="station-score-banner">
            <strong className="station-score-pts">+{pts} pts</strong>
            <span className="station-score-total">
              Total acumulado na aula: <b>{accumulated} pts</b>
            </span>
          </div>
          <p className="answer-key">
            {sub ? `Você acertou ${hits} de ${ESTACAO1.perguntas.length} papéis.` : 'Sem envio registrado.'}
          </p>
          <ul className="feedback-list">
            {ESTACAO1.perguntas.map((q) => {
              const chosenOpt = q.opcoes.find((o) => o.id === ans[q.id])
              const right = q.opcoes.find((o) => o.id === q.gabarito)!.texto
              const ok = ans[q.id] === q.gabarito
              return (
                <li key={q.id}>
                  <b>
                    {ok ? '✔' : '✘'} {q.rotulo}
                  </b>
                  {ok ? (
                    <span>Sua resposta: {chosenOpt?.texto}</span>
                  ) : chosenOpt ? (
                    <>
                      <span className="feedback-why">
                        Você marcou {chosenOpt.texto}: {chosenOpt.porque}
                      </span>
                      <span className="feedback-right">Correta: {right}</span>
                    </>
                  ) : (
                    <span>Sem resposta marcada · Correta: {right}</span>
                  )}
                </li>
              )
            })}
          </ul>
          <p>{ESTACAO1.explicacao}</p>
        </Sheet>
        <StudentStationClassSummary phase="e1_resultado" subs={subs} names={names} />
      </div>
    )
  }

  if (room.phase === 'e2_resultado') {
    const sub = mine.e2
    const g = gradeE2(sub?.payload)
    const pts = sub ? scoreE2Points(sub.payload) : 0
    const accumulated = scoreStudentLesson(myRows, 'e2').total
    return (
      <div className="student-result-grid student-result-grid-e2">
        <Sheet title={ESTACAO2.titulo} className="student-result-mine">
          <div className="station-score-banner">
            <strong className="station-score-pts">+{pts} pts</strong>
            <span className="station-score-total">
              Total acumulado na aula: <b>{accumulated} pts</b>
            </span>
          </div>
          <p className="answer-key">
            {!sub
              ? 'Sem envio registrado.'
              : g.ok
                ? '✔ Gabarito completo!'
                : `${g.dimensoesOk ? '✔' : '✘'} Dimensões do artigo · ${g.rodada3Ok ? '✔' : '✘'} Rodada 3`}
          </p>
          <p>{ESTACAO2.explicacao}</p>
          <p>
            <b>Sua justificativa:</b> {payloadString(sub?.payload, 'justificativa') || 'Não registrada.'}
          </p>
        </Sheet>
        <StudentStationClassSummary phase="e2_resultado" subs={subs} names={names} />
      </div>
    )
  }

  const sub = mine.e3
  const ok = correctE3(sub?.payload)
  const pts = sub ? scoreE3Points(sub.payload) : 0
  const accumulated = scoreStudentLesson(myRows, 'e3').total
  return (
    <div className="student-result-grid student-result-grid-e3">
      <Sheet title={ESTACAO3.titulo} className="student-result-mine">
        <div className="station-score-banner">
          <strong className="station-score-pts">+{pts} pts</strong>
          <span className="station-score-total">
            Total acumulado na aula: <b>{accumulated} pts</b>
          </span>
        </div>
        <p className="answer-key">{!sub ? 'Sem envio registrado.' : ok ? '✔ Correto' : '✘ Reveja sua escolha'}</p>
        <p>{ESTACAO3.explicacao}</p>
        <p>
          <b>Sua justificativa:</b> {payloadString(sub?.payload, 'justificativa') || 'Não registrada.'}
        </p>
      </Sheet>
      <StudentStationClassSummary phase="e3_resultado" subs={subs} names={names} />
    </div>
  )
}

/* ---------- Criar: formulário-andaime Observer + Mural ---------- */

type BuilderDraft = {
  cenario: string
  publicadora: string
  evento: string
  assinantes: [string, string, string]
}

function toBuilderDraft(order: OrderPayload): BuilderDraft {
  return {
    cenario: order.cenario,
    publicadora: order.publicadora,
    evento: order.evento,
    assinantes: [order.assinantes[0] ?? '', order.assinantes[1] ?? '', order.assinantes[2] ?? ''],
  }
}

function ObserverBuilder({ ctx }: { ctx: Ctx }) {
  const { room, me, mine, submit, locked } = ctx
  const initial = toBuilderDraft(orderPayload(mine.encomenda?.payload))
  const [form, setForm] = useDraft<BuilderDraft>(`chegou:${me.user_id}:${room.code}:encomenda`, initial, (raw) => {
    if (!raw || typeof raw !== 'object') return null
    const rec = raw as Record<string, unknown>
    const arr = Array.isArray(rec.assinantes) ? rec.assinantes : []
    return {
      cenario: typeof rec.cenario === 'string' ? rec.cenario : '',
      publicadora: typeof rec.publicadora === 'string' ? rec.publicadora : '',
      evento: typeof rec.evento === 'string' ? rec.evento : '',
      assinantes: [
        typeof arr[0] === 'string' ? arr[0] : '',
        typeof arr[1] === 'string' ? arr[1] : '',
        typeof arr[2] === 'string' ? arr[2] : '',
      ],
    }
  })
  const { busy, err, send } = useSender(submit)

  const validation = validateOrder({
    cenario: form.cenario,
    publicadora: form.publicadora,
    evento: form.evento,
    assinantes: form.assinantes,
  })
  const preview = generateObserverSkeleton({
    cenario: form.cenario,
    publicadora: form.publicadora,
    evento: form.evento,
    assinantes: form.assinantes,
  })
  const modelReview = reviewObserverModel({
    cenario: form.cenario,
    publicadora: form.publicadora,
    evento: form.evento,
    assinantes: form.assinantes,
  })

  const setAssinante = (index: 0 | 1 | 2, value: string) => {
    const next: [string, string, string] = [...form.assinantes]
    next[index] = value
    setForm({ ...form, assinantes: next })
  }

  return (
    <Sheet title={ENCOMENDA.titulo}>
      <p>{ENCOMENDA.enunciado}</p>
      <div className="builder-grid">
        <div>
          <label htmlFor="enc-cenario">Cenário (até {ENCOMENDA.limites.cenario} caracteres)</label>
          <input
            id="enc-cenario"
            maxLength={ENCOMENDA.limites.cenario}
            disabled={locked}
            value={form.cenario}
            placeholder={ENCOMENDA.placeholders.cenario}
            onChange={(e) => setForm({ ...form, cenario: e.target.value })}
          />
          <label htmlFor="enc-pub">Publicadora (até {ENCOMENDA.limites.publicadora} caracteres)</label>
          <input
            id="enc-pub"
            maxLength={ENCOMENDA.limites.publicadora}
            disabled={locked}
            value={form.publicadora}
            placeholder={ENCOMENDA.placeholders.publicadora}
            onChange={(e) => setForm({ ...form, publicadora: e.target.value })}
          />
          <label htmlFor="enc-ev">Evento (até {ENCOMENDA.limites.evento} caracteres)</label>
          <input
            id="enc-ev"
            maxLength={ENCOMENDA.limites.evento}
            disabled={locked}
            value={form.evento}
            placeholder={ENCOMENDA.placeholders.evento}
            onChange={(e) => setForm({ ...form, evento: e.target.value })}
          />
          <fieldset disabled={locked}>
            <legend>Assinantes (1 obrigatório, até 3)</legend>
            {([0, 1, 2] as const).map((i) => (
              <input
                key={i}
                aria-label={`Assinante ${i + 1}`}
                className="sub-input"
                maxLength={ENCOMENDA.limites.assinante}
                value={form.assinantes[i]}
                placeholder={ENCOMENDA.placeholders.assinantes[i]}
                onChange={(e) => setAssinante(i, e.target.value)}
              />
            ))}
          </fieldset>
        </div>
        <div>
          <h3>Esqueleto gerado ao vivo</h3>
          <Code>{preview}</Code>
          {modelReview.length > 0 && (
            <ul className="model-review-list" aria-live="polite" aria-label="Dicas sobre seu modelo Observer">
              {modelReview.map((item) => (
                <li
                  key={item.text}
                  className={`model-review-item ${item.kind === 'ok' ? 'model-review-ok' : 'model-review-tip'}`}
                >
                  <span className="model-review-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
          )}
          {!validation.ok && <p className="hint">{validation.message}</p>}
          <SendButton
            sent={!!mine.encomenda}
            busy={busy}
            disabled={locked || !validation.ok}
            onClick={() => {
              if (validation.ok) void send('encomenda', validation.clean)
            }}
            label="Publicar no mural"
          />
          {mine.encomenda && scoreEncomendaPoints(mine.encomenda.payload) > 0 && (
            <p className="station-score-note">
              Modelo publicado no mural: <b>+{scoreEncomendaPoints(mine.encomenda.payload)} pts</b>
            </p>
          )}
        </div>
      </div>
      <Status locked={locked} error={err} />
    </Sheet>
  )
}

function StudentRelatorio({ ctx }: { ctx: Ctx }) {
  const { me, mine, room } = ctx
  const subscriptions = useFeiraSubscriptions(room.code, true)
  const events = useFeiraEvents(room.code, true)
  const feira = feiraStatsForStudent(me.user_id, subscriptions, events)
  return (
    <>
      <button type="button" className="primary no-print" onClick={() => window.print()}>
        Imprimir relatório / salvar PDF
      </button>
      <StudentReport name={me.name} rows={Object.values(mine)} feira={feira} />
    </>
  )
}

function MuralAluno({ ctx }: { ctx: Ctx }) {
  const { room, me, mine, subs, names } = ctx
  if (room.data.mural?.revealPlatform) return <PlatformReveal />
  return <FeiraAluno room={room} me={me} mine={mine} subs={subs} names={names} />
}

function FeiraAluno({
  room,
  me,
  mine,
  subs,
  names,
}: {
  room: Room
  me: Player
  mine: Record<string, Submission>
  subs: Submission[]
  names: Map<string, string>
}) {
  const published = listPublishedOrders(subs, names)
  const myOrder = mine.encomenda ? orderPayload(mine.encomenda.payload) : null
  const subscriptions = useFeiraSubscriptions(room.code, true)
  const events = useFeiraEvents(room.code, true)
  const totals = useMemo(() => countSubscriberTotals(subscriptions), [subscriptions])
  const mySubscribed = useMemo(
    () => new Set(subscriptions.filter((s) => s.subscriber_id === me.user_id).map((s) => s.publisher_id)),
    [subscriptions, me.user_id],
  )
  const inbox = useMemo(() => filterInboxEvents(events, me.user_id, subscriptions), [events, me.user_id, subscriptions])
  const others = published.filter((p) => p.userId !== me.user_id)
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [fireCooldownUntil, setFireCooldownUntil] = useState(0)
  const [lastDelivered, setLastDelivered] = useState<number | null>(null)
  const [toast, setToast] = useState<{ id: string; text: string } | null>(null)
  const [err, setErr] = useState('')
  const seenInbox = useRef(new Set<string>())
  const [, tick] = useState(0)

  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 400)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    for (const e of inbox) {
      if (seenInbox.current.has(e.id)) continue
      seenInbox.current.add(e.id)
      const pubName = names.get(e.publisher_id) ?? 'Cliente'
      const pubLabel = published.find((p) => p.userId === e.publisher_id)?.order.publicadora ?? 'Publicadora'
      const text = `📩 ${pubLabel} (${pubName}): ${e.evento}`
      setToast({ id: e.id, text })
      beep('plim')
    }
  }, [inbox, names, published])

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(id)
  }, [toast])

  const filteredOthers =
    others.length > 8 && query.trim()
      ? others.filter((o) => {
          const q = query.trim().toLowerCase()
          return (
            o.author.toLowerCase().includes(q) ||
            o.order.cenario.toLowerCase().includes(q) ||
            o.order.publicadora.toLowerCase().includes(q) ||
            o.order.evento.toLowerCase().includes(q)
          )
        })
      : others

  const cooling = Date.now() < fireCooldownUntil
  const mySubscribers = totals.get(me.user_id) ?? 0

  const toggleSub = async (publisherId: string) => {
    setErr('')
    setBusyId(publisherId)
    try {
      if (mySubscribed.has(publisherId)) await unsubscribeFeira(room.code, publisherId)
      else await subscribeFeira(room.code, publisherId)
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusyId(null)
    }
  }

  const fire = async () => {
    if (!myOrder || cooling) return
    setErr('')
    setBusyId('fire')
    try {
      await fireFeiraEvent(room.code, myOrder.evento)
      setLastDelivered(mySubscribers)
      setFireCooldownUntil(Date.now() + 3000)
      beep('alert')
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="feira-student">
      {toast && (
        <div className="feira-toast" role="status" aria-live="assertive">
          {toast.text}
        </div>
      )}

      {!myOrder && (
        <p className="hint feira-warn">Você ainda não publicou a encomenda — pode assinar colegas, mas não dispara.</p>
      )}

      {myOrder && (
        <Sheet kicker="Feira de Observers" title="Seu Observer" className="feira-own-sheet">
          <div className="chips mural-roles">
            <span className="chip">
              <b>Publicadora:</b> {myOrder.publicadora}
            </span>
            <span className="chip">
              <b>Evento:</b> {myOrder.evento}
            </span>
            <span className="chip">
              <b>{mySubscribers}</b> {mySubscribers === 1 ? 'assinante' : 'assinantes'}
            </span>
          </div>
          <button
            type="button"
            className="primary feira-fire-btn"
            disabled={cooling || busyId === 'fire'}
            onClick={() => void fire()}
          >
            {cooling && lastDelivered !== null
              ? `Entregue a ${lastDelivered} ${lastDelivered === 1 ? 'assinante' : 'assinantes'}`
              : `📣 Disparar: ${myOrder.evento}!`}
          </button>
        </Sheet>
      )}

      <Sheet kicker="Turma" title="Observers da turma" className="feira-list-sheet student-class-sheet">
        {others.length > 8 && (
          <label className="feira-search">
            Buscar
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="nome, cenário, publicadora…"
            />
          </label>
        )}
        {filteredOthers.length === 0 ? (
          <p className="hint">Nenhum outro modelo publicado ainda.</p>
        ) : (
          <ul className="feira-observers-list">
            {filteredOthers.map((item) => {
              const signed = mySubscribed.has(item.userId)
              const n = totals.get(item.userId) ?? 0
              return (
                <li key={item.id} className="feira-observer-item">
                  <div>
                    <b>{item.author}</b>
                    <span className="feira-observer-scenario">{item.order.cenario}</span>
                    <small>
                      {item.order.publicadora} → {item.order.evento} · {n} assinante{n === 1 ? '' : 's'}
                    </small>
                  </div>
                  <button
                    type="button"
                    className={signed ? undefined : 'primary'}
                    disabled={busyId === item.userId}
                    onClick={() => void toggleSub(item.userId)}
                  >
                    {signed ? 'Cancelar assinatura' : 'Assinar'}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Sheet>

      <Sheet title="Caixa de entrada" className="feira-inbox-sheet student-class-sheet">
        {inbox.length === 0 ? (
          <p className="hint">Nenhuma notificação ainda — assine um Observer e espere um disparo.</p>
        ) : (
          <ul className="feira-inbox-list" aria-live="polite">
            {[...inbox].reverse().map((e: FeiraEvent) => {
              const pubName = names.get(e.publisher_id) ?? 'Cliente'
              const pubLabel = published.find((p) => p.userId === e.publisher_id)?.order.publicadora ?? 'Publicadora'
              return (
                <li key={e.id}>
                  📩 {pubLabel} ({pubName}): {e.evento}
                </li>
              )
            })}
          </ul>
        )}
      </Sheet>

      <p className="feira-lesson">
        Só quem assinou recebeu — sem viagens e sem spam. Isso é o Observer que você criou.
      </p>
      {err && (
        <p role="alert" className="note-red">
          {err}
        </p>
      )}
    </div>
  )
}

function StudentPodium({ ctx }: { ctx: Ctx }) {
  const { me, mine, lessonScores } = ctx
  const myScore = scoreStudentLesson(Object.values(mine))
  const board = scoreLesson(lessonScores.rows, lessonScores.names)
  const rankInfo = computeStudentRank(board, me.user_id)
  const playedWinRef = useRef(false)

  useEffect(() => {
    if (!playedWinRef.current && myScore.total > 0) {
      playedWinRef.current = true
      beep('win')
    }
  }, [myScore.total])

  const fmt = (v: number | null) => (v === null ? '—' : `${v} pts`)

  return (
    <>
      <RetroStage kicker="Pódio final · Aula inteira" title="SEU RESULTADO FINAL" showHorizon className="student-podio">
        <div className="student-podio-hero">
          <div className="student-podio-sprites" aria-hidden="true">
            {rankInfo?.isLeader && <PixelSprite art={ESTRELA} palette={SPRITE_PALETTE} scale={2} title="" />}
            <PixelSprite art={HEROI_BAIXO_A} palette={HEROI_PALETTE} scale={3} title="" />
            {rankInfo && rankInfo.rank <= 3 && myScore.total > 0 && (
              <PixelSprite art={TROFEU} palette={SPRITE_PALETTE} scale={2} title="" />
            )}
          </div>
          <p className="student-podio-rank-msg">
            {!lessonScores.loaded
              ? 'Calculando sua posição…'
              : rankInfo
                ? `Você ficou em ${rankInfo.rank}º de ${rankInfo.total}`
                : 'Sem envios pontuados registrados.'}
          </p>
          {rankInfo?.isLeader && <span className="podio-champ-tag">Campeão</span>}
          <p className="student-podio-total">{myScore.total} PTS</p>
        </div>

        <div className="student-score-box retro-score-box student-podio-breakdown-box">
          <ul className="student-podio-list">
            <li>
              <span>Jogo “Chegou?” (R1/R2/R3)</span>
              <b>
                {myScore.jogo} pts ({myScore.r1 ?? '—'}/{myScore.r2 ?? '—'}/{myScore.r3 ?? '—'})
              </b>
            </li>
            <li>
              <span>Estação 1 — Papéis</span>
              <b>{fmt(myScore.e1)}</b>
            </li>
            <li>
              <span>Estação 2 — Pesquisa (JCR)</span>
              <b>{fmt(myScore.e2)}</b>
            </li>
            <li>
              <span>Estação 3 — Avaliar</span>
              <b>{fmt(myScore.e3)}</b>
            </li>
            <li>
              <span>Encomenda — Seu Observer</span>
              <b>{fmt(myScore.encomenda)}</b>
            </li>
          </ul>
          <p className="hint student-score-breakdown">{formatLessonBreakdown(myScore)}</p>
        </div>
      </RetroStage>
      {lessonScores.loaded && board.length > 0 && (
        <RetroStage kicker="Placar final · Top 5" title="PÓDIO DA TURMA" className="student-class-stage">
          <ArcadeScore entries={board} highlightChampion compact />
        </RetroStage>
      )}
    </>
  )
}

function Status({ locked, error }: { locked?: boolean; error: string }) {
  return (
    <>
      {locked && <p className="note-red">Tempo esgotado.</p>}
      {error && (
        <p role="alert" className="note-red">
          {error}
        </p>
      )}
    </>
  )
}
