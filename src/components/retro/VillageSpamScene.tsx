import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { localizedProduct } from '../../i18n/lesson'
import { type Round2Schedule, type Round3Schedule, TARGET_PRODUCT_ID } from '../../lib/game'
import {
  computeR2SceneState,
  computeR3SceneState,
  type PlayerSubscription,
  R2_HEIGHT,
  R2_HERO_POS,
  R2_HOUSES,
  R2_MAILBOX_POS,
  R2_SHOP_DOOR,
  R2_WIDTH,
} from '../../lib/villageR2'
import { prefersReducedMotion } from './fx'
import { PixelSprite } from './PixelSprite'
import { ENVELOPE_8X6, ENVELOPE_PALETTE, HERO_FRAMES, HERO_PALETTE, productMiniIcon, SPRITE_PALETTE } from './sprites'
import {
  MAILBOX_DOWN,
  MAILBOX_UP,
  R2_PIXEL_H,
  R2_PIXEL_W,
  renderVillageR2Canvas,
  TILE_PX,
  VILLAGE_PALETTE,
} from './villageTiles'

type VillageSchedule = Round2Schedule | Round3Schedule

function computeStudentSceneDims(containerWidth: number): { width: number; height: number } {
  const usableW = Math.max(240, containerWidth - 6)
  // Mobile 390x844: 15 x 24 px = 360x240 px; desktop: up to 32 px/tile (480x320 px)
  const tile = usableW >= 480 ? 32 : Math.max(16, Math.min(24, Math.floor(usableW / R2_WIDTH)))
  return { width: tile * R2_WIDTH, height: tile * R2_HEIGHT }
}

function computeHostSceneDims(availW: number, availH: number): { width: number; height: number } {
  const wBudget = Math.max(240, availW - 8)
  const hBudget = Math.max(160, availH - 8)
  const scale = Math.min(wBudget / R2_WIDTH, hBudget / R2_HEIGHT)
  return {
    width: Math.max(240, Math.floor(scale * R2_WIDTH)),
    height: Math.max(160, Math.floor(scale * R2_HEIGHT)),
  }
}

export function VillageSpamScene({
  schedule,
  elapsedMs,
  getElapsedMs,
  waiting,
  paused,
  locked = false,
  playerSub,
  variant = 'student',
  className = '',
}: {
  schedule: VillageSchedule
  elapsedMs: number
  getElapsedMs?: () => number
  waiting: boolean
  paused: boolean
  locked?: boolean
  playerSub?: PlayerSubscription | null
  variant?: 'student' | 'host'
  className?: string
}) {
  const { t, i18n } = useTranslation('village')
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [reduced, setReduced] = useState(() => prefersReducedMotion())
  const [dims, setDims] = useState<{ width: number; height: number }>(() =>
    variant === 'host'
      ? { width: 540, height: 360 }
      : computeStudentSceneDims(typeof window === 'undefined' ? 366 : Math.min(window.innerWidth - 20, 560)),
  )

  const [animState, setAnimState] = useState<{ schedule: VillageSchedule; ms: number }>({ schedule, ms: elapsedMs })
  const getElapsedRef = useRef(getElapsedMs)
  getElapsedRef.current = getElapsedMs

  const effectivePlayerSub = useMemo<PlayerSubscription | null>(() => {
    if (schedule.phase !== 'r3') return null
    if (playerSub !== undefined) return playerSub?.id ? playerSub : null
    return variant === 'host' ? { id: TARGET_PRODUCT_ID, atMs: 0 } : null
  }, [schedule.phase, playerSub, variant])

  // Track dynamic prefers-reduced-motion changes
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(mq.matches)
    onChange()
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  // Render static 15x10 map once per locale (the store sign is localized)
  useEffect(() => {
    if (canvasRef.current) renderVillageR2Canvas(canvasRef.current, i18n.language)
  }, [i18n.language])

  // Measure available space to keep exact 15:10 aspect ratio without scrolling
  useLayoutEffect(() => {
    const update = () => {
      const el = wrapRef.current
      if (!el) return
      if (variant === 'host') {
        if (el.clientWidth > 0 && el.clientHeight > 0) {
          setDims(computeHostSceneDims(el.clientWidth, el.clientHeight))
        }
      } else {
        const w = el.clientWidth || Math.min(window.innerWidth - 20, 560)
        setDims(computeStudentSceneDims(w))
      }
    }
    update()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    if (ro && wrapRef.current) ro.observe(wrapRef.current)
    window.addEventListener('resize', update)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [variant])

  // Sync base clock when paused, waiting, or switching rounds
  useEffect(() => {
    setAnimState({ schedule, ms: elapsedMs })
  }, [elapsedMs, waiting, paused, schedule])

  // Smooth rAF loop during envelope flights; freezes on pause/waiting/reduced-motion
  useEffect(() => {
    if (waiting || paused || locked || reduced || !getElapsedRef.current) return
    let rafId = 0
    let lastStateKey = ''

    const tick = () => {
      const getter = getElapsedRef.current
      if (!getter) return
      const nowMs = getter()
      let hasFlight = false
      let key = ''
      if (schedule.phase === 'r2') {
        const probe = computeR2SceneState(schedule, nowMs, { waiting: false, reducedMotion: false })
        hasFlight = probe.hasActiveFlight
        key = `r2|${probe.sentCount}|${probe.arrivedCount}|${probe.bubbles.length}|${probe.mailboxFlagUp ? 1 : 0}|${probe.heroReacting ? 1 : 0}`
      } else {
        const probe = computeR3SceneState(schedule, nowMs, {
          waiting: false,
          reducedMotion: false,
          playerSub: effectivePlayerSub,
          showPlayerBubble: variant === 'host',
        })
        hasFlight = probe.hasActiveFlight
        key = `r3|${probe.notifiedCount}|${probe.arrivedCount}|${probe.bubbles.length}|${probe.mailboxFlagUp ? 1 : 0}|${probe.heroReacting ? 1 : 0}`
      }
      if (hasFlight || key !== lastStateKey) {
        lastStateKey = key
        setAnimState({ schedule, ms: nowMs })
      }
      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [schedule, waiting, paused, locked, reduced, effectivePlayerSub, variant])

  const animMs = animState.schedule === schedule ? animState.ms : elapsedMs
  const effectiveMs = waiting ? 0 : paused ? elapsedMs : Math.max(elapsedMs, animMs)

  const scene = useMemo(() => {
    if (schedule.phase === 'r2') {
      const r2 = computeR2SceneState(schedule, effectiveMs, { waiting, reducedMotion: reduced })
      return {
        phase: 'r2' as const,
        envelopes: r2.envelopes,
        hasActiveFlight: r2.hasActiveFlight,
        trails: r2.hasActiveFlight ? R2_HOUSES.map((house) => ({ key: house.id, to: house.target })) : [],
        bubbles: r2.bubbles.map((b) => ({ ...b, text: 'WHAT?!' as const })),
        houseIcons: [],
        mailboxFlagUp: r2.mailboxFlagUp,
        heroReacting: r2.heroReacting,
        ariaLabel: t('r2_scene_aria', { arrived: r2.arrivedCount, total: r2.totalCount }),
        dataAttrs: {
          'data-r2-sent': r2.sentCount,
          'data-r2-arrived': r2.arrivedCount,
          'data-r2-flying': r2.hasActiveFlight ? r2.envelopes.length : 0,
          'data-r2-envelopes': r2.envelopes.length,
          'data-r2-bubbles': r2.bubbles.length,
          'data-mailbox-flag': r2.mailboxFlagUp ? 'up' : 'down',
        },
      }
    }

    const r3 = computeR3SceneState(schedule, effectiveMs, {
      waiting,
      reducedMotion: reduced,
      playerSub: effectivePlayerSub,
      showPlayerBubble: variant === 'host',
    })
    return {
      phase: 'r3' as const,
      envelopes: r3.envelopes,
      hasActiveFlight: r3.hasActiveFlight,
      trails: r3.activeTrails,
      bubbles: r3.bubbles,
      houseIcons: r3.houseIcons,
      mailboxFlagUp: r3.mailboxFlagUp,
      heroReacting: r3.heroReacting,
      ariaLabel: t('r3_scene_aria', { notified: r3.notifiedCount }),
      dataAttrs: {
        'data-r3-notified': r3.notifiedCount,
        'data-r3-arrived': r3.arrivedCount,
        'data-r3-flying': r3.hasActiveFlight ? r3.envelopes.length : 0,
        'data-r3-envelopes': r3.envelopes.length,
        'data-r3-bubbles': r3.bubbles.length,
        'data-mailbox-flag': r3.mailboxFlagUp ? 'up' : 'down',
      },
    }
  }, [schedule, effectiveMs, waiting, reduced, effectivePlayerSub, variant, t])

  const statusOverlay = waiting ? t('status_waiting') : paused ? t('status_paused') : locked ? t('status_locked') : null

  return (
    <div ref={wrapRef} className={`village-r2-wrap village-r2-wrap-${variant} ${className}`.trim()}>
      <div
        className={`village-r2-scene village-r2-scene-${variant} ${scene.phase === 'r3' ? 'village-r3-scene' : ''}`.trim()}
        style={{ width: `${dims.width}px`, height: `${dims.height}px` }}
        {...scene.dataAttrs}
        role="img"
        aria-label={scene.ariaLabel}
      >
        <canvas ref={canvasRef} width={R2_PIXEL_W} height={R2_PIXEL_H} className="village-r2-canvas" />

        {scene.hasActiveFlight && scene.trails.length > 0 && (
          <svg
            className="village-r2-trails"
            viewBox={`0 0 ${R2_PIXEL_W} ${R2_PIXEL_H}`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {scene.trails.map((trail) => (
              <line
                key={trail.key}
                x1={R2_SHOP_DOOR.x * TILE_PX}
                y1={R2_SHOP_DOOR.y * TILE_PX}
                x2={trail.to.x * TILE_PX}
                y2={trail.to.y * TILE_PX}
                stroke={scene.phase === 'r3' ? 'rgba(76, 224, 138, 0.72)' : 'rgba(255, 255, 255, 0.45)'}
                strokeWidth="1"
                strokeDasharray="3 3"
              />
            ))}
          </svg>
        )}

        {scene.houseIcons.map((badge) => (
          <div
            key={badge.houseId}
            className={`village-r3-sub-badge ${badge.active ? 'village-r3-sub-badge-active' : ''}`.trim()}
            style={{
              left: `${(badge.x / R2_WIDTH) * 100}%`,
              top: `${(badge.y / R2_HEIGHT) * 100}%`,
            }}
            data-house-sub={badge.product.id}
            title={localizedProduct(badge.product).name}
            aria-hidden="true"
          >
            <PixelSprite
              art={productMiniIcon(badge.product.id)}
              palette={SPRITE_PALETTE}
              scale={2}
              title=""
              className="village-r3-sub-icon"
            />
          </div>
        ))}

        <div
          className={`village-r2-mailbox ${scene.mailboxFlagUp ? 'village-r2-mailbox-up' : ''}`}
          style={{
            left: `${(R2_MAILBOX_POS.x / R2_WIDTH) * 100}%`,
            top: `${(R2_MAILBOX_POS.y / R2_HEIGHT) * 100}%`,
            width: `${(1 / R2_WIDTH) * 100}%`,
            height: `${(1 / R2_HEIGHT) * 100}%`,
          }}
          aria-hidden="true"
        >
          <PixelSprite
            art={scene.mailboxFlagUp ? MAILBOX_UP : MAILBOX_DOWN}
            palette={VILLAGE_PALETTE}
            scale={2}
            title=""
            className="village-r2-fill-sprite"
          />
        </div>

        <div
          className={`village-r2-hero ${scene.heroReacting ? 'village-r2-hero-react' : ''}`}
          style={{
            left: `${(R2_HERO_POS.x / R2_WIDTH) * 100}%`,
            top: `${(R2_HERO_POS.y / R2_HEIGHT) * 100}%`,
            width: `${(1 / R2_WIDTH) * 100}%`,
            height: `${(1 / R2_HEIGHT) * 100}%`,
          }}
          aria-hidden="true"
        >
          <span className="village-hero-shadow" />
          <PixelSprite
            art={HERO_FRAMES.down[scene.heroReacting ? 1 : 0]}
            palette={HERO_PALETTE}
            scale={2}
            title=""
            className="village-hero-sprite"
          />
        </div>

        {scene.envelopes.map((env) => (
          <div
            key={env.key}
            className={`village-r2-envelope ${env.landed ? 'village-r2-envelope-landed' : ''}`}
            style={{
              left: `${(env.x / R2_WIDTH) * 100}%`,
              top: `${(env.y / R2_HEIGHT) * 100}%`,
            }}
            aria-hidden="true"
          >
            <PixelSprite
              art={ENVELOPE_8X6}
              palette={ENVELOPE_PALETTE}
              scale={2}
              title=""
              className="village-r2-envelope-sprite"
            />
          </div>
        ))}

        {scene.bubbles.map((b) => (
          <div
            key={b.key}
            className={`village-r2-bubble ${b.text === 'YAY!' ? 'village-r3-bubble' : ''}`.trim()}
            style={{
              left: `${(b.x / R2_WIDTH) * 100}%`,
              top: `${(b.y / R2_HEIGHT) * 100}%`,
            }}
            aria-hidden="true"
          >
            {b.text === 'YAY!' ? t('yay') : t('what')}
          </div>
        ))}

        {statusOverlay && (
          <div className="village-status-banner" role="status">
            {statusOverlay}
          </div>
        )}
      </div>
    </div>
  )
}
