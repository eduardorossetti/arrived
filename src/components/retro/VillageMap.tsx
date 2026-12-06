import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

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
  VILLAGE_HEIGHT,
  VILLAGE_WIDTH,
} from '../../lib/village'
import { DialogBox } from './DialogBox'
import { beep, buzz, prefersReducedMotion, unlockAudio } from './fx'
import { PixelSprite } from './PixelSprite'
import { HERO_FRAMES, HERO_PALETTE, SHOP_ARROWS, SPRITE_PALETTE } from './sprites'
import { MAP_PIXEL_H, MAP_PIXEL_W, renderVillageCanvas, renderVillageMinimapCanvas } from './villageTiles'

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
  if (mapBudgetW >= 720 && viewportHeight >= 760) return 48 // 3x (720x480)
  if (mapBudgetW >= 480) return 32 // 2x (480x320)
  return Math.max(16, Math.min(24, Math.floor(containerWidth / VIEW_WIDTH))) // mobile 390x844 -> 24px (360x240)
}

/** Static full 33x22 map for the host projector during Round 1. */
export function VillageOverviewCanvas({ className = '' }: { className?: string }) {
  const { t, i18n } = useTranslation('village')
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    if (canvasRef.current) renderVillageCanvas(canvasRef.current, { showHeroAtStart: true, locale: i18n.language })
  }, [i18n.language])
  return (
    <div className={`village-overview-wrap ${className}`.trim()}>
      <canvas
        ref={canvasRef}
        width={MAP_PIXEL_W}
        height={MAP_PIXEL_H}
        className="village-overview-canvas"
        role="img"
        aria-label={t('overview_aria')}
      />
    </div>
  )
}

export type DoorEnterResult = {
  status: 'early' | 'arrived' | 'sold_out'
  delayMs: number | null
}

export function VillageGame({
  active,
  waiting,
  paused,
  locked,
  visits,
  onDoorEnter,
  onVisitMissed,
  onPurchase,
  onSoldOut,
}: {
  active: boolean
  waiting: boolean
  paused: boolean
  locked: boolean
  visits: number
  /** Called at the exact instant the player steps into door D (before the 1.5 s dialog). */
  onDoorEnter: () => DoorEnterResult
  /** Called after 1.5 s when the Nebula has not arrived yet. */
  onVisitMissed: () => void
  /** Called after 1.5 s when the Nebula has arrived. */
  onPurchase: (delayMs: number) => void
  /** Called after the "Sold out! You arrived too late." dialog when stock is already gone. */
  onSoldOut: () => void
}) {
  const { t, i18n } = useTranslation('village')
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

  // Mutable refs for the movement loop without recreating listeners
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

  // Render static map and minimap once per locale (the store sign is localized)
  useEffect(() => {
    if (canvasRef.current) renderVillageCanvas(canvasRef.current, { locale: i18n.language })
    if (minimapCanvasRef.current) renderVillageMinimapCanvas(minimapCanvasRef.current)
  }, [i18n.language])

  // Measure available width and recompute viewport scale (24px mobile; 2x or 3x desktop)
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

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      clearStepTimer()
      clearShopTimers()
    }
  }, [clearStepTimer, clearShopTimers])

  // Pause / timeout freezes movement and releases held keys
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

    const { status, delayMs } = onDoorEnterRef.current()
    shopPhaseRef.current = 'checking'
    setShopPhase('checking')

    const t1 = setTimeout(() => {
      if (status === 'arrived' && delayMs !== null) {
        onPurchaseRef.current(delayMs)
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

  // Keyboard controls: arrow keys + WASD; always preventDefault on arrows during Round 1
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
  const worldW = VILLAGE_WIDTH * tileSize
  const worldH = VILLAGE_HEIGHT * tileSize
  const heroArt = HERO_FRAMES[facing][walkFrame]
  const controlsDisabled = !active || shopPhase !== 'idle'

  const miniPx = minimapTilePx(tileSize)
  const miniW = VILLAGE_WIDTH * miniPx
  const miniH = VILLAGE_HEIGHT * miniPx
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
    '--village-mini-clear': `${miniW + 24}px`,
  } as CSSProperties

  const dpadHandlers = (dir: Direction) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.preventDefault()
      if (controlsDisabled) return
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        /* optional pointer capture */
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
      ? { speaker: t('store_speaker'), text: t('shop_checking'), key: 'shop-check' }
      : shopPhase === 'nope'
        ? { speaker: t('store_speaker'), text: t('shop_nope'), key: `shop-nope-${visits}` }
        : shopPhase === 'sold_out'
          ? { speaker: t('store_speaker'), text: t('shop_sold_out'), key: 'shop-sold-out' }
          : signDialog

  const statusOverlay = waiting ? t('status_waiting') : paused ? t('status_paused') : locked ? t('status_locked') : null

  return (
    <div className="village-game" ref={wrapRef}>
      <section
        className="village-viewport"
        style={viewportStyle}
        data-pos={`${pos.x},${pos.y}`}
        data-facing={facing}
        data-shop-phase={shopPhase}
        aria-label={t('viewport_aria')}
      >
        <div
          className="village-world"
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
            className="village-map-canvas"
            style={{ width: `${worldW}px`, height: `${worldH}px` }}
          />
          <div
            className="village-hero-wrap"
            style={{
              width: `${tileSize}px`,
              height: `${tileSize}px`,
              transform: `translate3d(${pos.x * tileSize}px, ${pos.y * tileSize}px, 0)`,
              transition: moveMs > 0 ? `transform ${moveMs}ms linear` : 'none',
            }}
          >
            <span className="village-hero-shadow" aria-hidden="true" />
            <span
              key={jumping ? `jump-${jumpSeq}` : 'ground'}
              className={jumping ? 'village-hero-jumping' : 'village-hero-body'}
            >
              <PixelSprite
                art={heroArt}
                palette={HERO_PALETTE}
                scale={2}
                title={t('player_title')}
                className="village-hero-sprite"
              />
            </span>
          </div>
        </div>

        <div
          className={`village-minimap village-minimap-${miniCorner}`}
          data-minimap-corner={miniCorner}
          data-minimap-scale={miniPx}
          aria-hidden="true"
        >
          <div className="village-minimap-map" style={{ width: `${miniW}px`, height: `${miniH}px` }}>
            <canvas
              ref={minimapCanvasRef}
              width={VILLAGE_WIDTH}
              height={VILLAGE_HEIGHT}
              className="village-minimap-canvas"
              style={{ width: `${miniW}px`, height: `${miniH}px` }}
            />
            <span
              className="village-minimap-cam"
              style={{
                width: `${VIEW_WIDTH * miniPx}px`,
                height: `${VIEW_HEIGHT * miniPx}px`,
                transform: `translate3d(${cam.x * miniPx}px, ${cam.y * miniPx}px, 0)`,
                transition: moveMs > 0 ? `transform ${moveMs}ms linear` : 'none',
              }}
            />
            <span
              className="village-minimap-door"
              style={{
                width: `${miniMarkerSize}px`,
                height: `${miniMarkerSize}px`,
                transform: `translate3d(${DOOR.x * miniPx + (miniPx - miniMarkerSize) / 2}px, ${DOOR.y * miniPx + (miniPx - miniMarkerSize) / 2}px, 0)`,
              }}
            />
            <span
              className="village-minimap-hero"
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
            className={`village-shop-arrow village-shop-arrow-${indicator.direction.toLowerCase()}`}
            data-shop-dir={indicator.direction}
            data-shop-steps={indicator.steps}
            role="note"
            aria-label={indicator.ariaLabel}
          >
            <span className="village-shop-arrow-glyph" aria-hidden="true">
              <PixelSprite
                art={SHOP_ARROWS[indicator.direction]}
                palette={SPRITE_PALETTE}
                scale={arrowScale}
                title=""
                className="village-shop-arrow-sprite"
              />
            </span>
            <span className="village-shop-arrow-text" aria-hidden="true">
              <strong className="village-shop-arrow-label">{t('store_badge')}</strong>
              <span className="village-shop-arrow-dist">{indicator.stepsText}</span>
            </span>
          </div>
        )}

        <span className="sr-only" aria-live="polite" aria-atomic="true">
          {liveShopText}
        </span>

        {statusOverlay && shopPhase === 'idle' && (
          <div
            className={`village-status-banner ${miniCorner === 'top-left' ? 'village-status-banner-right' : ''}`.trim()}
            role="status"
          >
            {statusOverlay}
          </div>
        )}

        {activeDialog && (
          <div className="village-dialog-overlay">
            <DialogBox
              key={activeDialog.key}
              speaker={activeDialog.speaker}
              text={activeDialog.text}
              speedMs={shopPhase === 'idle' ? 18 : 22}
              className="village-dialog-box"
            />
          </div>
        )}

        <div
          className={`village-fade-overlay ${shopPhase === 'fading_out' ? 'village-fade-dark' : ''}`}
          aria-hidden="true"
        />
      </section>

      <div className="village-controls">
        <div className="village-hud-row">
          <p className="retro-counter-line village-counter">{t('wasted_trips', { visits })}</p>
        </div>

        <fieldset className="village-dpad" aria-label={t('dpad_aria')}>
          <button
            type="button"
            className={`village-dpad-btn village-dpad-up ${pressedDir === 'up' ? 'village-dpad-active' : ''}`}
            aria-label={t('walk_up')}
            disabled={controlsDisabled}
            {...dpadHandlers('up')}
          >
            ▲
          </button>
          <button
            type="button"
            className={`village-dpad-btn village-dpad-left ${pressedDir === 'left' ? 'village-dpad-active' : ''}`}
            aria-label={t('walk_left')}
            disabled={controlsDisabled}
            {...dpadHandlers('left')}
          >
            ◀
          </button>
          <span className="village-dpad-center" aria-hidden="true">
            ●
          </span>
          <button
            type="button"
            className={`village-dpad-btn village-dpad-right ${pressedDir === 'right' ? 'village-dpad-active' : ''}`}
            aria-label={t('walk_right')}
            disabled={controlsDisabled}
            {...dpadHandlers('right')}
          >
            ▶
          </button>
          <button
            type="button"
            className={`village-dpad-btn village-dpad-down ${pressedDir === 'down' ? 'village-dpad-active' : ''}`}
            aria-label={t('walk_down')}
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
