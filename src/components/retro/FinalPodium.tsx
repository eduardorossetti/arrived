import { useTranslation } from 'react-i18next'

import { formatOrdinal } from '../../i18n/lesson'
import { ArcadeScore } from './ArcadeScore'
import { prefersReducedMotion } from './fx'
import { PixelSprite } from './PixelSprite'
import { RetroStage } from './RetroStage'
import { HERO_BAIXO_A, HERO_PALETTE, SPRITE_PALETTE, STAR, TROPHY } from './sprites'

import type { CSSProperties } from 'react'
import type { LessonLeaderboardEntry } from '../../lib/report'

type PodiumSlot = {
  place: 1 | 2 | 3
  entry: LessonLeaderboardEntry
  rank: number
  isChamp: boolean
  delayMs: number
}

function buildPodiumSlots(entries: readonly LessonLeaderboardEntry[]): { slots: PodiumSlot[]; boardDelayMs: number } {
  const top3 = entries.slice(0, 3)
  if (top3.length === 0) return { slots: [], boardDelayMs: 0 }

  const topScore = entries[0].total
  const rankOf = (total: number) => 1 + entries.filter((e) => e.total > total).length

  const delays: Record<1 | 2 | 3, number> =
    top3.length >= 3
      ? { 3: 100, 2: 450, 1: 850 }
      : top3.length === 2
        ? { 3: 0, 2: 100, 1: 500 }
        : { 3: 0, 2: 0, 1: 100 }

  const boardDelayMs = top3.length >= 3 ? 1150 : top3.length === 2 ? 800 : 400

  // Visual step order: 2nd (left), 1st (center, tallest), 3rd (right).
  // Reveal sequence driven by delay: 3rd -> 2nd -> 1st.
  const visualOrder: { place: 1 | 2 | 3; idx: number }[] = [
    { place: 2, idx: 1 },
    { place: 1, idx: 0 },
    { place: 3, idx: 2 },
  ]

  const slots: PodiumSlot[] = []
  for (const { place, idx } of visualOrder) {
    const entry = top3[idx]
    if (!entry) continue
    const rank = rankOf(entry.total)
    slots.push({
      place,
      entry,
      rank,
      isChamp: topScore > 0 && entry.total === topScore,
      delayMs: delays[place],
    })
  }

  return { slots, boardDelayMs }
}

export function FinalPodium({ entries }: { entries: LessonLeaderboardEntry[] }) {
  const { t } = useTranslation('common')
  const reduced = prefersReducedMotion()
  const { slots, boardDelayMs } = buildPodiumSlots(entries)

  const boardStyle: CSSProperties | undefined =
    !reduced && slots.length > 0 ? ({ '--podium-delay': `${boardDelayMs}ms` } as CSSProperties) : undefined

  return (
    <div className="split results-split podium-split">
      <RetroStage
        kicker={t('student:podium_kicker')}
        title={t('panels:podium_title')}
        showHorizon
        className="result-sheet podium-stage-panel"
      >
        {slots.length === 0 ? (
          <p className="hint arcade-score-empty">{t('no_scores_yet')}</p>
        ) : (
          <div className="podium-scene">
            <ol className="podium-steps" aria-label={t('panels:podium_aria')}>
              {slots.map((slot) => {
                const animStyle: CSSProperties | undefined = reduced
                  ? undefined
                  : ({ '--podium-delay': `${slot.delayMs}ms` } as CSSProperties)
                return (
                  <li
                    key={slot.entry.userId}
                    className={`podium-slot podium-slot-${slot.place} ${slot.isChamp ? 'podium-slot-champ' : ''} ${reduced ? '' : 'podium-reveal'}`.trim()}
                    style={animStyle}
                  >
                    <div className="podium-avatar-col">
                      {slot.isChamp && (
                        <div className="podium-crown" aria-hidden="true">
                          <PixelSprite art={STAR} palette={SPRITE_PALETTE} scale={2} title="" />
                          <PixelSprite art={TROPHY} palette={SPRITE_PALETTE} scale={2} title="" />
                          <PixelSprite art={STAR} palette={SPRITE_PALETTE} scale={2} title="" />
                        </div>
                      )}
                      <PixelSprite
                        art={HERO_BAIXO_A}
                        palette={HERO_PALETTE}
                        scale={slot.place === 1 ? 4 : 3}
                        title={slot.entry.name}
                        className="podium-hero-sprite"
                      />
                    </div>
                    <div className="podium-label">
                      <span className="podium-name">{slot.entry.name}</span>
                      {slot.isChamp && <span className="podium-champ-tag">{t('champion')}</span>}
                      <span className="podium-pts">
                        {slot.entry.total} {t('pts_upper')}
                      </span>
                    </div>
                    <div className={`podium-pedestal podium-pedestal-${slot.place}`}>
                      <span className="podium-pedestal-rank">{formatOrdinal(slot.rank)}</span>
                    </div>
                  </li>
                )
              })}
            </ol>
            <div className="retro-ground-strip podium-ground" aria-hidden="true" />
          </div>
        )}
      </RetroStage>

      <RetroStage
        kicker={t('student:class_leaderboard_kicker')}
        title={t('panels:leaderboard_title')}
        className={`result-sheet podium-board-panel ${!reduced && slots.length > 0 ? 'podium-board-reveal' : ''}`.trim()}
      >
        <div className="podium-board-inner" style={boardStyle}>
          <ArcadeScore entries={entries} highlightChampion />
        </div>
      </RetroStage>
    </div>
  )
}
