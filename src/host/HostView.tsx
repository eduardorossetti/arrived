import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { AnswersList, R1OutcomeItems, R1vsR2Table, WordCloud } from '../components/ClassPanels'
import {
  AberturaLoja,
  E2Explicacao,
  ObjetivoRevelado,
  PlatformReveal,
  RgCredit,
  RgFigure,
  StationPrompt,
  TeoriaObserver,
} from '../components/docs'
import { FeiraGraph } from '../components/Feira'
import { ClassReport } from '../components/Reports'
import { FinalPodium } from '../components/retro/FinalPodium'
import { prefersReducedMotion } from '../components/retro/fx'
import { PixelSprite } from '../components/retro/PixelSprite'
import { RetroStage } from '../components/retro/RetroStage'
import { RoundCompareChart } from '../components/retro/RoundCompareChart'
import {
  ENVELOPE_8X6,
  ENVELOPE_PALETTE,
  LOJA,
  LOJA_ABERTA,
  NEBULA,
  SINO_A,
  SPRITE_PALETTE,
} from '../components/retro/sprites'
import { VilaOverviewCanvas } from '../components/retro/VilaMap'
import { VilaSpamScene } from '../components/retro/VilaSpamScene'
import { Bar, BloomRail, Code, Counter, QR, Sheet, Timer } from '../components/ui'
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
import {
  APOIO_PROFESSOR,
  type ApoioBloco,
  AULA,
  ENCOMENDA,
  ESTACAO1,
  ESTACAO2,
  ESTACAO3,
  FALAS,
  PALAVRA,
  PALPITE,
  RODADAS,
  VOTO,
} from '../lib/content'
import { generateObserverSkeleton } from '../lib/encomenda'
import { publishersFromOrders } from '../lib/feira'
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
import { isLocalOrigin, LOCAL_ORIGIN_WARNING } from '../lib/origin'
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
  useFeiraEvents,
  useFeiraSubscriptions,
  usePlayers,
  useRemaining,
  useRoom,
  useSession,
  useSubmissions,
} from '../lib/room'
import { computeR2SceneState, computeR3SceneState } from '../lib/vilaR2'

type Ctx = {
  room: Room
  players: Player[]
  subs: Submission[]
  names: Map<string, string>
  synced: boolean
  paused: boolean
  waiting: boolean
}

function TeacherCrib({ blocos }: { blocos: ApoioBloco[] }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    setI(0)
  }, [blocos])
  const atual = blocos[Math.min(i, blocos.length - 1)]
  if (!atual) return null
  const varios = blocos.length > 1
  return (
    <div className="teacher-crib">
      <p className="teacher-crib-kicker">Para explicar</p>
      {varios && (
        <div className="teacher-crib-tabs" role="tablist" aria-label="Exemplos para explicar">
          {blocos.map((bloco, n) => (
            <button key={bloco.titulo} type="button" role="tab" aria-selected={n === i} onClick={() => setI(n)}>
              {bloco.titulo.split(' — ')[0]}
            </button>
          ))}
        </div>
      )}
      <div className="teacher-crib-item" role={varios ? 'tabpanel' : undefined}>
        <h3>{atual.titulo}</h3>
        <p>{atual.nota}</p>
        {atual.codigo && <pre className="code teacher-crib-code">{atual.codigo}</pre>}
      </div>
    </div>
  )
}

/**
 * O professor usa duas janelas: o telão (`/host/CODE`, compartilhado no Meet, só o palco) e o painel
 * (`/host/CODE/controle`, com as falas e os botões), para que as falas nunca apareçam para a turma.
 * As setas e o passador (PageUp/PageDown) trocam de fase nas duas.
 */
export function HostView({ mode = 'telao' }: { mode?: 'telao' | 'controle' }) {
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

  if (error) return <div className="center-screen">Erro de conexão: {error}</div>
  if (room === 'notfound')
    return (
      <div className="center-screen">
        Sala {code} não encontrada. <Link to="/">Criar outra</Link>
      </div>
    )
  if (!room || !uid) return <div className="center-screen">Conectando…</div>
  if (room.host_id !== uid)
    return <div className="center-screen">Esta sala foi criada em outro navegador. Só quem criou pode controlá-la.</div>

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
        <span className="brand-mark">◉</span> {AULA.titulo}
      </div>
      <div className="host-phase">
        <span>
          {idx + 1}/{PHASES.length} · {phase.titulo}
        </span>
      </div>
      <Timer remaining={remaining} total={room.timer_seconds} paused={paused} waiting={waiting} />
      <div className="host-room">
        Sala <b>{code}</b> · {players.length} clientes
      </div>
    </header>
  )

  if (mode === 'telao') {
    const isFit =
      room.phase.endsWith('_resultado') ||
      room.phase === 'abertura' ||
      room.phase === 'r1' ||
      room.phase === 'r2' ||
      room.phase === 'r3' ||
      room.phase === 'diagnostico' ||
      room.phase === 'objetivo' ||
      room.phase === 'e2' ||
      room.phase === 'e3' ||
      room.phase === 'podio' ||
      (room.phase === 'mural' && Boolean(room.data.mural?.revealPlatform))
    return (
      <div className={`host host-telao ${isFit ? 'host-fit' : ''}`}>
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
            Abrir painel do professor ↗
          </button>
          <span>← → ou passador trocam de fase · P inicia/pausa o timer</span>
        </footer>
      </div>
    )
  }

  const sent = phase.step ? subs.filter((s) => s.step === phase.step).length : null
  const revealOn = Boolean(room.data.mural?.revealPlatform)
  const diagFrame: 0 | 1 = room.data.diagnosticoQuadro === 1 ? 1 : 0
  const apoio = APOIO_PROFESSOR[room.phase]
  return (
    <div className="host control-panel">
      {top}
      <section className="control-body">
        {isLocalOrigin(window.location.hostname) && (
          <p className="local-origin-warning local-origin-warning-sm" role="alert">
            {LOCAL_ORIGIN_WARNING}
          </p>
        )}
        <p className="teacher-note">
          <b>Diga:</b> {FALAS[room.phase]}
        </p>
        {apoio && <TeacherCrib blocos={apoio} />}
        {sent !== null && (
          <p>
            <b>{sent}</b> de {players.length} enviaram
          </p>
        )}
        {room.phase === 'diagnostico' && (
          <p>
            <button
              type="button"
              className={diagFrame === 0 ? 'primary' : undefined}
              disabled={busy}
              onClick={() => act(() => setRoomData(code, { ...room.data, diagnosticoQuadro: diagFrame === 0 ? 1 : 0 }))}
            >
              {diagFrame === 0 ? 'Próximo quadro (Solução) →' : '← Quadro anterior (Problema e analogia)'}
            </button>
          </p>
        )}
        {room.phase === 'mural' && (
          <p>
            <button
              type="button"
              className={revealOn ? undefined : 'primary'}
              disabled={busy}
              onClick={() =>
                act(() => setRoomData(code, { mural: { id: room.data.mural?.id ?? null, revealPlatform: !revealOn } }))
              }
            >
              {revealOn ? 'Voltar aos modelos da turma' : '✦ Revelar Observer desta aula'}
            </button>
          </p>
        )}
        <p className="control-next">A seguir: {PHASES[idx + 1]?.titulo ?? '— fim da aula —'}</p>
      </section>
      <footer className="host-controls">
        <button type="button" disabled={busy || idx === 0} onClick={() => go(PHASES[idx - 1].id)}>
          ← Anterior
        </button>
        <select
          value={room.phase}
          disabled={busy}
          onChange={(e) => go(e.target.value as PhaseId)}
          aria-label="Ir para fase"
        >
          {PHASES.map((p, i) => (
            <option key={p.id} value={p.id}>
              {i + 1}. {p.titulo}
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
              title="Atalho: tecla P"
            >
              {waiting ? '▶ Iniciar' : paused ? '▶ Retomar' : '⏸ Pausar'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => act(() => setTimer(code, (remaining ?? 0) + 15, paused, false, room))}
            >
              +15 s
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => act(() => setTimer(code, phase.timer ?? 60, true, true, room))}
            >
              Reiniciar timer
            </button>
            <button type="button" disabled={busy} onClick={() => act(() => setTimer(code, 0, false, false, room))}>
              Encerrar tempo
            </button>
          </>
        )}
        <button
          type="button"
          className="primary"
          disabled={busy || idx === PHASES.length - 1}
          onClick={() => go(PHASES[idx + 1].id)}
        >
          Próxima →
        </button>
      </footer>
    </div>
  )
}

function Stage({ ctx }: { ctx: Ctx }) {
  const { room, players, subs, names } = ctx
  const total = players.length
  const count = (step: string) => subs.filter((s) => s.step === step).length
  const studentUrl = `${window.location.origin}/s/${room.code}`

  switch (room.phase) {
    case 'abertura':
      return (
        <div className="split results-split abertura-split">
          <AberturaLoja />
          <RetroStage kicker="Entrem na loja" title="Escaneie ou abra o link" className="join-panel retro-join-panel">
            {isLocalOrigin(window.location.hostname) && (
              <p className="local-origin-warning" role="alert">
                {LOCAL_ORIGIN_WARNING}
              </p>
            )}
            <QR value={studentUrl} size={220} />
            <p className="join-url">{studentUrl.replace(/^https?:\/\//, '')}</p>
            <Counter done={total} total={total} label="clientes na loja" />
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
    case 'palavra': {
      const words = countWords(subs.filter((s) => s.step === 'palavra').map((s) => payloadString(s.payload, 'texto')))
      return (
        <Sheet title={PALAVRA.titulo}>
          <Counter done={count('palavra')} total={total} />
          <WordCloud words={words} />
          <p>{PALAVRA.devolutiva}</p>
        </Sheet>
      )
    }
    case 'r1':
    case 'r2':
    case 'r3':
      return <HostRoundStage ctx={ctx} roundId={room.phase} />
    case 'r1_resultado':
      return <HostR1Result ctx={ctx} />
    case 'r2_resultado':
      return <HostR2Result ctx={ctx} />
    case 'r3_resultado':
      return <HostR3Result ctx={ctx} />
    case 'diagnostico': {
      const diagFrame: 0 | 1 = room.data.diagnosticoQuadro === 1 ? 1 : 0
      const toggleDiagFrame = () => {
        void setRoomData(room.code, { ...room.data, diagnosticoQuadro: diagFrame === 0 ? 1 : 0 }).catch((e: Error) =>
          alert(`Não foi possível trocar o quadro: ${e.message}`),
        )
      }
      return <TeoriaObserver mode="host" frame={diagFrame} onToggleFrame={toggleDiagFrame} />
    }
    case 'palpite':
    case 'objetivo':
      return (
        <div className={`split ${room.phase === 'objetivo' ? 'results-split' : ''}`.trim()}>
          <Sheet
            kicker="Palpites da turma"
            title={PALPITE.titulo}
            className={room.phase === 'objetivo' ? 'result-sheet' : ''}
          >
            <Counter done={count('palpite')} total={total} />
            <AnswersList items={extractTextAnswers(subs, 'palpite', names, 'texto')} />
          </Sheet>
          {room.phase === 'objetivo' ? (
            <ObjetivoRevelado />
          ) : (
            <Sheet kicker="Objetivo" className="center objective-pending">
              <p className="lead">O objetivo desta aula aparece aqui depois dos palpites.</p>
            </Sheet>
          )}
        </div>
      )
    case 'e1':
    case 'e2':
    case 'e3': {
      const station = { e1: ESTACAO1, e2: ESTACAO2, e3: ESTACAO3 }[room.phase]
      return (
        <Sheet title={station.titulo} className={room.phase === 'e3' ? 'e3-host-sheet result-sheet' : ''}>
          <Counter done={count(room.phase)} total={total} />
          <StationPrompt id={room.phase} host />
        </Sheet>
      )
    }
    case 'e1_resultado':
    case 'e2_resultado':
    case 'e3_resultado':
      return <StationResults ctx={ctx} />
    case 'encomenda': {
      const orders = subs.filter((s) => s.step === 'encomenda')
      const exampleCode = generateObserverSkeleton({
        cenario: 'Loja avisa quando o Nébula chega',
        publicadora: 'Loja',
        evento: 'chegou',
        assinantes: ['ClienteApp', 'ClienteEmail'],
      })
      return (
        <div className="split">
          <Sheet title={ENCOMENDA.titulo}>
            <p className="lead">{ENCOMENDA.enunciado}</p>
            <p className="hint">Exemplo do esqueleto gerado:</p>
            <Code>{exampleCode}</Code>
          </Sheet>
          <Sheet title="Modelos publicados">
            <Counter done={orders.length} total={total} label="publicaram" />
            <ul className="published-list" aria-live="polite">
              {orders.map((s) => {
                const o = orderPayload(s.payload)
                return (
                  <li key={s.id}>
                    <b>{names.get(s.user_id) ?? 'Cliente'}</b>
                    <span>{o.cenario}</span>
                  </li>
                )
              })}
            </ul>
            {orders.length === 0 && <p className="hint">Os cenários da turma aparecem aqui ao vivo.</p>}
          </Sheet>
        </div>
      )
    }
    case 'mural':
      return <Mural ctx={ctx} />
    case 'podio':
      return <FinalPodium entries={scoreLesson(subs, names)} />
    case 'relatorio':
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
  const { room, players, subs, synced, paused, waiting } = ctx
  const info = RODADAS.find((r) => r.id === roundId)!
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
    const r2BoughtCount = roundSubs.filter((s) => round2(s.payload).comprou).length
    const r2State = computeR2SceneState(r2Schedule, elapsedMs, {
      waiting,
      reducedMotion: prefersReducedMotion(),
    })

    return (
      <div className="split results-split host-r2-split">
        <RetroStage kicker="Jogo · Chegou?" title={info.nome} showHorizon className="host-round-stage host-r2-stage">
          <p className="lead host-round-intro host-r2-intro">
            A loja envia uma carta para todas as casas a cada produto que chega.
          </p>
          <VilaSpamScene
            schedule={r2Schedule}
            elapsedMs={elapsedMs}
            getElapsedMs={liveElapsedMs}
            waiting={waiting}
            paused={paused && !waiting}
            variant="host"
          />
        </RetroStage>
        <RetroStage kicker="Ao vivo" title="Enviando spam" className="center host-round-counter host-r2-counter">
          <div className="host-counter-scene" aria-hidden="true">
            <PixelSprite art={LOJA} palette={SPRITE_PALETTE} scale={3} title="" />
            <PixelSprite art={ENVELOPE_8X6} palette={ENVELOPE_PALETTE} scale={4} title="" />
            <PixelSprite art={NEBULA} palette={SPRITE_PALETTE} scale={3} title="" />
          </div>
          <div className="host-r2-stats">
            <div className="stat-card retro-stat-card host-r2-stat">
              <small>Na vila</small>
              <p className="host-r2-stat-val">
                Cartas enviadas: <b>{r2State.sentCount}</b> de {r2State.totalCount}
              </p>
            </div>
            <div className="stat-card retro-stat-card host-r2-stat">
              <small>Na turma</small>
              <p className="host-r2-stat-val">
                Compraram: <b>{r2BoughtCount}</b> de {players.length}
              </p>
            </div>
          </div>
          <p className="hint host-counter-hint">
            {waiting
              ? 'Aperte ▶ Iniciar para a loja começar a enviar cartas para toda a vila.'
              : 'Cada produto que chega dispara envelopes para todas as casas — até para quem não quer.'}
          </p>
        </RetroStage>
      </div>
    )
  }

  if (roundId === 'r3' && r3Schedule) {
    const r3BoughtCount = roundSubs.filter((s) => {
      const d = round3(s.payload)
      return d.assinou === TARGET_PRODUCT_ID && d.atraso_ms !== null
    }).length
    const r3State = computeR3SceneState(r3Schedule, elapsedMs, {
      waiting,
      reducedMotion: prefersReducedMotion(),
      playerSub: { id: TARGET_PRODUCT_ID, atMs: 0 },
      showPlayerBubble: true,
    })

    return (
      <div className="split results-split host-r2-split">
        <RetroStage kicker="Jogo · Chegou?" title={info.nome} showHorizon className="host-round-stage host-r2-stage">
          <p className="lead host-round-intro host-r2-intro">
            Cada casa assinou um produto: a loja envia um único envelope só para quem assinou.
          </p>
          <VilaSpamScene
            schedule={r3Schedule}
            elapsedMs={elapsedMs}
            getElapsedMs={liveElapsedMs}
            waiting={waiting}
            paused={paused && !waiting}
            playerSub={{ id: TARGET_PRODUCT_ID, atMs: 0 }}
            variant="host"
          />
        </RetroStage>
        <RetroStage kicker="Ao vivo" title="Notificação dirigida" className="center host-round-counter host-r2-counter">
          <div className="host-counter-scene" aria-hidden="true">
            <PixelSprite art={LOJA} palette={SPRITE_PALETTE} scale={3} title="" />
            <PixelSprite art={SINO_A} palette={SPRITE_PALETTE} scale={3} title="" />
            <PixelSprite art={NEBULA} palette={SPRITE_PALETTE} scale={3} title="" />
          </div>
          <div className="host-r2-stats">
            <div className="stat-card retro-stat-card host-r2-stat">
              <small>Na vila</small>
              <p className="host-r2-stat-val">
                Avisos enviados: <b>{r3State.notifiedCount}</b>
              </p>
            </div>
            <div className="stat-card retro-stat-card host-r2-stat">
              <small>Na turma</small>
              <p className="host-r2-stat-val">
                Compraram: <b>{r3BoughtCount}</b> de {players.length}
              </p>
            </div>
          </div>
          <p className="hint host-counter-hint">
            {waiting
              ? 'Os alunos já podem assinar no celular. Aperte ▶ Iniciar para começar as chegadas na vila.'
              : 'Cada chegada dispara 1 envelope só para o assinante daquele produto — sem spam e sem "QUE?!".'}
          </p>
        </RetroStage>
      </div>
    )
  }

  const r1BoughtCount = roundSubs.filter((s) => round1(s.payload).atraso_ms !== null).length
  const r1SoldOutCount = roundSubs.filter((s) => {
    const d = round1(s.payload)
    return d.atraso_ms === null && d.esgotado
  }).length
  const r1SoldOutByData = typeof room.data.esgotaAlvoMs?.r1 === 'number' && room.data.esgotaAlvoMs.r1 <= 0
  const r1ArrivedByData = typeof room.data.chegadaAlvoMs?.r1 === 'number' && room.data.chegadaAlvoMs.r1 <= 0
  const r1Stock: 'soon' | 'arrived' | 'sold_out' = waiting
    ? 'soon'
    : r1SoldOutByData || (r1Schedule !== null && room.timer_seconds !== 0 && elapsedMs >= r1Schedule.soldOutMs)
      ? 'sold_out'
      : r1ArrivedByData || (r1Schedule !== null && room.timer_seconds !== 0 && elapsedMs >= r1Schedule.arrivalMs)
        ? 'arrived'
        : 'soon'
  const stockLabel = r1Stock === 'arrived' ? 'Chegou!' : r1Stock === 'sold_out' ? 'Esgotado' : 'Em breve'
  const stockHint =
    r1Stock === 'arrived'
      ? 'O Console Nébula está na loja — corram para comprar antes que acabe!'
      : r1Stock === 'sold_out'
        ? 'Acabou o estoque do Nébula! Quem chegar agora encontra a loja esgotada.'
        : 'Cada ida à loja antes da chegada conta como visita perdida.'

  return (
    <div className="split results-split host-r1-split">
      <RetroStage kicker="Jogo · Chegou?" title={info.nome} showHorizon className="host-round-stage">
        <p className="lead host-round-intro">{info.instrucao}</p>
        <VilaOverviewCanvas />
        {waiting && <p className="answer-key host-wait-note">Aguardando o professor apertar ▶ Iniciar.</p>}
        {!waiting && (
          <div className="store-status retro-status-note">
            <p className="hint">
              O instante de chegada do Nébula é secreto nesta rodada — andem até a loja para conferir!
            </p>
          </div>
        )}
      </RetroStage>
      <RetroStage kicker="Ao vivo" title="Compras registradas" className="center host-round-counter">
        <div className="host-counter-scene" aria-hidden="true">
          <PixelSprite art={r1Stock === 'arrived' ? LOJA_ABERTA : LOJA} palette={SPRITE_PALETTE} scale={3} title="" />
          <PixelSprite art={NEBULA} palette={SPRITE_PALETTE} scale={3} title="" />
        </div>
        <div className={`r1-stock-box r1-stock-${r1Stock}`} role="status" aria-live="polite">
          <small>Estoque do Nébula</small>
          <strong className="r1-stock-badge">{stockLabel}</strong>
        </div>
        <Counter done={r1BoughtCount} total={players.length} label="compraram" />
        {r1SoldOutCount > 0 && (
          <p className="hint r1-soldout-count">
            Chegaram tarde (esgotado): <b>{r1SoldOutCount}</b>
          </p>
        )}
        <p className="hint host-counter-hint">{stockHint}</p>
      </RetroStage>
    </div>
  )
}

function HostR1Result({ ctx }: { ctx: Ctx }) {
  const entries = namedSubs(ctx.subs, 'r1', ctx.names)
  const s = summarizeR1(entries)
  const tradeoff = analyzeR1Tradeoff(entries)
  return (
    <RetroStage
      kicker="Rodada 1 — Ir à loja"
      title="RODADA 1 · CUSTO DE PERGUNTAR"
      className="result-sheet r1-result-sheet"
    >
      <div className="cards2 stat-grid result-stats-grow">
        <article className="stat-card retro-stat-card">
          <small>Visitas perdidas (média)</small>
          <p className="big-number">{formatAvg(s.mediaVisitas)}</p>
          <p className="hint">
            Máximo: {s.maxVisitas ?? '—'} · Total na turma: {s.totalVisitas}
          </p>
        </article>
        <article className="stat-card retro-stat-card">
          <small>Tempo médio até comprar</small>
          <p className="big-number">{formatDelay(s.mediaAtrasoMs)}</p>
          <R1OutcomeItems
            compraram={s.compraram}
            total={s.total}
            esgotado={s.chegaramTarde}
            naoCompraram={s.naoCompraram}
          />
        </article>
      </div>
      <div className="result-insight-row result-insight-grow r1-insight-row">
        <div className="tradeoff-card retro-tradeoff-card">
          <small className="tradeoff-kicker">Visitando a loja · Trade-off</small>
          {tradeoff.hasData && (
            <div className="tradeoff-pills">
              <span>
                <b>Mais visitas:</b> {formatAvg(tradeoff.maisVisitas.mediaVisitas)} visitas →{' '}
                {formatDelay(tradeoff.maisVisitas.mediaAtrasoMs)}
              </span>
              <span>
                <b>Menos visitas:</b> {formatAvg(tradeoff.menosVisitas.mediaVisitas)} visitas →{' '}
                {formatDelay(tradeoff.menosVisitas.mediaAtrasoMs)}
              </span>
            </div>
          )}
          <p className="tradeoff-text">{tradeoff.summary}</p>
        </div>
        <RgFigure
          src="/img/refactoring-guru/problema-visitar-loja.png"
          alt="Ilustração do cliente indo e voltando à loja várias vezes"
          caption="Visitando a loja"
          className="rg-card-thumb rg-card-thumb-lg"
        />
      </div>
      <RgCredit compact />
    </RetroStage>
  )
}

function HostR2Result({ ctx }: { ctx: Ctx }) {
  const s1 = summarizeR1(namedSubs(ctx.subs, 'r1', ctx.names))
  const s2 = summarizeR2(namedSubs(ctx.subs, 'r2', ctx.names))
  return (
    <RetroStage
      kicker="Rodada 2 — A loja avisa todo mundo"
      title="RODADA 2 · O PREÇO DO SPAM"
      className="result-sheet r2-result-sheet"
    >
      <div className="cards2 stat-grid">
        <article className="stat-card retro-stat-card">
          <small>Avisos inúteis (média)</small>
          <p className="big-number">{formatAvg(s2.mediaInuteis)}</p>
          <p className="hint">Total de ruído na turma: {s2.totalInuteis}</p>
        </article>
        <article className="stat-card retro-stat-card">
          <small>Tempo médio até comprar (compras certas)</small>
          <p className="big-number">{formatDelay(s2.mediaAtrasoMs)}</p>
          <p className="hint">
            Compraram errado: {s2.compraramErrado} · Não compraram: {s2.naoCompraram}
          </p>
        </article>
      </div>
      <div className="result-insight-row result-insight-grow r2-insight-row">
        <div className="stat-card retro-stat-card compare-card">
          <h3>Rodada 1 vs Rodada 2</h3>
          <R1vsR2Table s1={s1} s2={s2} />
        </div>
        <RgFigure
          src="/img/refactoring-guru/problema-spam.png"
          alt="Ilustração da loja enviando avisos para todas as casas"
          caption="Enviando spam"
          className="rg-card-thumb rg-card-thumb-lg"
        />
      </div>
      <RgCredit compact />
    </RetroStage>
  )
}

function HostR3Result({ ctx }: { ctx: Ctx }) {
  const s1 = summarizeR1(namedSubs(ctx.subs, 'r1', ctx.names))
  const s2 = summarizeR2(namedSubs(ctx.subs, 'r2', ctx.names))
  const s3 = summarizeR3(namedSubs(ctx.subs, 'r3', ctx.names))
  const votes = summarizeVotes(ctx.subs)
  const justifications = extractTextAnswers(ctx.subs, 'voto', ctx.names, 'justificativa')

  return (
    <RetroStage
      kicker="Rodada 3 — Assinatura"
      title="Rodada 3 · As três soluções"
      className="r3-result-sheet result-sheet"
    >
      <RoundCompareChart
        visitas={{ r1: s1.mediaVisitas, r2: 0, r3: 0 }}
        inuteis={{ r1: 0, r2: s2.mediaInuteis, r3: s3.mediaInuteis }}
        atrasoMs={{ r1: s1.mediaAtrasoMs, r2: s2.mediaAtrasoMs, r3: s3.mediaAtrasoMs }}
        r2Errors={s2.compraramErrado}
        r3Bought={s3.compraram}
        r3Total={s3.total}
      />
      <div className="r3-bottom-grid">
        <div className="stat-card retro-stat-card r3-vote-card">
          <h3>{VOTO.pergunta}</h3>
          <div className="r3-vote-bars">
            {votes.options.map((o) => (
              <Bar key={o.id} label={o.nome} value={o.count} total={votes.total} correct={o.correct} />
            ))}
          </div>
          <p className="hint">
            {votes.total} de {ctx.players.length} votaram no celular.
          </p>
        </div>
        <div className="stat-card retro-stat-card r3-answers-card">
          <h3>Justificativas da turma</h3>
          <AnswersList items={justifications} />
        </div>
      </div>
    </RetroStage>
  )
}

function StationResults({ ctx }: { ctx: Ctx }) {
  const { room, subs, names } = ctx
  if (room.phase === 'e1_resultado') {
    const s = summarizeE1(subs)
    return (
      <Sheet title={ESTACAO1.titulo} className="e1-result-sheet result-sheet">
        <p className="answer-key">
          {s.total > 0 && <b>{pct(s.allCorrectRatio)} acertaram todos os 4 papéis. </b>}
          {ESTACAO1.explicacao}
        </p>
        <div className="cards2 e1-bars-grid">
          {s.questions.map((q) => (
            <article key={q.id} className="stat-card e1-q-result">
              <h3>{q.rotulo}</h3>
              <div className="e1-q-bars">
                {q.options.map((o) => (
                  <Bar key={o.id} label={o.texto} value={o.count} total={s.total} correct={o.correct} />
                ))}
              </div>
            </article>
          ))}
        </div>
      </Sheet>
    )
  }

  if (room.phase === 'e2_resultado') {
    const s = summarizeE2(subs)
    const justifications = extractTextAnswers(subs, 'e2', names, 'justificativa')
    return (
      <Sheet title={ESTACAO2.titulo} className="e2-result-sheet result-sheet">
        <E2Explicacao />
        <div className="stat-card e2-group-card e2-single-chart">
          <h3>{ESTACAO2.pergunta}</h3>
          {s.opcoes.map((o) => (
            <Bar key={o.id} label={o.nome} value={o.count} total={s.total} correct={o.correct} />
          ))}
        </div>
        {justifications.length > 0 && (
          <div className="stat-card e2-answers-card">
            <h3>Justificativas da turma</h3>
            <AnswersList items={justifications} />
          </div>
        )}
      </Sheet>
    )
  }

  const s = summarizeE3(subs)
  const justifications = extractTextAnswers(subs, 'e3', names, 'justificativa')
  return (
    <Sheet title={ESTACAO3.titulo} className="e3-result-sheet result-sheet">
      <p className="answer-key">{ESTACAO3.explicacao}</p>
      <div className="split e3-result-body">
        <div className="stat-card e3-bars-card">
          <h3>
            Escolhas da turma ({s.total} {s.total === 1 ? 'resposta' : 'respostas'})
          </h3>
          <div className="e3-proposals">
            {s.options.map((o) => (
              <div key={o.id} className={`e3-proposal-stat ${o.correct ? 'e3-proposal-correct' : ''}`}>
                <div className="e3-proposal-head">
                  <b>
                    {o.titulo}
                    {o.correct ? ' ✓' : ''}
                  </b>
                  <span className="e3-proposal-pct">{pct(o.ratio)}</span>
                </div>
                <div className="bar-track e3-bar-track">
                  <div className="bar-fill" style={{ width: `${o.ratio * 100}%` }} />
                </div>
                <small>
                  {o.count} de {s.total} {s.total === 1 ? 'voto' : 'votos'}
                </small>
              </div>
            ))}
          </div>
        </div>
        <div className="stat-card e3-answers-card">
          <h3>Justificativas da turma</h3>
          <AnswersList items={justifications} />
        </div>
      </div>
    </Sheet>
  )
}

const updateMural = (code: string, mural: { id?: string | null; revealPlatform?: boolean }) =>
  setRoomData(code, { mural }).catch((e: Error) => alert(`Não foi possível atualizar o mural: ${e.message}`))

function Mural({ ctx }: { ctx: Ctx }) {
  const { room, subs, names } = ctx
  const finals = listPublishedOrders(subs, names)
  const focus = room.data.mural
  const revealOn = Boolean(focus?.revealPlatform)
  const sel = finals.find((s) => s.id === focus?.id)
  const feiraOn = room.phase === 'mural' && !revealOn && !sel
  const subscriptions = useFeiraSubscriptions(room.code, feiraOn || Boolean(sel))
  const events = useFeiraEvents(room.code, feiraOn || Boolean(sel))
  const publishers = useMemo(() => publishersFromOrders(finals), [finals])

  return (
    <div className="mural mural-feira">
      <aside className="mural-list">
        <button
          type="button"
          className={`mural-reveal-btn ${revealOn ? 'active' : 'primary'}`}
          onClick={() => updateMural(room.code, { id: focus?.id ?? null, revealPlatform: !revealOn })}
        >
          {revealOn ? '← Ver modelos da turma' : '✦ Revelar Observer desta aula'}
        </button>
        <h3>Modelos publicados ({finals.length})</h3>
        {finals.map((item) => {
          const active = !revealOn && item.id === focus?.id
          return (
            <button
              type="button"
              key={item.id}
              className={`mural-item ${active ? 'active' : ''}`}
              onClick={() =>
                updateMural(room.code, {
                  id: active ? null : item.id,
                  revealPlatform: false,
                })
              }
            >
              <b>{item.author}</b>
              <small>{item.order.cenario}</small>
            </button>
          )
        })}
      </aside>
      {revealOn ? (
        <PlatformReveal />
      ) : sel ? (
        <Sheet kicker={`Modelo Observer de ${sel.author}`} title={sel.order.cenario}>
          <div className="chips mural-roles">
            <span className="chip">
              <b>Publicadora:</b> {sel.order.publicadora}
            </span>
            <span className="chip">
              <b>Evento:</b> {sel.order.evento}
            </span>
            <span className="chip">
              <b>Assinantes:</b> {sel.order.assinantes.join(', ')}
            </span>
          </div>
          <Code big>{generateObserverSkeleton(sel.order)}</Code>
        </Sheet>
      ) : (
        <FeiraGraph publishers={publishers} subscriptions={subscriptions} events={events} />
      )}
    </div>
  )
}
