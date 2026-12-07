import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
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
  ArticleExcerpt,
  E2Explanation,
  ObjectiveReveal,
  ObserverTheory,
  OpeningStore,
  PaperCard,
  PlatformReveal,
  StationPrompt,
} from '../components/docs'
import { LocaleToggle } from '../components/LocaleToggle'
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
  BELL_A,
  BELL_B,
  ENVELOPE_8X6,
  ENVELOPE_PALETTE,
  GENERIC_PRODUCT,
  HAPPY_CUSTOMER,
  HERO_BAIXO_A,
  HERO_PALETTE,
  NEBULA,
  productMiniIcon,
  SPRITE_PALETTE,
  STAR,
  STORE_OPEN,
  TROPHY,
} from '../components/retro/sprites'
import { VillageGame } from '../components/retro/VillageMap'
import { VillageSpamScene } from '../components/retro/VillageSpamScene'
import { BloomRail, Code, Sheet, Timer } from '../components/ui'
import { formatOrdinal, localizedProduct, useLesson } from '../i18n/lesson'
import { buildNamesMap, extractTextAnswers, listPublishedOrders, mergeRoomSubmissions } from '../lib/classStats'
import { countWords } from '../lib/cloud'
import { countSubscriberTotals, type FairEvent, fairStatsForStudent, filterInboxEvents } from '../lib/fair'
import { e2MistakeNotes, getVoteFeedback, reviewGuess, reviewObserverModel } from '../lib/feedback'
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
import { generateObserverSkeleton, validateOrder } from '../lib/order'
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
  scoreLesson,
  scoreOrderPoints,
  scoreStudentLesson,
} from '../lib/report'
import {
  fetchMe,
  fireFairEvent,
  joinRoom,
  type Player,
  type Room,
  type Submission,
  serverNow,
  subscribeFair,
  unsubscribeFair,
  useFairEvents,
  useFairSubscriptions,
  useMySubmissions,
  usePlayers,
  useRemaining,
  useRoom,
  useRoomLessonScores,
  useSession,
  useSubmissions,
} from '../lib/room'
import { visibleR2Letters } from '../lib/villageR2'

import type { E2OptionId } from '../lib/content'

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
  const { t } = useTranslation(['phases', 'student', 'common'])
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
      (phaseId === 'r1_result' ||
        phaseId === 'r2_result' ||
        phaseId === 'r3_result' ||
        phaseId === 'objective' ||
        phaseId === 'e1_result' ||
        phaseId === 'e2_result' ||
        phaseId === 'e3_result' ||
        phaseId === 'fair' ||
        (phaseId === 'word' && (Boolean(mine.word) || locked)) ||
        (phaseId === 'guess' && Boolean(mine.guess))),
  )
  const needClassPlayers = Boolean(
    me &&
      phaseId &&
      (phaseId === 'r3_result' ||
        phaseId === 'objective' ||
        phaseId === 'e2_result' ||
        phaseId === 'e3_result' ||
        phaseId === 'fair' ||
        (phaseId === 'word' && (Boolean(mine.word) || locked)) ||
        (phaseId === 'guess' && Boolean(mine.guess))),
  )
  const roomPlayers = usePlayers(code, needClassPlayers)
  const roomSubs = useSubmissions(code, needClassSubs)
  const names = useMemo(() => buildNamesMap(roomPlayers, me), [roomPlayers, me])
  const subs = useMemo(
    () => (validRoom ? mergeRoomSubmissions(roomSubs, mine, validRoom.code) : []),
    [roomSubs, mine, validRoom],
  )
  const totalPlayers = Math.max(names.size, roomPlayers.length)

  const isPodium = Boolean(me && phaseId === 'podium')
  const mineScoreKey = SCORING_STEPS.map((s) => mine[s]?.updated_at ?? '').join('|')
  const lessonScores = useRoomLessonScores(code, isPodium, mineScoreKey)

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
          /* preserve state and retry */
        })
    void load()
    const id = setInterval(load, 4000)
    return () => {
      active = false
      clearInterval(id)
    }
  }, [uid, code])

  if (error) return <div className="center-screen">{t('common:connection_error', { error })}</div>
  if (room === 'notfound') return <div className="center-screen">{t('student:room_not_found', { code })}</div>
  if (!room || !uid || me === undefined) return <div className="center-screen">{t('student:entering_store')}</div>
  if (me === null) return <Join code={code} onJoined={setMe} uid={uid} />

  const phase = phaseOf(room.phase)
  const isResultPhase =
    room.phase === 'r1_result' ||
    room.phase === 'r2_result' ||
    room.phase === 'r3_result' ||
    room.phase === 'e1_result' ||
    room.phase === 'e2_result' ||
    room.phase === 'e3_result'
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
          <span className="student-phase">{t(`phases:${phase.id}`)}</span>
          <Timer remaining={remaining} total={room.timer_seconds} paused={paused} waiting={waiting} />
          <LocaleToggle />
          <button
            type="button"
            className="sound-toggle"
            aria-pressed={muted}
            aria-label={muted ? t('student:mute_off') : t('student:mute_on')}
            title={muted ? t('student:sound_off_title') : t('student:sound_on_title')}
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
          <p className="wait">{t('student:loading')}</p>
        )}
      </main>
    </div>
  )
}

function Join({ code, uid, onJoined }: { code: string; uid: string; onJoined: (p: Player) => void }) {
  const { t } = useTranslation('student')
  const lesson = useLesson()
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
      <Sheet kicker={lesson.ui.room(code)} title={lesson.ui.enterStore} className="join-form">
        <form onSubmit={onSubmit}>
          <label htmlFor="student-name">{t('your_name')}</label>
          <input
            id="student-name"
            value={name}
            maxLength={40}
            // biome-ignore lint/a11y/noAutofocus: the join screen has only this field
            autoFocus
            onChange={(e) => setName(e.target.value)}
            placeholder={t('name_placeholder')}
          />
          <button type="submit" className="primary big" disabled={busy || !name.trim()}>
            {lesson.ui.enterStore}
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
      /* storage unavailable */
    }
  }
  return [draft ? draft.value : initial, set]
}

function SendButton({
  sent,
  busy,
  disabled,
  onClick,
  label,
}: {
  sent: boolean
  busy: boolean
  disabled?: boolean
  onClick: () => void
  label?: string
}) {
  const { t } = useTranslation('student')
  return (
    <div className="send-row">
      <button type="button" className="primary big" disabled={busy || disabled} onClick={onClick}>
        {busy ? t('common:sending') : sent ? t('common:resubmit') : (label ?? t('common:submit'))}
      </button>
      {sent && <span className="sent">{t('common:submitted_badge')}</span>}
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
  const { t } = useTranslation('student')
  const lesson = useLesson()
  const { room, mine } = ctx
  switch (room.phase) {
    case 'opening':
      return (
        <>
          <p className="wait retro-wait student-opening-wait">{t('opening_wait')}</p>
          <OpeningStore compact />
        </>
      )
    case 'word':
    case 'guess':
      return <TextResponse ctx={ctx} step={room.phase} />
    case 'r1':
      return <Round1Game key={roundSeedSalt(room)} ctx={ctx} />
    case 'r2':
      return <Round2Game key={roundSeedSalt(room)} ctx={ctx} />
    case 'r3':
      return <Round3Game key={roundSeedSalt(room)} ctx={ctx} />
    case 'r1_result': {
      const d = mine.r1 ? round1(mine.r1.payload) : null
      const sc = scoreStudentGame(Object.values(mine), 'r1')
      return (
        <div className="student-result-grid student-result-grid-r1">
          <RetroStage title={lesson.ui.yourResult} className="student-result-mine">
            {d ? (
              <>
                <p className="lead student-result-lead">
                  {d.delay_ms !== null
                    ? t('r1_bought_msg', { delay: formatDelay(d.delay_ms) })
                    : d.sold_out
                      ? t('r1_sold_out_msg')
                      : t('r1_not_bought_msg')}
                </p>
                <p className="student-result-meta">
                  {t('r1_wasted_visits_line')} <b>{d.visits}</b>.
                </p>
              </>
            ) : (
              <p className="student-result-meta">{t('no_sub_round')}</p>
            )}
            <StudentScoreBox roundLabel={t('round_n', { n: 1 })} roundPoints={sc.r1} totalPoints={sc.total} />
          </RetroStage>
          <StudentR1ClassSummary subs={ctx.subs} names={ctx.names} />
        </div>
      )
    }
    case 'r2_result': {
      const d = mine.r2 ? round2(mine.r2.payload) : null
      const sc = scoreStudentGame(Object.values(mine), 'r2')
      return (
        <div className="student-result-grid student-result-grid-r2">
          <RetroStage title={lesson.ui.yourResult} className="student-result-mine">
            {d ? (
              <>
                <p className="lead student-result-lead">
                  {d.correct
                    ? t('r2_bought_msg', { delay: formatDelay(d.delay_ms) })
                    : d.bought
                      ? t('r2_wrong_msg')
                      : t('r2_not_bought_msg')}
                </p>
                <p className="student-result-meta">
                  {t('r2_wasted_alerts_line')} <b>{d.wasted}</b>.
                </p>
              </>
            ) : (
              <p className="student-result-meta">{t('no_sub_round')}</p>
            )}
            <StudentScoreBox
              roundLabel={t('round_n', { n: 2 })}
              roundPoints={sc.r2}
              totalPoints={sc.total}
              breakdown={t('r1_r2_breakdown', { r1: sc.r1 ?? '—', r2: sc.r2 ?? '—' })}
            />
          </RetroStage>
          <StudentR2ClassSummary subs={ctx.subs} names={ctx.names} />
        </div>
      )
    }
    case 'r3_result':
      return <Round3ResultAndVote ctx={ctx} />
    case 'diagnosis': {
      const diagFrame: 0 | 1 = room.data.diagnosisFrame === 1 ? 1 : 0
      return <ObserverTheory mode="student" frame={diagFrame} />
    }
    case 'objective': {
      const guessText = payloadString(mine.guess?.payload, 'text')
      const guessFeedback = reviewGuess(guessText)
      return (
        <>
          <ObjectiveReveal />
          <Sheet title={t('your_guess')}>
            <p>{guessText || t('lesson:report.missing')}</p>
            {guessFeedback && (
              <p
                className={`formative-note ${guessFeedback.matched ? 'formative-note-ok' : 'formative-note-tip'}`}
                role="status"
              >
                {guessFeedback.text}
              </p>
            )}
            <p className="hint">{t('compare_guess_hint')}</p>
          </Sheet>
          <Sheet kicker={lesson.ui.classKicker} title={lesson.ui.classGuesses} className="student-class-sheet">
            <AnswersList items={extractTextAnswers(ctx.subs, 'guess', ctx.names, 'text')} compact />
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
    case 'e1_result':
    case 'e2_result':
    case 'e3_result':
      return <StationFeedback ctx={ctx} />
    case 'order':
      return <ObserverBuilder ctx={ctx} />
    case 'fair':
      return <StudentFair ctx={ctx} />
    case 'podium':
      return <StudentPodium ctx={ctx} />
    case 'report':
      return <StudentReportStage ctx={ctx} />
  }
}

/* ---------- "Arrived?" Game — Rounds 1, 2, and 3 ---------- */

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
  const { t } = useTranslation('student')
  return (
    <div className="student-score-box retro-score-box">
      <div className="student-score-grid">
        <div>
          <small>{t('points_round', { round: roundLabel })}</small>
          <strong className="retro-score-val">
            {roundPoints === null ? '—' : `${roundPoints} ${t('common:pts_upper')}`}
          </strong>
        </div>
        <div>
          <small>{t('running_total')}</small>
          <strong className="retro-score-val">
            {totalPoints} {t('common:pts_upper')}
          </strong>
        </div>
      </div>
      {breakdown && <p className="hint student-score-breakdown">{breakdown}</p>}
    </div>
  )
}

function RetroWinScene({ points }: { points: number }) {
  const { t } = useTranslation('student')
  return (
    <figure className="retro-win-scene" aria-label={t('win_scene_aria')}>
      <div className="retro-win-sprites">
        <div className="retro-happy-holder">
          <div className="retro-held-nebula">
            <PixelSprite art={NEBULA} palette={SPRITE_PALETTE} scale={2} title={t('nebula_console')} />
          </div>
          <PixelSprite art={HAPPY_CUSTOMER} palette={SPRITE_PALETTE} scale={3} title={t('happy_customer')} />
        </div>
        <PixelSprite art={STORE_OPEN} palette={SPRITE_PALETTE} scale={3} title={t('open_store')} />
      </div>
      <div className="retro-ground-strip" aria-hidden="true" />
      <p className="retro-win-banner">{t('you_bought_it', { points })}</p>
    </figure>
  )
}

function Round1Game({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation('student')
  const lesson = useLesson()
  const { room, me, mine, submit, locked, synced, paused, waiting } = ctx
  const info = lesson.rounds[0]
  const durationSec = phaseOf('r1').timer ?? 60
  const { liveElapsedMs, salt } = useStudentRoundClock(room, durationSec, synced, paused, waiting)
  const schedule = useMemo(() => buildR1Schedule(room.code, salt, durationSec), [room.code, salt, durationSec])

  const confirmed = mine.r1 ? round1(mine.r1.payload) : null
  const draftKey = `chegou:${me.user_id}:${room.code}:r1:${salt}`
  const [visits, setVisits] = useDraft<number>(draftKey, confirmed?.visits ?? 0, (raw) =>
    typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw <= 1000 ? raw : null,
  )
  const visitsRef = useRef(visits)
  visitsRef.current = visits

  const [bought, setBought] = useState<{ visits: number; delay_ms: number } | null>(null)
  const [soldOut, setSoldOut] = useState<{ visits: number } | null>(null)
  const [doorChecking, setDoorChecking] = useState<'buying' | 'sold_out' | null>(null)
  const { busy, err, send } = useSender(submit)

  const confirmedBought = confirmed && confirmed.delay_ms !== null ? confirmed : null
  const confirmedSoldOut = confirmed && confirmed.delay_ms === null && confirmed.sold_out ? confirmed : null
  const showBought = !doorChecking ? (confirmedBought ?? (confirmed ? null : bought)) : null
  const showSoldOut = !doorChecking && !showBought ? (confirmedSoldOut ?? (confirmed ? null : soldOut)) : null
  const roundEnded = Boolean(showBought || showSoldOut)

  useAutoSend(locked && !mine.r1 && !bought && !soldOut && !doorChecking, room.timer_started_at, () =>
    send('r1', { visits: visitsRef.current, delay_ms: null }),
  )

  const handleDoorEnter = () => {
    const nowElapsed = liveElapsedMs()
    const alreadySoldOut = typeof room.data.soldOutTargetMs?.r1 === 'number' && room.data.soldOutTargetMs.r1 <= 0
    const alreadyArrived = typeof room.data.arrivalTargetMs?.r1 === 'number' && room.data.arrivalTargetMs.r1 <= 0
    if (nowElapsed >= schedule.soldOutMs || alreadySoldOut) {
      setDoorChecking('sold_out')
      void send('r1', { visits: visitsRef.current, delay_ms: null, sold_out: true })
      return { status: 'sold_out' as const, delayMs: null }
    }
    if (nowElapsed >= schedule.arrivalMs || alreadyArrived) {
      const delayMs = Math.max(0, Math.round(nowElapsed - schedule.arrivalMs))
      setDoorChecking('buying')
      void send('r1', { visits: visitsRef.current, delay_ms: delayMs })
      return { status: 'arrived' as const, delayMs }
    }
    return { status: 'early' as const, delayMs: null }
  }

  const handleVisitMissed = () => {
    const next = Math.min(1000, visitsRef.current + 1)
    visitsRef.current = next
    setVisits(next)
  }

  const handlePurchase = (delay_ms: number) => {
    setBought({ visits: visitsRef.current, delay_ms })
    setDoorChecking(null)
    beep('buy')
    buzz(80)
  }

  const handleSoldOut = () => {
    setSoldOut({ visits: visitsRef.current })
    setDoorChecking(null)
  }

  return (
    <RetroStage kicker={t('host:game_kicker')} title={info.name} showHorizon className="r1-map-stage">
      {showBought ? (
        <div className="game-done retro-done">
          <RetroWinScene points={scoreR1(showBought)} />
          <p>
            {t('wasted_visits_label')} <b>{showBought.visits}</b> · {t('delay_label')}{' '}
            <b>{formatDelay(showBought.delay_ms)}</b>
          </p>
          <StudentScoreBox
            roundLabel={t('round_n', { n: 1 })}
            roundPoints={scoreR1(showBought)}
            totalPoints={scoreR1(showBought)}
          />
          {!mine.r1 && (
            <button type="button" className="primary" disabled={busy} onClick={() => void send('r1', showBought)}>
              {busy ? t('common:saving') : t('common:retry_submission')}
            </button>
          )}
        </div>
      ) : showSoldOut ? (
        <div className="game-done retro-done retro-done-error" role="status">
          <p className="retro-error-banner">{t('sold_out_banner')}</p>
          <h3>{t('sold_out_title')}</h3>
          <p>{t('sold_out_desc')}</p>
          <p>
            {t('wasted_visits_label')} <b>{showSoldOut.visits}</b> · {t('no_purchase')}
          </p>
          <StudentScoreBox roundLabel={t('round_n', { n: 1 })} roundPoints={0} totalPoints={0} />
          {!mine.r1 && (
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => void send('r1', { visits: showSoldOut.visits, delay_ms: null, sold_out: true })}
            >
              {busy ? t('common:saving') : t('common:retry_submission')}
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="r1-map-instr">{t('r1_instr')}</p>
          <VillageGame
            active={!waiting && !paused && !locked && synced && !doorChecking}
            waiting={waiting}
            paused={paused && !waiting}
            locked={locked}
            visits={visits}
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
  const { t } = useTranslation('student')
  const lesson = useLesson()
  const { room, mine, submit, locked, synced, paused, waiting } = ctx
  const info = lesson.rounds[1]
  const durationSec = phaseOf('r2').timer ?? 40
  const { elapsedMs, liveElapsedMs, salt } = useStudentRoundClock(room, durationSec, synced, paused, waiting)
  const schedule = useMemo(() => buildR2Schedule(room.code, salt, durationSec), [room.code, salt, durationSec])

  const [picked, setPicked] = useState<{
    wasted: number
    delay_ms: number | null
    correct: boolean
    bought: boolean
    product: string
  } | null>(null)
  const { busy, err, send } = useSender(submit)

  // Newest alert on top (index 0).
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
    send('r2', { wasted: nonNebulaCount, delay_ms: null, correct: false, bought: false }),
  )

  const buy = (ev: (typeof schedule.events)[number]) => {
    if (waiting || paused || locked || done || busy) return
    unlockAudio()
    const nowElapsed = liveElapsedMs()
    const wasted = schedule.events.filter((e) => e.atMs <= nowElapsed && !e.product.target).length
    const correct = Boolean(ev.product.target)
    const delay_ms = correct ? Math.max(0, Math.round(nowElapsed - schedule.nebulaAtMs)) : null
    const payload = { wasted, delay_ms, correct, bought: true }
    setPicked({ ...payload, product: localizedProduct(ev.product).name })
    if (correct) {
      beep('buy')
      buzz(80)
    } else {
      beep('nope')
      buzz([60, 40, 60])
    }
    void send('r2', payload)
  }

  const sceneEl = (
    <VillageSpamScene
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
    <RetroStage kicker={t('host:game_kicker')} title={info.name} showHorizon className="r2-village-stage">
      {done ? (
        <div className="r2-done-layout">
          <div className="r2-done-scene-col">
            {sceneEl}
            <p className="hint r2-after-note">{t('r2_after_note')}</p>
          </div>
          <div
            className={`game-done retro-done r2-done-summary ${!done.correct && done.bought ? 'retro-done-error' : ''}`.trim()}
            role="status"
          >
            {done.correct ? (
              <RetroWinScene points={scoreR2(done)} />
            ) : done.bought ? (
              <>
                <p className="retro-error-banner">{t('wrong_product_banner')}</p>
                <h3>{picked ? t('wrong_product_named', { name: picked.product }) : t('wrong_product_title')}</h3>
              </>
            ) : (
              <h3>{t('timeout_no_purchase')}</h3>
            )}
            <p>
              {t('r2_wasted_alerts_line')} <b>{done.wasted}</b>
              {done.correct && (
                <>
                  {' '}
                  · {t('delay_label')} <b>{formatDelay(done.delay_ms)}</b>
                </>
              )}
            </p>
            {(() => {
              const r1Pts = mine.r1 ? scoreR1(mine.r1.payload) : null
              const r2Pts = scoreR2(done)
              return (
                <StudentScoreBox
                  roundLabel={t('round_n', { n: 2 })}
                  roundPoints={r2Pts}
                  totalPoints={(r1Pts ?? 0) + r2Pts}
                  breakdown={t('r1_r2_breakdown', { r1: r1Pts ?? '—', r2: r2Pts })}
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
                    wasted: picked.wasted,
                    delay_ms: picked.delay_ms,
                    correct: picked.correct,
                    bought: picked.bought,
                  })
                }
              >
                {busy ? t('common:saving') : t('common:retry_submission')}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="r2-play-layout">
          <p className="r2-village-instr">
            {t('r2_instr_before')} <b>{lesson.ui.buy}</b> {t('r2_instr_after')}
          </p>
          {sceneEl}
          <div className="r2-dialog-wrap">
            {latestEvent ? (
              <DialogBox
                key={latestEvent.id}
                speaker={t('store_letter_speaker', { current: visible.length, total: schedule.events.length })}
                text={t('arrived_product', {
                  name: localizedProduct(latestEvent.product).name,
                  detail: localizedProduct(latestEvent.product).detail,
                })}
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
                      {lesson.ui.buy}
                    </button>
                    <span className="r2-dialog-hint">{paused ? t('round_paused') : t('wait_next_letter')}</span>
                  </div>
                }
              />
            ) : (
              <div className="retro-dialog r2-dialog-box r2-dialog-empty" role="status">
                <span className="retro-dialog-speaker">
                  {t('store_letter_speaker', { current: 0, total: schedule.events.length })}
                </span>
                <p className="r2-dialog-placeholder">{waiting ? t('wait_start_round') : t('watch_mailbox')}</p>
              </div>
            )}
          </div>
          <div className="r2-stack-wrap">
            <div className="r2-stack-head">
              <span className="r2-stack-title">{t('received_letters')}</span>
              <span className="r2-stack-count">
                {visible.length} {t('common:of_total', { total: schedule.events.length })}
              </span>
            </div>
            <section className="alert-feed r2-letter-stack" aria-live="polite" aria-label={t('received_letters_aria')}>
              {visible.length === 0 ? (
                <p className="hint r2-stack-empty">{t('no_letters_yet')}</p>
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
                        art={ev.product.target ? NEBULA : GENERIC_PRODUCT}
                        palette={SPRITE_PALETTE}
                        scale={2}
                        title=""
                      />
                    </div>
                    <div className="retro-alert-copy">
                      <b className="retro-product-name">{localizedProduct(ev.product).name}</b>
                      <small>{localizedProduct(ev.product).detail}</small>
                    </div>
                    <button
                      type="button"
                      className="primary retro-buy-btn"
                      disabled={paused || locked || busy}
                      onClick={() => buy(ev)}
                    >
                      {lesson.ui.buy}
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
  const { t } = useTranslation('student')
  const lesson = useLesson()
  const { room, me, mine, submit, locked, synced, paused, waiting } = ctx
  const info = lesson.rounds[2]
  const durationSec = phaseOf('r3').timer ?? 40
  const { elapsedMs, liveElapsedMs, salt } = useStudentRoundClock(room, durationSec, synced, paused, waiting)
  const schedule = useMemo(() => buildR3Schedule(room.code, salt, durationSec), [room.code, salt, durationSec])

  const confirmed = mine.r3 ? round3(mine.r3.payload) : null
  const draftKey = `chegou:${me.user_id}:${room.code}:r3:${salt}`
  const [subState, setSubState] = useDraft<{ id: string; atMs: number }>(
    draftKey,
    { id: confirmed?.subscribed ?? '', atMs: 0 },
    (raw) => {
      if (!raw || typeof raw !== 'object') return null
      const rec = raw as Record<string, unknown>
      if (typeof rec.id !== 'string' || typeof rec.atMs !== 'number') return null
      return { id: rec.id, atMs: Math.max(0, rec.atMs) }
    },
  )
  const [bought, setBought] = useState<{ subscribed: string; delay_ms: number } | null>(null)
  const [bellFrame, setBellFrame] = useState<0 | 1>(0)
  const [catalogQuery, setCatalogQuery] = useState('')
  const alertedIdRef = useRef<string | null>(null)
  const { busy, err, send } = useSender(submit)

  const finalResult = (confirmed && confirmed.delay_ms !== null ? confirmed : null) ?? bought
  const filteredCatalog = filterCatalogProducts(
    schedule.catalog.map((p) => localizedProduct(p)),
    catalogQuery,
  )

  // Event for the subscribed product, if it arrived AFTER subscribing (no time decoupling!).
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
    send('r3', { subscribed: subState.id, delay_ms: null }),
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
    const delay_ms = Math.max(0, Math.round(nowElapsed - schedule.nebulaAtMs))
    setBought({ subscribed: TARGET_PRODUCT_ID, delay_ms })
    beep('buy')
    buzz(80)
    void send('r3', { subscribed: TARGET_PRODUCT_ID, delay_ms })
  }

  const sceneEl = (
    <VillageSpamScene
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
    <RetroStage kicker={t('host:game_kicker')} title={info.name} showHorizon className="r3-village-stage">
      {finalResult ? (
        <div className="r2-done-layout">
          <div className="r2-done-scene-col">
            {sceneEl}
            <p className="hint r2-after-note">{t('r3_after_note')}</p>
          </div>
          <div className="game-done retro-done r2-done-summary" role="status">
            <RetroWinScene points={scoreR3(finalResult)} />
            <p>
              {t('r3_perfect_stats')} <b>{formatDelay(finalResult.delay_ms)}</b>
            </p>
            {(() => {
              const r1Pts = mine.r1 ? scoreR1(mine.r1.payload) : null
              const r2Pts = mine.r2 ? scoreR2(mine.r2.payload) : null
              const r3Pts = scoreR3(finalResult)
              return (
                <StudentScoreBox
                  roundLabel={t('round_n', { n: 3 })}
                  roundPoints={r3Pts}
                  totalPoints={(r1Pts ?? 0) + (r2Pts ?? 0) + r3Pts}
                  breakdown={t('r1_r2_r3_breakdown', { r1: r1Pts ?? '—', r2: r2Pts ?? '—', r3: r3Pts })}
                />
              )
            })()}
            {!mine.r3 && (
              <button type="button" className="primary" disabled={busy} onClick={() => void send('r3', finalResult)}>
                {busy ? t('common:saving') : t('common:retry_submission')}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="r2-play-layout r3-play-layout">
          <p className="r2-village-instr">{t('r3_instr')}</p>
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
                      art={bellFrame === 1 ? BELL_B : BELL_A}
                      palette={SPRITE_PALETTE}
                      scale={3}
                      title={t('ringing_bell')}
                    />
                  </div>
                  <PixelSprite
                    art={subEvent.product.target ? NEBULA : productMiniIcon(subEvent.product.id)}
                    palette={SPRITE_PALETTE}
                    scale={subEvent.product.target ? 3 : 4}
                    title={localizedProduct(subEvent.product).name}
                  />
                </div>
                <DialogBox
                  key={subEvent.id}
                  speaker={t('store_alert_sub')}
                  text={t('arrived_subscribed', { name: localizedProduct(subEvent.product).name })}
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
                        {t('buy_product', { name: localizedProduct(subEvent.product).name })}
                      </button>
                    ) : (
                      <p className="r3-wrong-sub-hint">
                        {t('r3_wrong_sub_before')} <b>{t('nebula_console')}</b> {t('r3_wrong_sub_after')}
                      </p>
                    )
                  }
                />
              </div>
            ) : (
              <div className="retro-bell-wait r3-bell-wait">
                <PixelSprite art={BELL_A} palette={SPRITE_PALETTE} scale={2} title={t('bell_waiting')} />
                <p className="retro-bell-wait-text">
                  {subState.id ? (
                    <>
                      <b>
                        {(() => {
                          const product = productById(subState.id)
                          return product ? localizedProduct(product).name : subState.id
                        })()}
                      </b>
                      <span>{waiting ? t('waiting_alert_paused') : t('waiting_alert')}</span>
                    </>
                  ) : (
                    t('pick_product_hint')
                  )}
                </p>
              </div>
            )}

            {missedEvent && subEvent && (
              <p className="note-red r3-missed-note">
                {t('missed_event_note', { name: localizedProduct(subEvent.product).name })}
              </p>
            )}
          </div>

          <div className="r2-stack-wrap r3-catalog-wrap">
            <div className="r2-stack-head">
              <span className="r2-stack-title">{t('store_catalog')}</span>
              <span className="r2-stack-count">
                {t('catalog_count', { shown: filteredCatalog.length, total: schedule.catalog.length })}
                {subState.id ? t('one_active_sub') : ''}
              </span>
            </div>
            <label className="r3-catalog-search">
              <span className="sr-only">{t('search_product')}</span>
              <input
                type="search"
                value={catalogQuery}
                onChange={(e) => setCatalogQuery(e.target.value)}
                placeholder={t('search_product_ph')}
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
                        <b className="retro-product-name">{p.name}</b>
                        <small>{p.detail}</small>
                        {active && <span className="retro-sub-badge">{t('subscribed_badge')}</span>}
                      </div>
                    </div>
                    <button
                      type="button"
                      className={active ? 'ghost' : 'primary'}
                      disabled={locked}
                      onClick={() => toggleSubscribe(p.id)}
                    >
                      {active ? t('unsubscribe') : t('subscribe')}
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
  const { t } = useTranslation('student')
  const lesson = useLesson()
  const { room, me, mine, subs, names, totalPlayers, submit } = ctx
  const d1 = mine.r1 ? round1(mine.r1.payload) : null
  const d2 = mine.r2 ? round2(mine.r2.payload) : null
  const d3 = mine.r3 ? round3(mine.r3.payload) : null
  const sc = scoreStudentGame(Object.values(mine), 'r3')

  const [answer, setAnswer] = useDraft(
    `chegou:${me.user_id}:${room.code}:vote`,
    votePayload(mine.vote?.payload),
    (raw) => votePayload(raw),
  )
  const { busy, err, send } = useSender(submit)
  const savedVote = mine.vote ? votePayload(mine.vote.payload) : null
  const voteFeedback = savedVote ? getVoteFeedback(savedVote.round) : null

  return (
    <div className="student-result-grid student-result-grid-r3">
      <RetroStage title={lesson.ui.yourPerformance} className="student-result-mine">
        <ul className="report-game-list">
          <li>
            <b>{t('r3_summary_r1')}</b>{' '}
            {d1
              ? `${t('r3_summary_visits', { count: d1.visits })} · ${
                  d1.delay_ms !== null
                    ? t('r3_summary_delay', { delay: formatDelay(d1.delay_ms) })
                    : d1.sold_out
                      ? t('r3_summary_sold_out')
                      : t('r3_summary_did_not_buy')
                } · ${sc.r1} ${t('common:pts_short')}`
              : t('common:no_submission')}
          </li>
          <li>
            <b>{t('r3_summary_r2')}</b>{' '}
            {d2
              ? `${t('r3_summary_wasted', { count: d2.wasted })} · ${
                  d2.correct
                    ? t('r3_summary_delay', { delay: formatDelay(d2.delay_ms) })
                    : d2.bought
                      ? t('r3_summary_wrong')
                      : t('r3_summary_did_not_buy')
                } · ${sc.r2} ${t('common:pts_short')}`
              : t('common:no_submission')}
          </li>
          <li>
            <b>{t('r3_summary_r3')}</b>{' '}
            {d3
              ? `${
                  d3.subscribed === TARGET_PRODUCT_ID
                    ? t('r3_summary_sub_bought', { delay: formatDelay(d3.delay_ms) })
                    : t('r3_summary_no_sub')
                } · ${sc.r3} ${t('common:pts_short')}`
              : t('common:no_submission')}
          </li>
        </ul>
        <StudentScoreBox
          roundLabel={t('round_n', { n: 3 })}
          roundPoints={sc.r3}
          totalPoints={sc.total}
          breakdown={t('r3_result_breakdown', { r1: sc.r1 ?? '—', r2: sc.r2 ?? '—', r3: sc.r3 ?? '—' })}
        />
      </RetroStage>
      <StudentR3ClassCompare subs={subs} names={names} />
      <Sheet title={lesson.vote.question} className="student-result-vote">
        <fieldset>
          <legend>{t('chosen_solution')}</legend>
          <div className="options">
            {lesson.vote.options.map((o) => (
              <label className="opt" key={o.id}>
                <input
                  type="radio"
                  name="round"
                  checked={answer.round === o.id}
                  onChange={() => setAnswer({ ...answer, round: o.id })}
                />
                {o.name}
              </label>
            ))}
          </div>
        </fieldset>
        <label htmlFor="vote-just">{lesson.vote.justificationLabel}</label>
        <textarea
          id="vote-just"
          rows={2}
          maxLength={280}
          value={answer.justification}
          onChange={(e) => setAnswer({ ...answer, justification: e.target.value })}
        />
        <SendButton
          sent={!!mine.vote}
          busy={busy}
          disabled={!answer.round || !answer.justification.trim()}
          onClick={() => send('vote', answer)}
        />
        {voteFeedback && (
          <div
            className={`formative-note ${voteFeedback.correct ? 'formative-note-ok' : 'formative-note-tip'}`}
            role="status"
          >
            <b>
              {voteFeedback.correct ? '✔' : '💡'} {voteFeedback.name}
            </b>
            <p>{voteFeedback.text}</p>
          </div>
        )}
        <Status error={err} />
      </Sheet>
      {mine.vote && <StudentVoteResults subs={subs} names={names} totalPlayers={totalPlayers} />}
    </div>
  )
}

/* ---------- Word / Guess ---------- */

function TextResponse({ ctx, step }: { ctx: Ctx; step: 'word' | 'guess' }) {
  const { t } = useTranslation('student')
  const lesson = useLesson()
  const { room, me, mine, subs, names, totalPlayers, submit, locked } = ctx
  const word = step === 'word'
  const content = word ? lesson.word : lesson.guess
  const [text, setText] = useDraft(
    `chegou:${me.user_id}:${room.code}:${step}`,
    payloadString(mine[step]?.payload, 'text'),
    (raw) => (typeof raw === 'string' ? raw : null),
  )
  const { busy, err, send } = useSender(submit)
  const valid = !!text.trim() && (!word || !/\s/.test(text.trim()))
  useAutoSend(word && locked && !mine[step] && valid, room.timer_started_at, () => send(step, { text: text.trim() }))

  const showClassData = word ? Boolean(mine.word) || locked : Boolean(mine.guess)
  const wordSubs = showClassData && word ? subs.filter((s) => s.step === 'word') : []
  const words = showClassData && word ? countWords(wordSubs.map((s) => payloadString(s.payload, 'text'))) : []
  const guessItems = showClassData && !word ? extractTextAnswers(subs, 'guess', names, 'text') : []
  const guessCount = showClassData && !word ? subs.filter((s) => s.step === 'guess').length : 0

  return (
    <>
      <Sheet title={content.title}>
        <label htmlFor="text-response">{content.help}</label>
        <textarea
          id="text-response"
          rows={word ? 1 : 3}
          value={text}
          maxLength={word ? 30 : 200}
          disabled={locked}
          onChange={(e) => setText(e.target.value)}
        />
        {word && /\s/.test(text.trim()) && <p className="note-red">{lesson.word.singleWord}</p>}
        <SendButton
          sent={!!mine[step]}
          busy={busy}
          disabled={locked || !valid}
          onClick={() => send(step, { text: text.trim() })}
        />
        {mine[step] && !word && <p className="hint">{t('guess_next_hint')}</p>}
        <Status locked={locked} error={err} />
      </Sheet>
      {showClassData && word && (
        <Sheet kicker={lesson.ui.liveKicker} title={lesson.ui.wordCloud} className="student-class-sheet">
          <p className="hint student-class-count">
            {t('submitted_count', { done: wordSubs.length, total: totalPlayers })}
          </p>
          <WordCloud words={words} compact />
          <p className="hint">{lesson.word.feedback}</p>
        </Sheet>
      )}
      {showClassData && !word && (
        <Sheet kicker={lesson.ui.liveKicker} title={lesson.ui.classGuesses} className="student-class-sheet">
          <p className="hint student-class-count">{t('submitted_count', { done: guessCount, total: totalPlayers })}</p>
          <AnswersList items={guessItems} compact />
        </Sheet>
      )}
    </>
  )
}

/* ---------- Stations 1, 2, and 3 ---------- */

function Station1Form({ ctx }: { ctx: Ctx }) {
  const lesson = useLesson()
  const { room, me, mine, submit, locked } = ctx
  const [ans, setAns] = useDraft<Station1Answer>(
    `chegou:${me.user_id}:${room.code}:e1`,
    station1(mine.e1?.payload),
    (raw) => station1(raw),
  )
  const { busy, err, send } = useSender(submit)
  const anyAnswered = Boolean(ans.publisher || ans.subscriber || ans.event || ans.subscribe)
  const allAnswered = Boolean(ans.publisher && ans.subscriber && ans.event && ans.subscribe)
  useAutoSend(locked && !mine.e1 && anyAnswered, room.timer_started_at, () => send('e1', ans))

  return (
    <Sheet title={lesson.station1.title}>
      <p className="lead">{lesson.station1.prompt}</p>
      {lesson.station1.questions.map((q) => (
        <fieldset key={q.id} disabled={locked}>
          <legend>{q.label}</legend>
          <div className="options">
            {q.options.map((o) => (
              <label className="opt" key={o.id}>
                <input
                  type="radio"
                  name={q.id}
                  checked={ans[q.id] === o.id}
                  onChange={() => setAns({ ...ans, [q.id]: o.id })}
                />
                {o.text}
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
  const { t } = useTranslation('student')
  const lesson = useLesson()
  const { room, me, mine, submit, locked } = ctx
  const [ans, setAns] = useDraft<Station2Answer>(
    `chegou:${me.user_id}:${room.code}:e2`,
    station2(mine.e2?.payload),
    (raw) => station2(raw),
  )
  const { busy, err, send } = useSender(submit)
  const payload: Station2Answer = {
    dimensions: [],
    round3: ans.round3,
    justification: ans.justification,
  }
  const hasAny = payload.round3.length > 0
  useAutoSend(locked && !mine.e2 && hasAny, room.timer_started_at, () => send('e2', payload))

  return (
    <Sheet title={lesson.station2.title} className="e2-student-sheet">
      <PaperCard />
      <p className="e2-student-prompt">{lesson.station2.prompt}</p>
      <div className="e2-student-layout">
        <ArticleExcerpt />
        <div className="e2-student-questions">
          <fieldset disabled={locked}>
            <legend>{lesson.station2.question}</legend>
            <div className="options">
              {lesson.station2.options.map((o) => (
                <label className="opt" key={o.id}>
                  <input
                    type="checkbox"
                    checked={ans.round3.includes(o.id)}
                    onChange={() => setAns({ ...ans, dimensions: [], round3: toggleOption(ans.round3, o.id) })}
                  />
                  {o.name}
                </label>
              ))}
            </div>
          </fieldset>
          <label htmlFor="e2-just">{t('e2_just_label')}</label>
          <textarea
            id="e2-just"
            rows={2}
            maxLength={280}
            disabled={locked}
            value={ans.justification}
            onChange={(e) => setAns({ ...ans, dimensions: [], justification: e.target.value })}
            placeholder={t('e2_just_ph')}
          />
          <SendButton sent={!!mine.e2} busy={busy} disabled={locked || !hasAny} onClick={() => send('e2', payload)} />
          <Status locked={locked} error={err} />
        </div>
      </div>
    </Sheet>
  )
}

function Station3Form({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation('student')
  const lesson = useLesson()
  const { room, me, mine, submit, locked } = ctx
  const [ans, setAns] = useDraft(`chegou:${me.user_id}:${room.code}:e3`, station3(mine.e3?.payload), (raw) =>
    station3(raw),
  )
  const { busy, err, send } = useSender(submit)
  useAutoSend(locked && !mine.e3 && !!ans.choice, room.timer_started_at, () => send('e3', ans))

  return (
    <Sheet title={lesson.station3.title} className="e3-student-sheet">
      <StationPrompt id="e3" />
      <fieldset disabled={locked}>
        <legend>{t('your_choice')}</legend>
        <div className="options">
          {lesson.station3.proposals.map((o) => (
            <label className="opt" key={o.id}>
              <input
                type="radio"
                name="choice"
                checked={ans.choice === o.id}
                onChange={() => setAns({ ...ans, choice: o.id })}
              />
              {o.title}
            </label>
          ))}
        </div>
        <label htmlFor="e3-just">{lesson.vote.justificationLabel}</label>
        <textarea
          id="e3-just"
          rows={3}
          maxLength={280}
          value={ans.justification}
          onChange={(e) => setAns({ ...ans, justification: e.target.value })}
        />
      </fieldset>
      <SendButton
        sent={!!mine.e3}
        busy={busy}
        disabled={locked || !ans.choice || !ans.justification.trim()}
        onClick={() => send('e3', ans)}
      />
      <Status locked={locked} error={err} />
    </Sheet>
  )
}

function StationFeedback({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation('student')
  const lesson = useLesson()
  const { room, mine, subs, names } = ctx
  const myRows = Object.values(mine)

  if (room.phase === 'e1_result') {
    const sub = mine.e1
    const ans = station1(sub?.payload)
    const hits = sub ? scoreE1(sub.payload) : 0
    const pts = sub ? scoreE1Points(sub.payload) : 0
    const accumulated = scoreStudentLesson(myRows, 'e1').total
    return (
      <div className="student-result-grid student-result-grid-e1">
        <Sheet title={lesson.station1.title} className="student-result-mine">
          <div className="station-score-banner">
            <strong className="station-score-pts">
              +{pts} {t('common:pts_short')}
            </strong>
            <span className="station-score-total">
              {t('lesson_running_total')}{' '}
              <b>
                {accumulated} {t('common:pts_short')}
              </b>
            </span>
          </div>
          <p className="answer-key">
            {sub ? lesson.station1.resultHits(hits, lesson.station1.questions.length) : lesson.station1.noSubmission}
          </p>
          <ul className="feedback-list">
            {lesson.station1.questions.map((q) => {
              const chosenOpt = q.options.find((o) => o.id === ans[q.id])
              const right = q.options.find((o) => o.id === q.answerKey)!.text
              const ok = ans[q.id] === q.answerKey
              return (
                <li key={q.id}>
                  <b>
                    {ok ? '✔' : '✘'} {q.label}
                  </b>
                  {ok ? (
                    <span>{t('your_answer', { answer: chosenOpt?.text })}</span>
                  ) : chosenOpt ? (
                    <>
                      <span className="feedback-why">
                        {t('you_selected_why', { choice: chosenOpt.text, why: chosenOpt.why })}
                      </span>
                      <span className="feedback-right">{t('correct_prefix', { answer: right })}</span>
                    </>
                  ) : (
                    <span>{t('no_answer_correct', { answer: right })}</span>
                  )}
                </li>
              )
            })}
          </ul>
          <p>{lesson.station1.explanation}</p>
        </Sheet>
        <StudentStationClassSummary phase="e1_result" subs={subs} names={names} />
      </div>
    )
  }

  if (room.phase === 'e2_result') {
    const sub = mine.e2
    const g = gradeE2(sub?.payload)
    const pts = sub ? scoreE2Points(sub.payload) : 0
    const accumulated = scoreStudentLesson(myRows, 'e2').total
    const just = payloadString(sub?.payload, 'justification')
    const mistakeNotes = sub ? e2MistakeNotes(sub.payload) : []
    return (
      <div className="student-result-grid student-result-grid-e2">
        <Sheet title={lesson.station2.title} className="student-result-mine">
          <div className="station-score-banner">
            <strong className="station-score-pts">
              +{pts} {t('common:pts_short')}
            </strong>
            <span className="station-score-total">
              {t('lesson_running_total')}{' '}
              <b>
                {accumulated} {t('common:pts_short')}
              </b>
            </span>
          </div>
          <p className="answer-key">
            {!sub ? lesson.report.missing : g.ok ? t('r3_decoupling_ok') : t('r3_decoupling_bad')}
          </p>
          <E2Explanation />
          {mistakeNotes.length > 0 && (
            <ul className="feedback-list e2-mistake-notes">
              {mistakeNotes.map((note) => (
                <li key={note}>
                  <span className="feedback-why">{note}</span>
                </li>
              ))}
            </ul>
          )}
          {just.trim() ? (
            <p>
              <b>{t('your_justification')}</b> {just}
            </p>
          ) : null}
        </Sheet>
        <StudentStationClassSummary phase="e2_result" subs={subs} names={names} />
      </div>
    )
  }

  const sub = mine.e3
  const ok = correctE3(sub?.payload)
  const pts = sub ? scoreE3Points(sub.payload) : 0
  const accumulated = scoreStudentLesson(myRows, 'e3').total
  return (
    <div className="student-result-grid student-result-grid-e3">
      <Sheet title={lesson.station3.title} className="student-result-mine">
        <div className="station-score-banner">
          <strong className="station-score-pts">
            +{pts} {t('common:pts_short')}
          </strong>
          <span className="station-score-total">
            {t('lesson_running_total')}{' '}
            <b>
              {accumulated} {t('common:pts_short')}
            </b>
          </span>
        </div>
        <p className="answer-key">{!sub ? lesson.report.missing : ok ? t('common:verdict_correct') : t('e3_review')}</p>
        <p>{lesson.station3.explanation}</p>
        <p>
          <b>{t('your_justification')}</b> {payloadString(sub?.payload, 'justification') || t('not_recorded')}
        </p>
      </Sheet>
      <StudentStationClassSummary phase="e3_result" subs={subs} names={names} />
    </div>
  )
}

/* ---------- Create: Observer scaffold form + Gallery ---------- */

type BuilderDraft = {
  scenario: string
  publisher: string
  event: string
  subscribers: [string, string, string]
}

function toBuilderDraft(order: OrderPayload): BuilderDraft {
  return {
    scenario: order.scenario,
    publisher: order.publisher,
    event: order.event,
    subscribers: [order.subscribers[0] ?? '', order.subscribers[1] ?? '', order.subscribers[2] ?? ''],
  }
}

function ObserverBuilder({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation('student')
  const lesson = useLesson()
  const { room, me, mine, submit, locked } = ctx
  const initial = toBuilderDraft(orderPayload(mine.order?.payload))
  const [form, setForm] = useDraft<BuilderDraft>(`chegou:${me.user_id}:${room.code}:order`, initial, (raw) => {
    if (!raw || typeof raw !== 'object') return null
    const rec = raw as Record<string, unknown>
    const arr = Array.isArray(rec.subscribers) ? rec.subscribers : []
    return {
      scenario: typeof rec.scenario === 'string' ? rec.scenario : '',
      publisher: typeof rec.publisher === 'string' ? rec.publisher : '',
      event: typeof rec.event === 'string' ? rec.event : '',
      subscribers: [
        typeof arr[0] === 'string' ? arr[0] : '',
        typeof arr[1] === 'string' ? arr[1] : '',
        typeof arr[2] === 'string' ? arr[2] : '',
      ],
    }
  })
  const { busy, err, send } = useSender(submit)

  const validation = validateOrder({
    scenario: form.scenario,
    publisher: form.publisher,
    event: form.event,
    subscribers: form.subscribers,
  })
  const preview = generateObserverSkeleton({
    scenario: form.scenario,
    publisher: form.publisher,
    event: form.event,
    subscribers: form.subscribers,
  })
  const modelReview = reviewObserverModel({
    scenario: form.scenario,
    publisher: form.publisher,
    event: form.event,
    subscribers: form.subscribers,
  })

  const setSubscriber = (index: 0 | 1 | 2, value: string) => {
    const next: [string, string, string] = [...form.subscribers]
    next[index] = value
    setForm({ ...form, subscribers: next })
  }

  return (
    <Sheet title={lesson.order.title}>
      <p>{lesson.order.prompt}</p>
      <div className="builder-grid">
        <div>
          <label htmlFor="enc-scenario">{lesson.order.labels.scenario}</label>
          <input
            id="enc-scenario"
            maxLength={lesson.order.limits.scenario}
            disabled={locked}
            value={form.scenario}
            placeholder={lesson.order.placeholders.scenario}
            onChange={(e) => setForm({ ...form, scenario: e.target.value })}
          />
          <label htmlFor="enc-pub">{lesson.order.labels.publisher}</label>
          <input
            id="enc-pub"
            maxLength={lesson.order.limits.publisher}
            disabled={locked}
            value={form.publisher}
            placeholder={lesson.order.placeholders.publisher}
            onChange={(e) => setForm({ ...form, publisher: e.target.value })}
          />
          <label htmlFor="enc-ev">{lesson.order.labels.event}</label>
          <input
            id="enc-ev"
            maxLength={lesson.order.limits.event}
            disabled={locked}
            value={form.event}
            placeholder={lesson.order.placeholders.event}
            onChange={(e) => setForm({ ...form, event: e.target.value })}
          />
          <fieldset disabled={locked}>
            <legend>{lesson.ui.subscribersLegend}</legend>
            {([0, 1, 2] as const).map((i) => (
              <input
                key={i}
                aria-label={lesson.ui.subscriberN(i + 1)}
                className="sub-input"
                maxLength={lesson.order.limits.subscriber}
                value={form.subscribers[i]}
                placeholder={lesson.order.placeholders.subscribers[i]}
                onChange={(e) => setSubscriber(i, e.target.value)}
              />
            ))}
          </fieldset>
        </div>
        <div>
          <h3>{t('live_skeleton')}</h3>
          <Code>{preview}</Code>
          {modelReview.length > 0 && (
            <ul className="model-review-list" aria-live="polite" aria-label={t('model_tips_aria')}>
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
            sent={!!mine.order}
            busy={busy}
            disabled={locked || !validation.ok}
            onClick={() => {
              if (validation.ok) void send('order', validation.clean)
            }}
            label={t('publish_to_gallery')}
          />
          {mine.order && scoreOrderPoints(mine.order.payload) > 0 && (
            <p className="station-score-note">
              {t('model_published_pts')}{' '}
              <b>
                +{scoreOrderPoints(mine.order.payload)} {t('common:pts_short')}
              </b>
            </p>
          )}
        </div>
      </div>
      <Status locked={locked} error={err} />
    </Sheet>
  )
}

function StudentReportStage({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation('student')
  const { me, mine, room } = ctx
  const subscriptions = useFairSubscriptions(room.code, true)
  const events = useFairEvents(room.code, true)
  const fair = fairStatsForStudent(me.user_id, subscriptions, events)
  return (
    <>
      <button type="button" className="primary no-print" onClick={() => window.print()}>
        {t('print_pdf')}
      </button>
      <StudentReport name={me.name} rows={Object.values(mine)} fair={fair} />
    </>
  )
}

function StudentFair({ ctx }: { ctx: Ctx }) {
  const { room, me, mine, subs, names } = ctx
  if (room.data.fair?.revealPlatform) return <PlatformReveal />
  return <StudentFairBoard room={room} me={me} mine={mine} subs={subs} names={names} />
}

function StudentFairBoard({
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
  const { t } = useTranslation('student')
  const lesson = useLesson()
  const published = listPublishedOrders(subs, names)
  const myOrder = mine.order ? orderPayload(mine.order.payload) : null
  const subscriptions = useFairSubscriptions(room.code, true)
  const events = useFairEvents(room.code, true)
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
      const pubName = names.get(e.publisher_id) ?? t('common:customer_fallback')
      const pubLabel =
        published.find((p) => p.userId === e.publisher_id)?.order.publisher ?? t('fair:publisher_fallback')
      const text = `📩 ${pubLabel} (${pubName}): ${e.event}`
      setToast({ id: e.id, text })
      beep('plim')
    }
  }, [inbox, names, published, t])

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
            o.order.scenario.toLowerCase().includes(q) ||
            o.order.publisher.toLowerCase().includes(q) ||
            o.order.event.toLowerCase().includes(q)
          )
        })
      : others

  const cooling = Date.now() < fireCooldownUntil
  const mySubscribers = totals.get(me.user_id) ?? 0

  const toggleSub = async (publisherId: string) => {
    setErr('')
    setBusyId(publisherId)
    try {
      if (mySubscribed.has(publisherId)) await unsubscribeFair(room.code, publisherId)
      else await subscribeFair(room.code, publisherId)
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
      await fireFairEvent(room.code, myOrder.event)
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
    <div className="fair-student">
      {toast && (
        <div className="fair-toast" role="status" aria-live="assertive">
          {toast.text}
        </div>
      )}

      {!myOrder && <p className="hint fair-warn">{t('fair:not_published_warn')}</p>}

      {myOrder && (
        <Sheet kicker={t('fair:title')} title={t('fair:your_observer')} className="fair-own-sheet">
          <div className="chips fair-roles">
            <span className="chip">
              <b>{t('host:publisher_label')}</b> {myOrder.publisher}
            </span>
            <span className="chip">
              <b>{t('host:event_label')}</b> {myOrder.event}
            </span>
            <span className="chip">
              <b>{mySubscribers}</b> {mySubscribers === 1 ? t('fair:subscriber_one') : t('fair:subscriber_other')}
            </span>
          </div>
          <button
            type="button"
            className="primary fair-fire-btn"
            disabled={cooling || busyId === 'fire'}
            onClick={() => void fire()}
          >
            {cooling && lastDelivered !== null
              ? t('fair:delivered_to', {
                  count: lastDelivered,
                  word: lastDelivered === 1 ? t('fair:subscriber_one') : t('fair:subscriber_other'),
                })
              : t('fair:trigger_btn', { event: myOrder.event })}
          </button>
        </Sheet>
      )}

      <Sheet
        kicker={lesson.ui.classKicker}
        title={t('fair:class_observers')}
        className="fair-list-sheet student-class-sheet"
      >
        {others.length > 8 && (
          <label className="fair-search">
            {t('fair:search')}
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('fair:search_ph')}
            />
          </label>
        )}
        {filteredOthers.length === 0 ? (
          <p className="hint">{t('fair:no_other_models')}</p>
        ) : (
          <ul className="fair-observers-list">
            {filteredOthers.map((item) => {
              const signed = mySubscribed.has(item.userId)
              const n = totals.get(item.userId) ?? 0
              return (
                <li key={item.id} className="fair-observer-item">
                  <div>
                    <b>{item.author}</b>
                    <span className="fair-observer-scenario">{item.order.scenario}</span>
                    <small>
                      {item.order.publisher} → {item.order.event} · {n}{' '}
                      {n === 1 ? t('fair:subscriber_one') : t('fair:subscriber_other')}
                    </small>
                  </div>
                  <button
                    type="button"
                    className={signed ? undefined : 'primary'}
                    disabled={busyId === item.userId}
                    onClick={() => void toggleSub(item.userId)}
                  >
                    {signed ? t('unsubscribe') : t('subscribe')}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Sheet>

      <Sheet title={t('fair:inbox')} className="fair-inbox-sheet student-class-sheet">
        {inbox.length === 0 ? (
          <p className="hint">{t('fair:inbox_empty')}</p>
        ) : (
          <ul className="fair-inbox-list" aria-live="polite">
            {[...inbox].reverse().map((e: FairEvent) => {
              const pubName = names.get(e.publisher_id) ?? t('common:customer_fallback')
              const pubLabel =
                published.find((p) => p.userId === e.publisher_id)?.order.publisher ?? t('fair:publisher_fallback')
              return (
                <li key={e.id}>
                  📩 {pubLabel} ({pubName}): {e.event}
                </li>
              )
            })}
          </ul>
        )}
      </Sheet>

      <p className="fair-lesson">{t('fair:fair_lesson')}</p>
      {err && (
        <p role="alert" className="note-red">
          {err}
        </p>
      )}
    </div>
  )
}

function StudentPodium({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation('student')
  const lesson = useLesson()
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

  const fmt = (v: number | null) => (v === null ? '—' : `${v} ${t('common:pts_short')}`)

  return (
    <>
      <RetroStage kicker={t('podium_kicker')} title={lesson.ui.yourFinal} showHorizon className="student-podium">
        <div className="student-podium-hero">
          <div className="student-podium-sprites" aria-hidden="true">
            {rankInfo?.isLeader && <PixelSprite art={STAR} palette={SPRITE_PALETTE} scale={2} title="" />}
            <PixelSprite art={HERO_BAIXO_A} palette={HERO_PALETTE} scale={3} title="" />
            {rankInfo && rankInfo.rank <= 3 && myScore.total > 0 && (
              <PixelSprite art={TROPHY} palette={SPRITE_PALETTE} scale={2} title="" />
            )}
          </div>
          <p className="student-podium-rank-msg">
            {!lessonScores.loaded
              ? t('calculating_rank')
              : rankInfo
                ? t('finished_rank', { rank: formatOrdinal(rankInfo.rank), total: rankInfo.total })
                : t('no_scored_subs')}
          </p>
          {rankInfo?.isLeader && <span className="podium-champ-tag">{t('common:champion')}</span>}
          <p className="student-podium-total">
            {myScore.total} {t('common:pts_upper')}
          </p>
        </div>

        <div className="student-score-box retro-score-box student-podium-breakdown-box">
          <ul className="student-podium-list">
            <li>
              <span>{t('game_row_label')}</span>
              <b>
                {fmt(myScore.game)} ({myScore.r1 ?? '—'}/{myScore.r2 ?? '—'}/{myScore.r3 ?? '—'})
              </b>
            </li>
            <li>
              <span>{t('phases:e1')}</span>
              <b>{fmt(myScore.e1)}</b>
            </li>
            <li>
              <span>{t('phases:e2')}</span>
              <b>{fmt(myScore.e2)}</b>
            </li>
            <li>
              <span>{t('phases:e3')}</span>
              <b>{fmt(myScore.e3)}</b>
            </li>
            <li>
              <span>{t('model_row_label')}</span>
              <b>{fmt(myScore.order)}</b>
            </li>
          </ul>
          <p className="hint student-score-breakdown">{formatLessonBreakdown(myScore)}</p>
        </div>
      </RetroStage>
      {lessonScores.loaded && board.length > 0 && (
        <RetroStage
          kicker={t('class_leaderboard_kicker')}
          title={t('class_podium_title')}
          className="student-class-stage"
        >
          <ArcadeScore entries={board} highlightChampion compact />
        </RetroStage>
      )}
    </>
  )
}

function Status({ locked, error }: { locked?: boolean; error: string }) {
  const { t } = useTranslation('student')
  return (
    <>
      {locked && <p className="note-red">{t('common:timer_up_period')}</p>}
      {error && (
        <p role="alert" className="note-red">
          {error}
        </p>
      )}
    </>
  )
}
