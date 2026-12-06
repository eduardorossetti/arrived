import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'

import { AnswersList, R1OutcomeItems, R1vsR2Table, WordCloud } from '../components/ClassPanels'
import {
  E2Explanation,
  ObjectiveReveal,
  ObserverTheory,
  OpeningStore,
  PlatformReveal,
  RgCredit,
  RgFigure,
  StationPrompt,
} from '../components/docs'
import { FairGraph } from '../components/Fair'
import { LocaleToggle } from '../components/LocaleToggle'
import { ClassReport } from '../components/Reports'
import { FinalPodium } from '../components/retro/FinalPodium'
import { prefersReducedMotion } from '../components/retro/fx'
import { PixelSprite } from '../components/retro/PixelSprite'
import { RetroStage } from '../components/retro/RetroStage'
import { RoundCompareChart } from '../components/retro/RoundCompareChart'
import {
  BELL_A,
  ENVELOPE_8X6,
  ENVELOPE_PALETTE,
  NEBULA,
  SPRITE_PALETTE,
  STORE_FRONT,
  STORE_OPEN,
} from '../components/retro/sprites'
import { VillageOverviewCanvas } from '../components/retro/VillageMap'
import { VillageSpamScene } from '../components/retro/VillageSpamScene'
import { Bar, BloomRail, Code, Counter, QR, Sheet, Timer } from '../components/ui'
import { translate } from '../i18n'
import { useLesson } from '../i18n/lesson'
import {
  extractTextAnswers,
  listPublishedOrders,
  namedSubs,
  summarizeE1,
  summarizeE2,
  summarizeE3,
  summarizeVotes,
} from '../lib/classStats'
import { countWords } from '../lib/cloud'
import { publishersFromOrders } from '../lib/fair'
import {
  analyzeR1Tradeoff,
  buildR1Schedule,
  buildR2Schedule,
  buildR3Schedule,
  computeElapsedMs,
  formatAvg,
  formatDelay,
  pct,
  roundSeedSalt,
  summarizeR1,
  summarizeR2,
  summarizeR3,
  TARGET_PRODUCT_ID,
} from '../lib/game'
import { generateObserverSkeleton } from '../lib/order'
import { isLocalOrigin } from '../lib/origin'
import { orderPayload, payloadString, round1, round2, round3 } from '../lib/payload'
import { PHASES, type PhaseId, phaseIndex, phaseOf } from '../lib/phases'
import { scoreLesson } from '../lib/report'
import {
  goToPhase,
  type Player,
  pauseTimer,
  type Room,
  resumeTimer,
  type Submission,
  serverNow,
  setRoomData,
  setTimer,
  useFairEvents,
  useFairSubscriptions,
  usePlayers,
  useRemaining,
  useRoom,
  useSession,
  useSubmissions,
} from '../lib/room'
import { computeR2SceneState, computeR3SceneState } from '../lib/villageR2'

import type { CribBlock } from '../lib/content'

type Ctx = {
  room: Room
  players: Player[]
  subs: Submission[]
  names: Map<string, string>
  synced: boolean
  paused: boolean
  waiting: boolean
}

function TeacherCrib({ blocks }: { blocks: CribBlock[] }) {
  const lesson = useLesson()
  const [i, setI] = useState(0)
  useEffect(() => {
    setI(0)
  }, [blocks])
  const current = blocks[Math.min(i, blocks.length - 1)]
  if (!current) return null
  const several = blocks.length > 1
  return (
    <div className="teacher-crib">
      <p className="teacher-crib-kicker">{lesson.ui.talkingPoints}</p>
      {several && (
        <div className="teacher-crib-tabs" role="tablist" aria-label={lesson.ui.examplesTabs}>
          {blocks.map((block, n) => (
            <button key={block.title} type="button" role="tab" aria-selected={n === i} onClick={() => setI(n)}>
              {block.title.split(' — ')[0]}
            </button>
          ))}
        </div>
      )}
      <div className="teacher-crib-item" role={several ? 'tabpanel' : undefined}>
        <h3>{current.title}</h3>
        <p>{current.note}</p>
        {current.code && <pre className="code teacher-crib-code">{current.code}</pre>}
      </div>
    </div>
  )
}

/**
 * The instructor uses two windows: the projector (`/host/CODE`, shared on screen, stage only) and the
 * control panel (`/host/CODE/controle`, with speaking cues and buttons), so cues never appear to the class.
 * Arrow keys and clicker keys (PageUp/PageDown) change phases in both windows.
 */
export function HostView({ mode = 'projector' }: { mode?: 'projector' | 'control' }) {
  const { t } = useTranslation(['phases', 'host'])
  const lesson = useLesson()
  const { code = '' } = useParams()
  const { uid, error } = useSession()
  const room = useRoom(code)
  const players = usePlayers(code)
  const subs = useSubmissions(code)
  const { remaining, synced, paused, waiting } = useRemaining(room && room !== 'notfound' ? room : null)
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<PhaseId | null>(null)
  const confirmedPhase = room && room !== 'notfound' ? room.phase : null
  useEffect(() => {
    if (pending && confirmedPhase === pending) setPending(null)
  }, [pending, confirmedPhase])
  const names = useMemo(() => new Map(players.map((p) => [p.user_id, p.name])), [players])
  const step = useRef<(delta: number) => void>(() => {})
  const togglePause = useRef<() => void>(() => {})

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable]')) return
      if (e.key === 'p' || e.key === 'P') {
        e.preventDefault()
        togglePause.current()
        return
      }
      const delta = ['ArrowRight', 'PageDown'].includes(e.key) ? 1 : ['ArrowLeft', 'PageUp'].includes(e.key) ? -1 : 0
      if (!delta) return
      e.preventDefault()
      step.current(delta)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (error) return <div className="center-screen">{t('common:connection_error', { error })}</div>
  if (room === 'notfound')
    return (
      <div className="center-screen">
        {t('common:room_not_found', { code })} <Link to="/">{t('host:create_another')}</Link>
      </div>
    )
  if (!room || !uid) return <div className="center-screen">{t('common:connecting')}</div>
  if (room.host_id !== uid) return <div className="center-screen">{t('host:wrong_browser')}</div>

  const idx = phaseIndex(pending ?? room.phase)
  const phase = phaseOf(pending ?? room.phase)
  const act = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      alert((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const go = (p: PhaseId) => {
    setPending(p)
    return act(async () => {
      try {
        await goToPhase(code, p)
      } catch (e) {
        setPending(null)
        throw e
      }
    })
  }
  step.current = (delta) => {
    const target = PHASES[idx + delta]
    if (target && !busy) go(target.id)
  }
  const canPause = room.timer_seconds !== null && (paused || (remaining ?? 0) > 0)
  togglePause.current = () => {
    if (canPause && !busy) act(() => (paused ? resumeTimer(code) : pauseTimer(code)))
  }

  const top = (
    <header className="host-top">
      <div className="brand">
        <span className="brand-mark">◉</span> {lesson.meta.title}
      </div>
      <div className="host-phase">
        <span>
          {idx + 1}/{PHASES.length} · {t(`phases:${phase.id}`)}
        </span>
      </div>
      <Timer remaining={remaining} total={room.timer_seconds} paused={paused} waiting={waiting} />
      <div className="host-room">
        {lesson.ui.room(code)} · {players.length} {lesson.ui.customers(players.length)}
      </div>
      <LocaleToggle />
    </header>
  )

  if (mode === 'projector') {
    const isFit =
      room.phase.endsWith('_result') ||
      room.phase === 'opening' ||
      room.phase === 'r1' ||
      room.phase === 'r2' ||
      room.phase === 'r3' ||
      room.phase === 'diagnosis' ||
      room.phase === 'objective' ||
      room.phase === 'e2' ||
      room.phase === 'e3' ||
      room.phase === 'podium' ||
      (room.phase === 'fair' && Boolean(room.data.fair?.revealPlatform))
    return (
      <div className={`host host-projector ${isFit ? 'host-fit' : ''}`}>
        <div className="projection-top">
          <BloomRail phase={room.phase} />
          {top}
        </div>
        <main className="host-stage">
          <Stage ctx={{ room, players, subs, names, synced, paused, waiting }} />
        </main>
        <footer className="host-hint no-print">
          <button
            type="button"
            onClick={() => window.open(`/host/${code}/controle`, `controle-${code}`, 'popup,width=760,height=620')}
          >
            {lesson.ui.openConsole}
          </button>
          <span>{lesson.ui.phaseKeys}</span>
        </footer>
      </div>
    )
  }

  const sent = phase.step ? subs.filter((s) => s.step === phase.step).length : null
  const revealOn = Boolean(room.data.fair?.revealPlatform)
  const diagFrame: 0 | 1 = room.data.diagnosisFrame === 1 ? 1 : 0
  const crib = lesson.crib[room.phase]
  return (
    <div className="host control-panel">
      {top}
      <section className="control-body">
        {isLocalOrigin(window.location.hostname) && (
          <p className="local-origin-warning local-origin-warning-sm" role="alert">
            {t('host:local_origin_warning')}
          </p>
        )}
        <p className="teacher-note">
          <b>{t('host:say')}</b> {t(`host:cues.${room.phase}`)}
        </p>
        {crib && <TeacherCrib blocks={crib} />}
        {sent !== null && (
          <p>
            <b>{sent}</b> {t('host:submitted_of', { total: players.length })}
          </p>
        )}
        {room.phase === 'diagnosis' && (
          <p>
            <button
              type="button"
              className={diagFrame === 0 ? 'primary' : undefined}
              disabled={busy}
              onClick={() => act(() => setRoomData(code, { ...room.data, diagnosisFrame: diagFrame === 0 ? 1 : 0 }))}
            >
              {diagFrame === 0 ? t('host:next_frame_btn') : t('host:prev_frame_btn')}
            </button>
          </p>
        )}
        {room.phase === 'fair' && (
          <p>
            <button
              type="button"
              className={revealOn ? undefined : 'primary'}
              disabled={busy}
              onClick={() =>
                act(() => setRoomData(code, { fair: { id: room.data.fair?.id ?? null, revealPlatform: !revealOn } }))
              }
            >
              {revealOn ? t('host:back_to_models') : t('host:reveal_observer')}
            </button>
          </p>
        )}
        <p className="control-next">
          {t('host:up_next', { next: PHASES[idx + 1] ? t(`phases:${PHASES[idx + 1].id}`) : t('host:end_of_lesson') })}
        </p>
      </section>
      <footer className="host-controls">
        <button type="button" disabled={busy || idx === 0} onClick={() => go(PHASES[idx - 1].id)}>
          {t('host:previous_btn')}
        </button>
        <select
          value={room.phase}
          disabled={busy}
          onChange={(e) => go(e.target.value as PhaseId)}
          aria-label={t('host:go_to_phase')}
        >
          {PHASES.map((p, i) => (
            <option key={p.id} value={p.id}>
              {i + 1}. {t(`phases:${p.id}`)}
            </option>
          ))}
        </select>
        {room.timer_seconds !== null && (
          <>
            <button
              type="button"
              className={paused ? 'primary' : undefined}
              disabled={busy || !canPause}
              onClick={() => togglePause.current()}
              aria-pressed={paused}
              title={t('host:shortcut_pause')}
            >
              {waiting ? t('host:start_btn') : paused ? t('host:resume_btn') : t('host:pause_btn')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => act(() => setTimer(code, (remaining ?? 0) + 15, paused, false, room))}
            >
              {t('host:plus_15s')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => act(() => setTimer(code, phase.timer ?? 60, true, true, room))}
            >
              {t('host:reset_timer')}
            </button>
            <button type="button" disabled={busy} onClick={() => act(() => setTimer(code, 0, false, false, room))}>
              {t('host:end_timer')}
            </button>
          </>
        )}
        <button
          type="button"
          className="primary"
          disabled={busy || idx === PHASES.length - 1}
          onClick={() => go(PHASES[idx + 1].id)}
        >
          {t('host:next_btn')}
        </button>
      </footer>
    </div>
  )
}

function Stage({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation('host')
  const lesson = useLesson()
  const { room, players, subs, names } = ctx
  const total = players.length
  const count = (step: string) => subs.filter((s) => s.step === step).length
  const studentUrl = `${window.location.origin}/s/${room.code}`

  switch (room.phase) {
    case 'opening':
      return (
        <div className="split results-split opening-split">
          <OpeningStore />
          <RetroStage kicker={lesson.ui.enterStore} title={lesson.ui.scanLink} className="join-panel retro-join-panel">
            {isLocalOrigin(window.location.hostname) && (
              <p className="local-origin-warning" role="alert">
                {t('local_origin_warning')}
              </p>
            )}
            <QR value={studentUrl} size={220} />
            <p className="join-url">{studentUrl.replace(/^https?:\/\//, '')}</p>
            <Counter done={total} total={total} label={lesson.ui.customersInStore} />
            <div className="chips">
              {players.map((p) => (
                <span key={p.user_id} className="chip">
                  {p.name}
                </span>
              ))}
            </div>
          </RetroStage>
        </div>
      )
    case 'word': {
      const words = countWords(subs.filter((s) => s.step === 'word').map((s) => payloadString(s.payload, 'text')))
      return (
        <Sheet title={lesson.word.title}>
          <Counter done={count('word')} total={total} />
          <WordCloud words={words} />
          <p>{lesson.word.feedback}</p>
        </Sheet>
      )
    }
    case 'r1':
    case 'r2':
    case 'r3':
      return <HostRoundStage ctx={ctx} roundId={room.phase} />
    case 'r1_result':
      return <HostR1Result ctx={ctx} />
    case 'r2_result':
      return <HostR2Result ctx={ctx} />
    case 'r3_result':
      return <HostR3Result ctx={ctx} />
    case 'diagnosis': {
      const diagFrame: 0 | 1 = room.data.diagnosisFrame === 1 ? 1 : 0
      const toggleDiagFrame = () => {
        void setRoomData(room.code, { ...room.data, diagnosisFrame: diagFrame === 0 ? 1 : 0 }).catch((e: Error) =>
          alert(t('switch_frame_err', { message: e.message })),
        )
      }
      return <ObserverTheory mode="host" frame={diagFrame} onToggleFrame={toggleDiagFrame} />
    }
    case 'guess':
    case 'objective':
      return (
        <div className={`split ${room.phase === 'objective' ? 'results-split' : ''}`.trim()}>
          <Sheet
            kicker={lesson.ui.classGuesses}
            title={lesson.guess.title}
            className={room.phase === 'objective' ? 'result-sheet' : ''}
          >
            <Counter done={count('guess')} total={total} />
            <AnswersList items={extractTextAnswers(subs, 'guess', names, 'text')} />
          </Sheet>
          {room.phase === 'objective' ? (
            <ObjectiveReveal />
          ) : (
            <Sheet kicker={lesson.docs.objectiveKicker} className="center objective-pending">
              <p className="lead">{t('objective_pending')}</p>
            </Sheet>
          )}
        </div>
      )
    case 'e1':
    case 'e2':
    case 'e3': {
      const station = { e1: lesson.station1, e2: lesson.station2, e3: lesson.station3 }[room.phase]
      return (
        <Sheet title={station.title} className={room.phase === 'e3' ? 'e3-host-sheet result-sheet' : ''}>
          <Counter done={count(room.phase)} total={total} />
          <StationPrompt id={room.phase} host />
        </Sheet>
      )
    }
    case 'e1_result':
    case 'e2_result':
    case 'e3_result':
      return <StationResults ctx={ctx} />
    case 'order': {
      const orders = subs.filter((s) => s.step === 'order')
      const exampleCode = generateObserverSkeleton({
        scenario: t('example_order_scenario'),
        publisher: t('example_order_publisher'),
        event: t('example_order_event'),
        subscribers: [t('example_order_sub1'), t('example_order_sub2')],
      })
      return (
        <div className="split">
          <Sheet title={lesson.order.title}>
            <p className="lead">{lesson.order.prompt}</p>
            <p className="hint">{t('example_skeleton')}</p>
            <Code>{exampleCode}</Code>
          </Sheet>
          <Sheet title={t('published_models')}>
            <Counter done={orders.length} total={total} label={t('published_label')} />
            <ul className="published-list" aria-live="polite">
              {orders.map((s) => {
                const o = orderPayload(s.payload)
                return (
                  <li key={s.id}>
                    <b>{names.get(s.user_id) ?? t('common:customer_fallback')}</b>
                    <span>{o.scenario}</span>
                  </li>
                )
              })}
            </ul>
            {orders.length === 0 && <p className="hint">{t('live_scenarios_empty')}</p>}
          </Sheet>
        </div>
      )
    }
    case 'fair':
      return <FairStage ctx={ctx} />
    case 'podium':
      return <FinalPodium entries={scoreLesson(subs, names)} />
    case 'report':
      return <ClassReport rows={subs} names={names} />
    default:
      return null
  }
}

function useRoundClock(room: Room, durationSec: number, synced: boolean, paused: boolean, waiting: boolean) {
  const salt = roundSeedSalt(room)
  const highWater = useRef<{ key: string; ms: number }>({ key: '', ms: 0 })
  const [, tick] = useState(0)

  useEffect(() => {
    if (!synced || paused) return
    const id = setInterval(() => tick((n) => n + 1), 150)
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

function HostRoundStage({ ctx, roundId }: { ctx: Ctx; roundId: 'r1' | 'r2' | 'r3' }) {
  const { t } = useTranslation('host')
  const lesson = useLesson()
  const { room, players, subs, synced, paused, waiting } = ctx
  const info = lesson.rounds.find((r) => r.id === roundId)!
  const durationSec = phaseOf(roundId).timer ?? (roundId === 'r1' ? 60 : 40)
  const { elapsedMs, liveElapsedMs, salt } = useRoundClock(room, durationSec, synced, paused, waiting)

  const r1Schedule = useMemo(
    () => (roundId === 'r1' ? buildR1Schedule(room.code, salt, durationSec) : null),
    [roundId, room.code, salt, durationSec],
  )
  const r2Schedule = useMemo(
    () => (roundId === 'r2' ? buildR2Schedule(room.code, salt, durationSec) : null),
    [roundId, room.code, salt, durationSec],
  )
  const r3Schedule = useMemo(
    () => (roundId === 'r3' ? buildR3Schedule(room.code, salt, durationSec) : null),
    [roundId, room.code, salt, durationSec],
  )

  const roundSubs = subs.filter((s) => s.step === roundId)

  if (roundId === 'r2' && r2Schedule) {
    const r2BoughtCount = roundSubs.filter((s) => round2(s.payload).bought).length
    const r2State = computeR2SceneState(r2Schedule, elapsedMs, {
      waiting,
      reducedMotion: prefersReducedMotion(),
    })

    return (
      <div className="split results-split host-r2-split">
        <RetroStage kicker={t('game_kicker')} title={info.name} showHorizon className="host-round-stage host-r2-stage">
          <p className="lead host-round-intro host-r2-intro">{t('r2_intro')}</p>
          <VillageSpamScene
            schedule={r2Schedule}
            elapsedMs={elapsedMs}
            getElapsedMs={liveElapsedMs}
            waiting={waiting}
            paused={paused && !waiting}
            variant="host"
          />
        </RetroStage>
        <RetroStage
          kicker={lesson.ui.liveKicker}
          title={t('r2_title')}
          className="center host-round-counter host-r2-counter"
        >
          <div className="host-counter-scene" aria-hidden="true">
            <PixelSprite art={STORE_FRONT} palette={SPRITE_PALETTE} scale={3} title="" />
            <PixelSprite art={ENVELOPE_8X6} palette={ENVELOPE_PALETTE} scale={4} title="" />
            <PixelSprite art={NEBULA} palette={SPRITE_PALETTE} scale={3} title="" />
          </div>
          <div className="host-r2-stats">
            <div className="stat-card retro-stat-card host-r2-stat">
              <small>{t('in_village')}</small>
              <p className="host-r2-stat-val">
                {t('letters_sent_of')} <b>{r2State.sentCount}</b> {t('common:of_total', { total: r2State.totalCount })}
              </p>
            </div>
            <div className="stat-card retro-stat-card host-r2-stat">
              <small>{t('in_class')}</small>
              <p className="host-r2-stat-val">
                {t('bought_of')} <b>{r2BoughtCount}</b> {t('common:of_total', { total: players.length })}
              </p>
            </div>
          </div>
          <p className="hint host-counter-hint">{waiting ? t('r2_wait_hint') : t('r2_live_hint')}</p>
        </RetroStage>
      </div>
    )
  }

  if (roundId === 'r3' && r3Schedule) {
    const r3BoughtCount = roundSubs.filter((s) => {
      const d = round3(s.payload)
      return d.subscribed === TARGET_PRODUCT_ID && d.delay_ms !== null
    }).length
    const r3State = computeR3SceneState(r3Schedule, elapsedMs, {
      waiting,
      reducedMotion: prefersReducedMotion(),
      playerSub: { id: TARGET_PRODUCT_ID, atMs: 0 },
      showPlayerBubble: true,
    })

    return (
      <div className="split results-split host-r2-split">
        <RetroStage kicker={t('game_kicker')} title={info.name} showHorizon className="host-round-stage host-r2-stage">
          <p className="lead host-round-intro host-r2-intro">{t('r3_intro')}</p>
          <VillageSpamScene
            schedule={r3Schedule}
            elapsedMs={elapsedMs}
            getElapsedMs={liveElapsedMs}
            waiting={waiting}
            paused={paused && !waiting}
            playerSub={{ id: TARGET_PRODUCT_ID, atMs: 0 }}
            variant="host"
          />
        </RetroStage>
        <RetroStage
          kicker={lesson.ui.liveKicker}
          title={t('r3_title')}
          className="center host-round-counter host-r2-counter"
        >
          <div className="host-counter-scene" aria-hidden="true">
            <PixelSprite art={STORE_FRONT} palette={SPRITE_PALETTE} scale={3} title="" />
            <PixelSprite art={BELL_A} palette={SPRITE_PALETTE} scale={3} title="" />
            <PixelSprite art={NEBULA} palette={SPRITE_PALETTE} scale={3} title="" />
          </div>
          <div className="host-r2-stats">
            <div className="stat-card retro-stat-card host-r2-stat">
              <small>{t('in_village')}</small>
              <p className="host-r2-stat-val">
                {t('alerts_sent')} <b>{r3State.notifiedCount}</b>
              </p>
            </div>
            <div className="stat-card retro-stat-card host-r2-stat">
              <small>{t('in_class')}</small>
              <p className="host-r2-stat-val">
                {t('bought_of')} <b>{r3BoughtCount}</b> {t('common:of_total', { total: players.length })}
              </p>
            </div>
          </div>
          <p className="hint host-counter-hint">{waiting ? t('r3_wait_hint') : t('r3_live_hint')}</p>
        </RetroStage>
      </div>
    )
  }

  const r1BoughtCount = roundSubs.filter((s) => round1(s.payload).delay_ms !== null).length
  const r1SoldOutCount = roundSubs.filter((s) => {
    const d = round1(s.payload)
    return d.delay_ms === null && d.sold_out
  }).length
  const r1SoldOutByData = typeof room.data.soldOutTargetMs?.r1 === 'number' && room.data.soldOutTargetMs.r1 <= 0
  const r1ArrivedByData = typeof room.data.arrivalTargetMs?.r1 === 'number' && room.data.arrivalTargetMs.r1 <= 0
  const r1Stock: 'soon' | 'arrived' | 'sold_out' = waiting
    ? 'soon'
    : r1SoldOutByData || (r1Schedule !== null && room.timer_seconds !== 0 && elapsedMs >= r1Schedule.soldOutMs)
      ? 'sold_out'
      : r1ArrivedByData || (r1Schedule !== null && room.timer_seconds !== 0 && elapsedMs >= r1Schedule.arrivalMs)
        ? 'arrived'
        : 'soon'
  const stockLabel =
    r1Stock === 'arrived' ? lesson.ui.inStock : r1Stock === 'sold_out' ? lesson.ui.soldOut : lesson.ui.comingSoon
  const stockHint =
    r1Stock === 'arrived' ? t('r1_stock_arrived') : r1Stock === 'sold_out' ? t('r1_stock_sold_out') : t('r1_stock_soon')

  return (
    <div className="split results-split host-r1-split">
      <RetroStage kicker={t('game_kicker')} title={info.name} showHorizon className="host-round-stage">
        <p className="lead host-round-intro">{info.instructions}</p>
        <VillageOverviewCanvas />
        {waiting && <p className="answer-key host-wait-note">{t('r1_wait_note')}</p>}
        {!waiting && (
          <div className="store-status retro-status-note">
            <p className="hint">{t('r1_secret_note')}</p>
          </div>
        )}
      </RetroStage>
      <RetroStage kicker={lesson.ui.liveKicker} title={t('recorded_purchases')} className="center host-round-counter">
        <div className="host-counter-scene" aria-hidden="true">
          <PixelSprite
            art={r1Stock === 'arrived' ? STORE_OPEN : STORE_FRONT}
            palette={SPRITE_PALETTE}
            scale={3}
            title=""
          />
          <PixelSprite art={NEBULA} palette={SPRITE_PALETTE} scale={3} title="" />
        </div>
        <div className={`r1-stock-box r1-stock-${r1Stock}`} role="status" aria-live="polite">
          <small>{t('nebula_stock')}</small>
          <strong className="r1-stock-badge">{stockLabel}</strong>
        </div>
        <Counter done={r1BoughtCount} total={players.length} label={t('bought_label')} />
        {r1SoldOutCount > 0 && (
          <p className="hint r1-soldout-count">
            {t('arrived_late_sold_out')} <b>{r1SoldOutCount}</b>
          </p>
        )}
        <p className="hint host-counter-hint">{stockHint}</p>
      </RetroStage>
    </div>
  )
}

function HostR1Result({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation('host')
  const entries = namedSubs(ctx.subs, 'r1', ctx.names)
  const s = summarizeR1(entries)
  const tradeoff = analyzeR1Tradeoff(entries)
  return (
    <RetroStage kicker={t('phases:r1')} title={t('r1_result_title')} className="result-sheet r1-result-sheet">
      <div className="cards2 stat-grid result-stats-grow">
        <article className="stat-card retro-stat-card">
          <small>{t('panels:wasted_visits_avg')}</small>
          <p className="big-number">{formatAvg(s.meanVisits)}</p>
          <p className="hint">
            {t('panels:max_colon')} {s.maxVisits ?? '—'} · {t('panels:class_total_colon')} {s.totalVisits}
          </p>
        </article>
        <article className="stat-card retro-stat-card">
          <small>{t('panels:avg_time_to_buy')}</small>
          <p className="big-number">{formatDelay(s.meanDelayMs)}</p>
          <R1OutcomeItems
            boughtCount={s.boughtCount}
            total={s.total}
            sold_out={s.lateCount}
            notBoughtCount={s.notBoughtCount}
          />
        </article>
      </div>
      <div className="result-insight-row result-insight-grow r1-insight-row">
        <div className="tradeoff-card retro-tradeoff-card">
          <small className="tradeoff-kicker">{t('panels:tradeoff_kicker')}</small>
          {tradeoff.hasData && (
            <div className="tradeoff-pills">
              <span>
                <b>{t('panels:more_visits_colon')}</b> {formatAvg(tradeoff.moreVisits.meanVisits)}{' '}
                {t('panels:visits_arrow')} {formatDelay(tradeoff.moreVisits.meanDelayMs)}
              </span>
              <span>
                <b>{t('panels:fewer_visits_colon')}</b> {formatAvg(tradeoff.fewerVisits.meanVisits)}{' '}
                {t('panels:visits_arrow')} {formatDelay(tradeoff.fewerVisits.meanDelayMs)}
              </span>
            </div>
          )}
          <p className="tradeoff-text">{tradeoff.summary}</p>
        </div>
        <RgFigure
          src="/img/refactoring-guru/problema-visitar-loja.png"
          alt={t('panels:fig_r1_alt')}
          caption={t('panels:fig_r1_caption')}
          className="rg-card-thumb rg-card-thumb-lg"
        />
      </div>
      <RgCredit compact />
    </RetroStage>
  )
}

function HostR2Result({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation('host')
  const s1 = summarizeR1(namedSubs(ctx.subs, 'r1', ctx.names))
  const s2 = summarizeR2(namedSubs(ctx.subs, 'r2', ctx.names))
  return (
    <RetroStage kicker={t('phases:r2')} title={t('r2_result_title')} className="result-sheet r2-result-sheet">
      <div className="cards2 stat-grid">
        <article className="stat-card retro-stat-card">
          <small>{t('panels:useless_alerts_avg')}</small>
          <p className="big-number">{formatAvg(s2.meanWasted)}</p>
          <p className="hint">
            {t('panels:class_noise_total_colon')} {s2.totalWasted}
          </p>
        </article>
        <article className="stat-card retro-stat-card">
          <small>{t('panels:avg_time_to_buy_correct')}</small>
          <p className="big-number">{formatDelay(s2.meanDelayMs)}</p>
          <p className="hint">
            {t('panels:wrong_purchases_colon')} {s2.boughtWrongCount} · {t('panels:did_not_buy_colon')}{' '}
            {s2.notBoughtCount}
          </p>
        </article>
      </div>
      <div className="result-insight-row result-insight-grow r2-insight-row">
        <div className="stat-card retro-stat-card compare-card">
          <h3>{t('panels:r1_vs_r2')}</h3>
          <R1vsR2Table s1={s1} s2={s2} />
        </div>
        <RgFigure
          src="/img/refactoring-guru/problema-spam.png"
          alt={t('panels:fig_r2_alt')}
          caption={t('panels:fig_r2_caption')}
          className="rg-card-thumb rg-card-thumb-lg"
        />
      </div>
      <RgCredit compact />
    </RetroStage>
  )
}

function HostR3Result({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation('host')
  const lesson = useLesson()
  const s1 = summarizeR1(namedSubs(ctx.subs, 'r1', ctx.names))
  const s2 = summarizeR2(namedSubs(ctx.subs, 'r2', ctx.names))
  const s3 = summarizeR3(namedSubs(ctx.subs, 'r3', ctx.names))
  const votes = summarizeVotes(ctx.subs)
  const justifications = extractTextAnswers(ctx.subs, 'vote', ctx.names, 'justification')

  return (
    <RetroStage kicker={t('phases:r3')} title={t('r3_result_title')} className="r3-result-sheet result-sheet">
      <RoundCompareChart
        visits={{ r1: s1.meanVisits, r2: 0, r3: 0 }}
        wasted={{ r1: 0, r2: s2.meanWasted, r3: s3.meanWasted }}
        delayMs={{ r1: s1.meanDelayMs, r2: s2.meanDelayMs, r3: s3.meanDelayMs }}
        r2Errors={s2.boughtWrongCount}
        r3Bought={s3.boughtCount}
        r3Total={s3.total}
      />
      <div className="r3-bottom-grid">
        <div className="stat-card retro-stat-card r3-vote-card">
          <h3>{lesson.vote.question}</h3>
          <div className="r3-vote-bars">
            {votes.options.map((o) => (
              <Bar key={o.id} label={o.name} value={o.count} total={votes.total} correct={o.correct} />
            ))}
          </div>
          <p className="hint">{lesson.ui.votedOf(votes.total, ctx.players.length)}</p>
        </div>
        <div className="stat-card retro-stat-card r3-answers-card">
          <h3>{lesson.ui.classJustifications}</h3>
          <AnswersList items={justifications} />
        </div>
      </div>
    </RetroStage>
  )
}

function StationResults({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation('host')
  const lesson = useLesson()
  const { room, subs, names } = ctx
  if (room.phase === 'e1_result') {
    const s = summarizeE1(subs)
    return (
      <Sheet title={lesson.station1.title} className="e1-result-sheet result-sheet">
        <p className="answer-key">
          {s.total > 0 && (
            <b>
              {pct(s.allCorrectRatio)} {t('e1_all_correct', { count: lesson.station1.questions.length })}{' '}
            </b>
          )}
          {lesson.station1.explanation}
        </p>
        <div className="cards2 e1-bars-grid">
          {s.questions.map((q) => (
            <article key={q.id} className="stat-card e1-q-result">
              <h3>{q.label}</h3>
              <div className="e1-q-bars">
                {q.options.map((o) => (
                  <Bar key={o.id} label={o.text} value={o.count} total={s.total} correct={o.correct} />
                ))}
              </div>
            </article>
          ))}
        </div>
      </Sheet>
    )
  }

  if (room.phase === 'e2_result') {
    const s = summarizeE2(subs)
    const justifications = extractTextAnswers(subs, 'e2', names, 'justification')
    return (
      <Sheet title={lesson.station2.title} className="e2-result-sheet result-sheet">
        <E2Explanation />
        <div className="stat-card e2-group-card e2-single-chart">
          <h3>{lesson.station2.question}</h3>
          {s.options.map((o) => (
            <Bar key={o.id} label={o.name} value={o.count} total={s.total} correct={o.correct} />
          ))}
        </div>
        {justifications.length > 0 && (
          <div className="stat-card e2-answers-card">
            <h3>{lesson.ui.classJustifications}</h3>
            <AnswersList items={justifications} />
          </div>
        )}
      </Sheet>
    )
  }

  const s = summarizeE3(subs)
  const justifications = extractTextAnswers(subs, 'e3', names, 'justification')
  return (
    <Sheet title={lesson.station3.title} className="e3-result-sheet result-sheet">
      <p className="answer-key">{lesson.station3.explanation}</p>
      <div className="split e3-result-body">
        <div className="stat-card e3-bars-card">
          <h3>{lesson.ui.classChoices(s.total)}</h3>
          <div className="e3-proposals">
            {s.options.map((o) => (
              <div key={o.id} className={`e3-proposal-stat ${o.correct ? 'e3-proposal-correct' : ''}`}>
                <div className="e3-proposal-head">
                  <b>
                    {o.title}
                    {o.correct ? ' ✓' : ''}
                  </b>
                  <span className="e3-proposal-pct">{pct(o.ratio)}</span>
                </div>
                <div className="bar-track e3-bar-track">
                  <div className="bar-fill" style={{ width: `${o.ratio * 100}%` }} />
                </div>
                <small>{t('panels:votes_of_total', { n: o.count, count: s.total })}</small>
              </div>
            ))}
          </div>
        </div>
        <div className="stat-card e3-answers-card">
          <h3>{lesson.ui.classJustifications}</h3>
          <AnswersList items={justifications} />
        </div>
      </div>
    </Sheet>
  )
}

const updateFair = (code: string, fair: { id?: string | null; revealPlatform?: boolean }) =>
  setRoomData(code, { fair }).catch((e: Error) => alert(translate('host:update_gallery_err', { message: e.message })))

function FairStage({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation('host')
  const { room, subs, names } = ctx
  const finals = listPublishedOrders(subs, names)
  const focus = room.data.fair
  const revealOn = Boolean(focus?.revealPlatform)
  const sel = finals.find((s) => s.id === focus?.id)
  const fairOn = room.phase === 'fair' && !revealOn && !sel
  const subscriptions = useFairSubscriptions(room.code, fairOn || Boolean(sel))
  const events = useFairEvents(room.code, fairOn || Boolean(sel))
  const publishers = useMemo(() => publishersFromOrders(finals), [finals])

  return (
    <div className="fair fair-fair">
      <aside className="fair-list">
        <button
          type="button"
          className={`fair-reveal-btn ${revealOn ? 'active' : 'primary'}`}
          onClick={() => updateFair(room.code, { id: focus?.id ?? null, revealPlatform: !revealOn })}
        >
          {revealOn ? t('view_models') : t('reveal_observer')}
        </button>
        <h3>{t('published_models_count', { count: finals.length })}</h3>
        {finals.map((item) => {
          const active = !revealOn && item.id === focus?.id
          return (
            <button
              type="button"
              key={item.id}
              className={`fair-item ${active ? 'active' : ''}`}
              onClick={() =>
                updateFair(room.code, {
                  id: active ? null : item.id,
                  revealPlatform: false,
                })
              }
            >
              <b>{item.author}</b>
              <small>{item.order.scenario}</small>
            </button>
          )
        })}
      </aside>
      {revealOn ? (
        <PlatformReveal />
      ) : sel ? (
        <Sheet kicker={t('model_by', { author: sel.author })} title={sel.order.scenario}>
          <div className="chips fair-roles">
            <span className="chip">
              <b>{t('publisher_label')}</b> {sel.order.publisher}
            </span>
            <span className="chip">
              <b>{t('event_label')}</b> {sel.order.event}
            </span>
            <span className="chip">
              <b>{t('subscribers_label')}</b> {sel.order.subscribers.join(', ')}
            </span>
          </div>
          <Code big>{generateObserverSkeleton(sel.order)}</Code>
        </Sheet>
      ) : (
        <FairGraph publishers={publishers} subscriptions={subscriptions} events={events} />
      )}
    </div>
  )
}
