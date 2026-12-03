import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import {
  cameraOrigin,
  type Direction,
  DOOR,
  interactionDialog,
  isDoor,
  minimapCorner,
  minimapTilePx,
  nextPos,
  type Pos,
  START,
  shopIndicator,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  VILA_HEIGHT,
  VILA_WIDTH,
} from '../../lib/vila'
import { DialogBox } from './DialogBox'
import { beep, buzz, prefersReducedMotion, unlockAudio } from './fx'
import { PixelSprite } from './PixelSprite'
import { HEROI_FRAMES, HEROI_PALETTE, SHOP_ARROWS, SPRITE_PALETTE } from './sprites'
import { MAP_PIXEL_H, MAP_PIXEL_W, renderVilaCanvas, renderVilaMinimapCanvas } from './vilaTiles'

const STEP_MS = 130
const JUMP_MS = 260
const CHECK_DIALOG_MS = 1500
const NOPE_DIALOG_MS = 800
const SOLD_OUT_DIALOG_MS = 1000
const FADE_OUT_MS = 300
const FADE_IN_MS = 150

type ShopPhase = 'idle' | 'checking' | 'nope' | 'sold_out' | 'fading_out' | 'fading_in'

const KEY_TO_DIR: Readonly<Record<string, Direction>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  W: 'up',
  s: 'down',
  S: 'down',
  a: 'left',
  A: 'left',
  d: 'right',
  D: 'right',
}

const ARROW_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])

function computeTileSize(containerWidth: number, viewportHeight: number, isWide: boolean): number {
  const mapBudgetW = isWide ? Math.max(480, containerWidth - 220) : containerWidth
  if (mapBudgetW >= 720 && viewportHeight >= 760) return 48 // 3× (720×480)
  if (mapBudgetW >= 480) return 32 // 2× (480×320)
  return Math.max(16, Math.min(24, Math.floor(containerWidth / VIEW_WIDTH))) // celular 390×844 → 24px (360×240)
}

/** Mapa completo 33×22 estático para o telão durante a Rodada 1. */
export function VilaOverviewCanvas({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    if (canvasRef.current) renderVilaCanvas(canvasRef.current, { showHeroAtStart: true })
  }, [])
  return (
    <div className={`vila-overview-wrap ${className}`.trim()}>
      <canvas
        ref={canvasRef}
        width={MAP_PIXEL_W}
        height={MAP_PIXEL_H}
        className="vila-overview-canvas"
        role="img"
        aria-label="Mapa da vila da Rodada 1: da casa do jogador no alto à esquerda até a loja no canto inferior direito"
      />
    </div>
  )
}

export type DoorEnterResult = {
  status: 'early' | 'arrived' | 'sold_out'
  atrasoMs: number | null
}

export function VilaGame({
  active,
  waiting,
  paused,
  locked,
  visitas,
  onDoorEnter,
  onVisitMissed,
  onPurchase,
  onSoldOut,
}: {
  active: boolean
  waiting: boolean
  paused: boolean
  locked: boolean
  visitas: number
  /** Chamado no instante exato em que o jogador entra na porta D (antes do diálogo de 1,5 s). */
  onDoorEnter: () => DoorEnterResult
  /** Chamado após 1,5 s quando o Nébula ainda não chegou. */
  onVisitMissed: () => void
  /** Chamado após 1,5 s quando o Nébula já chegou. */
  onPurchase: (atrasoMs: number) => void
  /** Chamado após o diálogo "Esgotado! Você chegou tarde." quando o estoque já acabou. */
  onSoldOut: () => void
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null)

  const [tileSize, setTileSize] = useState<number>(() =>
    typeof window === 'undefined'
      ? 24
      : computeTileSize(Math.min(window.innerWidth - 28, 920), window.innerHeight, window.innerWidth >= 820),
  )

  const [pos, setPos] = useState<Pos>(START)
  const [facing, setFacing] = useState<Direction>('down')
  const [walkFrame, setWalkFrame] = useState<0 | 1>(0)
  const [moveMs, setMoveMs] = useState(0)
  const [jumpSeq, setJumpSeq] = useState(0)
  const [jumping, setJumping] = useState(false)
  const [shopPhase, setShopPhase] = useState<ShopPhase>('idle')
  const [signDialog, setSignDialog] = useState<{ speaker: string; text: string; key: string } | null>(null)
  const [pressedDir, setPressedDir] = useState<Direction | null>(null)

  // Refs mutáveis para o loop de movimento sem recriar listeners
  const posRef = useRef<Pos>(START)
  const activeRef = useRef(active)
  activeRef.current = active
  const shopPhaseRef = useRef<ShopPhase>('idle')
  shopPhaseRef.current = shopPhase
  const heldDirsRef = useRef<Direction[]>([])
  const steppingRef = useRef(false)
  const stepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const shopTimersRef = useRef<ReturnType<typeof setTimeout>[]>([])
  const npcTalkCountRef = useRef(0)
  const lastBumpedKeyRef = useRef<string | null>(null)

  const onDoorEnterRef = useRef(onDoorEnter)
  onDoorEnterRef.current = onDoorEnter
  const onVisitMissedRef = useRef(onVisitMissed)
  onVisitMissedRef.current = onVisitMissed
  const onPurchaseRef = useRef(onPurchase)
  onPurchaseRef.current = onPurchase
  const onSoldOutRef = useRef(onSoldOut)
  onSoldOutRef.current = onSoldOut

  // Renderiza o mapa estático e o mini-mapa UMA única vez
  useEffect(() => {
    if (canvasRef.current) renderVilaCanvas(canvasRef.current)
    if (minimapCanvasRef.current) renderVilaMinimapCanvas(minimapCanvasRef.current)
  }, [])

  // Mede largura disponível e recalcula escala da viewport (24px celular; 2× ou 3× desktop)
  useLayoutEffect(() => {
    const update = () => {
      const w = wrapRef.current?.clientWidth || Math.min(window.innerWidth - 28, 920)
      setTileSize(computeTileSize(w, window.innerHeight, window.innerWidth >= 820))
    }
    update()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    if (ro && wrapRef.current) ro.observe(wrapRef.current)
    window.addEventListener('resize', update)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [])

  const clearStepTimer = useCallback(() => {
    if (stepTimerRef.current !== null) {
      clearTimeout(stepTimerRef.current)
      stepTimerRef.current = null
    }
    steppingRef.current = false
  }, [])

  const clearShopTimers = useCallback(() => {
    for (const id of shopTimersRef.current) clearTimeout(id)
    shopTimersRef.current = []
  }, [])

  // Limpa timers ao desmontar
  useEffect(() => {
    return () => {
      clearStepTimer()
      clearShopTimers()
    }
  }, [clearStepTimer, clearShopTimers])

  // Pausa / fim de tempo congela movimento e solta teclas presas
  useEffect(() => {
    if (!active) {
      heldDirsRef.current = []
      setPressedDir(null)
    }
  }, [active])

  const startDoorSequence = useCallback(() => {
    heldDirsRef.current = []
    setPressedDir(null)
    clearStepTimer()
    clearShopTimers()
    setSignDialog(null)
    setJumping(false)

    const { status, atrasoMs } = onDoorEnterRef.current()
    shopPhaseRef.current = 'checking'
    setShopPhase('checking')

    const t1 = setTimeout(() => {
      if (status === 'arrived' && atrasoMs !== null) {
        onPurchaseRef.current(atrasoMs)
        return
      }
      if (status === 'sold_out') {
        beep('nope')
        buzz([60, 40, 60])
        shopPhaseRef.current = 'sold_out'
        setShopPhase('sold_out')

        const tSold = setTimeout(() => {
          onSoldOutRef.current()
        }, SOLD_OUT_DIALOG_MS)
        shopTimersRef.current.push(tSold)
        return
      }
      onVisitMissedRef.current()
      beep('nope')
      shopPhaseRef.current = 'nope'
      setShopPhase('nope')

      const t2 = setTimeout(() => {
        if (prefersReducedMotion()) {
          posRef.current = START
          setMoveMs(0)
          setPos(START)
          setFacing('down')
          setWalkFrame(0)
          shopPhaseRef.current = 'idle'
          setShopPhase('idle')
          return
        }

        shopPhaseRef.current = 'fading_out'
        setShopPhase('fading_out')

        const t3 = setTimeout(() => {
          posRef.current = START
          setMoveMs(0)
          setPos(START)
          setFacing('down')
          setWalkFrame(0)
          shopPhaseRef.current = 'fading_in'
          setShopPhase('fading_in')

          const t4 = setTimeout(() => {
            shopPhaseRef.current = 'idle'
            setShopPhase('idle')
          }, FADE_IN_MS)
          shopTimersRef.current.push(t4)
        }, FADE_OUT_MS)
        shopTimersRef.current.push(t3)
      }, NOPE_DIALOG_MS)
      shopTimersRef.current.push(t2)
    }, CHECK_DIALOG_MS)
    shopTimersRef.current.push(t1)
  }, [clearShopTimers, clearStepTimer])

  const executeStep = useCallback(() => {
    if (!activeRef.current || shopPhaseRef.current !== 'idle') {
      steppingRef.current = false
      return
    }
    const stack = heldDirsRef.current
    const dir = stack[stack.length - 1]
    if (!dir) {
      steppingRef.current = false
      return
    }

    setFacing(dir)
    const result = nextPos(posRef.current, dir)

    if (!result.moved) {
      if (result.bumpedPos) {
        const bKey = `${result.bumpedPos.x},${result.bumpedPos.y}`
        if (bKey !== lastBumpedKeyRef.current) {
          lastBumpedKeyRef.current = bKey
          const talkIdx = result.bumpedTile === 'n' ? npcTalkCountRef.current++ : 0
          const dlg = interactionDialog(result.bumpedPos, talkIdx)
          if (dlg) setSignDialog({ ...dlg, key: `${bKey}:${talkIdx}` })
        }
      }
      steppingRef.current = true
      stepTimerRef.current = setTimeout(() => {
        stepTimerRef.current = null
        steppingRef.current = false
        if (activeRef.current && shopPhaseRef.current === 'idle' && heldDirsRef.current.length > 0) {
          executeStep()
        }
      }, STEP_MS)
      return
    }

    lastBumpedKeyRef.current = null
    setSignDialog(null)
    posRef.current = result.pos
    const dur = result.jumped ? JUMP_MS : STEP_MS
    const reduced = prefersReducedMotion()
    setMoveMs(reduced ? 0 : dur)
    setPos(result.pos)
    setWalkFrame((f) => (f === 0 ? 1 : 0))
    if (result.jumped && !reduced) {
      setJumping(true)
      setJumpSeq((s) => s + 1)
    } else {
      setJumping(false)
    }

    steppingRef.current = true
    stepTimerRef.current = setTimeout(() => {
      stepTimerRef.current = null
      steppingRef.current = false
      setJumping(false)
      if (isDoor(result.pos)) {
        startDoorSequence()
        return
      }
      if (activeRef.current && shopPhaseRef.current === 'idle' && heldDirsRef.current.length > 0) {
        executeStep()
      }
    }, dur)
  }, [startDoorSequence])

  const pushDir = useCallback(
    (dir: Direction) => {
      if (!activeRef.current || shopPhaseRef.current !== 'idle') return
      unlockAudio()
      const next = heldDirsRef.current.filter((d) => d !== dir)
      next.push(dir)
      heldDirsRef.current = next
      setPressedDir(dir)
      if (!steppingRef.current) executeStep()
    },
    [executeStep],
  )

  const releaseDir = useCallback((dir: Direction) => {
    const next = heldDirsRef.current.filter((d) => d !== dir)
    heldDirsRef.current = next
    setPressedDir(next[next.length - 1] ?? null)
    if (next.length === 0) lastBumpedKeyRef.current = null
  }, [])

  // Controles de teclado: setas + WASD; preventDefault sempre nas setas durante a rodada 1
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable]')) return
      if (ARROW_KEYS.has(e.key)) e.preventDefault()
      const dir = KEY_TO_DIR[e.key]
      if (!dir) return
      if (!activeRef.current || shopPhaseRef.current !== 'idle') return
      if (e.repeat && heldDirsRef.current.includes(dir)) return
      pushDir(dir)
    }
    const onKeyUp = (e: KeyboardEvent) => {
      const dir = KEY_TO_DIR[e.key]
      if (!dir) return
      releaseDir(dir)
    }
    const clearAll = () => {
      heldDirsRef.current = []
      setPressedDir(null)
    }
    window.addEventListener('keydown', onKeyDown, { passive: false })
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', clearAll)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', clearAll)
    }
  }, [pushDir, releaseDir])

  const cam = cameraOrigin(pos)
  const viewW = VIEW_WIDTH * tileSize
  const viewH = VIEW_HEIGHT * tileSize
  const worldW = VILA_WIDTH * tileSize
  const worldH = VILA_HEIGHT * tileSize
  const heroArt = HEROI_FRAMES[facing][walkFrame]
  const controlsDisabled = !active || shopPhase !== 'idle'

  const miniPx = minimapTilePx(tileSize)
  const miniW = VILA_WIDTH * miniPx
  const miniH = VILA_HEIGHT * miniPx
  const miniMarkerSize = Math.max(4, miniPx + 2)
  const miniCorner = minimapCorner(pos, cam, {
    cols: (miniW + 16) / tileSize + 0.5,
    rows: (miniH + 16) / tileSize + 0.5,
  })
  const indicator = shopIndicator(pos)
  const arrowScale = tileSize >= 48 ? 3 : 2

  const [liveShopText, setLiveShopText] = useState(() => indicator.ariaLabel)
  const lastLiveKeyRef = useRef(`${indicator.visible}:${indicator.direction}`)
  useEffect(() => {
    const key = `${indicator.visible}:${indicator.direction}`
    if (key !== lastLiveKeyRef.current) {
      lastLiveKeyRef.current = key
      setLiveShopText(indicator.ariaLabel)
    }
  }, [indicator.visible, indicator.direction, indicator.ariaLabel])

  const viewportStyle = {
    width: `${viewW}px`,
    height: `${viewH}px`,
    '--vila-mini-clear': `${miniW + 24}px`,
  } as CSSProperties

  const dpadHandlers = (dir: Direction) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.preventDefault()
      if (controlsDisabled) return
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        /* captura opcional */
      }
      pushDir(dir)
    },
    onPointerUp: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.preventDefault()
      releaseDir(dir)
    },
    onPointerCancel: () => releaseDir(dir),
    onLostPointerCapture: () => releaseDir(dir),
    onContextMenu: (e: ReactPointerEvent<HTMLButtonElement>) => e.preventDefault(),
  })

  const activeDialog =
    shopPhase === 'checking'
      ? { speaker: 'LOJA', text: 'Deixa eu ver…', key: 'shop-check' }
      : shopPhase === 'nope'
        ? { speaker: 'LOJA', text: 'Ainda não chegou!', key: `shop-nope-${visitas}` }
        : shopPhase === 'sold_out'
          ? { speaker: 'LOJA', text: 'Esgotado! Você chegou tarde.', key: 'shop-sold-out' }
          : signDialog

  const statusOverlay = waiting
    ? 'Aguarde o professor iniciar'
    : paused
      ? 'Rodada pausada'
      : locked
        ? 'Tempo esgotado'
        : null

  return (
    <div className="vila-game" ref={wrapRef}>
      <section
        className="vila-viewport"
        style={viewportStyle}
        data-pos={`${pos.x},${pos.y}`}
        data-facing={facing}
        data-shop-phase={shopPhase}
        aria-label="Mapa da vila: caminhe até a porta da loja"
      >
        <div
          className="vila-world"
          style={{
            width: `${worldW}px`,
            height: `${worldH}px`,
            transform: `translate3d(${-cam.x * tileSize}px, ${-cam.y * tileSize}px, 0)`,
            transition: moveMs > 0 ? `transform ${moveMs}ms linear` : 'none',
          }}
        >
          <canvas
            ref={canvasRef}
            width={MAP_PIXEL_W}
            height={MAP_PIXEL_H}
            className="vila-map-canvas"
            style={{ width: `${worldW}px`, height: `${worldH}px` }}
          />
          <div
            className="vila-hero-wrap"
            style={{
              width: `${tileSize}px`,
              height: `${tileSize}px`,
              transform: `translate3d(${pos.x * tileSize}px, ${pos.y * tileSize}px, 0)`,
              transition: moveMs > 0 ? `transform ${moveMs}ms linear` : 'none',
            }}
          >
            <span className="vila-hero-shadow" aria-hidden="true" />
            <span
              key={jumping ? `jump-${jumpSeq}` : 'ground'}
              className={jumping ? 'vila-hero-jumping' : 'vila-hero-body'}
            >
              <PixelSprite
                art={heroArt}
                palette={HEROI_PALETTE}
                scale={2}
                title="Jogador"
                className="vila-hero-sprite"
              />
            </span>
          </div>
        </div>

        <div
          className={`vila-minimap vila-minimap-${miniCorner}`}
          data-minimap-corner={miniCorner}
          data-minimap-scale={miniPx}
          aria-hidden="true"
        >
          <div className="vila-minimap-map" style={{ width: `${miniW}px`, height: `${miniH}px` }}>
            <canvas
              ref={minimapCanvasRef}
              width={VILA_WIDTH}
              height={VILA_HEIGHT}
              className="vila-minimap-canvas"
              style={{ width: `${miniW}px`, height: `${miniH}px` }}
            />
            <span
              className="vila-minimap-cam"
              style={{
                width: `${VIEW_WIDTH * miniPx}px`,
                height: `${VIEW_HEIGHT * miniPx}px`,
                transform: `translate3d(${cam.x * miniPx}px, ${cam.y * miniPx}px, 0)`,
                transition: moveMs > 0 ? `transform ${moveMs}ms linear` : 'none',
              }}
            />
            <span
              className="vila-minimap-door"
              style={{
                width: `${miniMarkerSize}px`,
                height: `${miniMarkerSize}px`,
                transform: `translate3d(${DOOR.x * miniPx + (miniPx - miniMarkerSize) / 2}px, ${DOOR.y * miniPx + (miniPx - miniMarkerSize) / 2}px, 0)`,
              }}
            />
            <span
              className="vila-minimap-hero"
              style={{
                width: `${miniMarkerSize}px`,
                height: `${miniMarkerSize}px`,
                transform: `translate3d(${pos.x * miniPx + (miniPx - miniMarkerSize) / 2}px, ${pos.y * miniPx + (miniPx - miniMarkerSize) / 2}px, 0)`,
                transition: moveMs > 0 ? `transform ${moveMs}ms linear` : 'none',
              }}
            />
          </div>
        </div>

        {indicator.visible && indicator.direction && (
          <div
            className={`vila-shop-arrow vila-shop-arrow-${indicator.direction.toLowerCase()}`}
            data-shop-dir={indicator.direction}
            data-shop-steps={indicator.steps}
            role="note"
            aria-label={indicator.ariaLabel}
          >
            <span className="vila-shop-arrow-glyph" aria-hidden="true">
              <PixelSprite
                art={SHOP_ARROWS[indicator.direction]}
                palette={SPRITE_PALETTE}
                scale={arrowScale}
                title=""
                className="vila-shop-arrow-sprite"
              />
            </span>
            <span className="vila-shop-arrow-text" aria-hidden="true">
              <strong className="vila-shop-arrow-label">LOJA</strong>
              <span className="vila-shop-arrow-dist">{indicator.stepsText}</span>
            </span>
          </div>
        )}

        <span className="sr-only" aria-live="polite" aria-atomic="true">
          {liveShopText}
        </span>

        {statusOverlay && shopPhase === 'idle' && (
          <div
            className={`vila-status-banner ${miniCorner === 'top-left' ? 'vila-status-banner-right' : ''}`.trim()}
            role="status"
          >
            {statusOverlay}
          </div>
        )}

        {activeDialog && (
          <div className="vila-dialog-overlay">
            <DialogBox
              key={activeDialog.key}
              speaker={activeDialog.speaker}
              text={activeDialog.text}
              speedMs={shopPhase === 'idle' ? 18 : 22}
              className="vila-dialog-box"
            />
          </div>
        )}

        <div className={`vila-fade-overlay ${shopPhase === 'fading_out' ? 'vila-fade-dark' : ''}`} aria-hidden="true" />
      </section>

      <div className="vila-controls">
        <div className="vila-hud-row">
          <p className="retro-counter-line vila-counter">Idas perdidas: {visitas}</p>
        </div>

        <fieldset className="vila-dpad" aria-label="Direcional para andar pela vila">
          <button
            type="button"
            className={`vila-dpad-btn vila-dpad-up ${pressedDir === 'up' ? 'vila-dpad-active' : ''}`}
            aria-label="Andar para cima"
            disabled={controlsDisabled}
            {...dpadHandlers('up')}
          >
            ▲
          </button>
          <button
            type="button"
            className={`vila-dpad-btn vila-dpad-left ${pressedDir === 'left' ? 'vila-dpad-active' : ''}`}
            aria-label="Andar para a esquerda"
            disabled={controlsDisabled}
            {...dpadHandlers('left')}
          >
            ◀
          </button>
          <span className="vila-dpad-center" aria-hidden="true">
            ●
          </span>
          <button
            type="button"
            className={`vila-dpad-btn vila-dpad-right ${pressedDir === 'right' ? 'vila-dpad-active' : ''}`}
            aria-label="Andar para a direita"
            disabled={controlsDisabled}
            {...dpadHandlers('right')}
          >
            ▶
          </button>
          <button
            type="button"
            className={`vila-dpad-btn vila-dpad-down ${pressedDir === 'down' ? 'vila-dpad-active' : ''}`}
            aria-label="Andar para baixo"
            disabled={controlsDisabled}
            {...dpadHandlers('down')}
          >
            ▼
          </button>
        </fieldset>
      </div>
    </div>
  )
}
