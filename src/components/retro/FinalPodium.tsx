import { ArcadeScore } from './ArcadeScore'
import { prefersReducedMotion } from './fx'
import { PixelSprite } from './PixelSprite'
import { RetroStage } from './RetroStage'
import { ESTRELA, HEROI_BAIXO_A, HEROI_PALETTE, SPRITE_PALETTE, TROFEU } from './sprites'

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

  // Ordem visual dos degraus: 2º (esquerda), 1º (centro, mais alto), 3º (direita).
  // Revelação em sequência controlada pelo delay: 3º → 2º → 1º.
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
  const reduced = prefersReducedMotion()
  const { slots, boardDelayMs } = buildPodiumSlots(entries)

  const boardStyle: CSSProperties | undefined =
    !reduced && slots.length > 0 ? ({ '--podio-delay': `${boardDelayMs}ms` } as CSSProperties) : undefined

  return (
    <div className="split results-split podio-split">
      <RetroStage
        kicker="Pódio final · Aula inteira"
        title="PÓDIO FINAL"
        showHorizon
        className="result-sheet podio-stage-panel"
      >
        {slots.length === 0 ? (
          <p className="hint arcade-score-empty">Nenhuma pontuação registrada ainda.</p>
        ) : (
          <div className="podio-scene">
            <ol className="podio-steps" aria-label="Pódio dos três primeiros colocados">
              {slots.map((slot) => {
                const animStyle: CSSProperties | undefined = reduced
                  ? undefined
                  : ({ '--podio-delay': `${slot.delayMs}ms` } as CSSProperties)
                return (
                  <li
                    key={slot.entry.userId}
                    className={`podio-slot podio-slot-${slot.place} ${slot.isChamp ? 'podio-slot-champ' : ''} ${reduced ? '' : 'podio-reveal'}`.trim()}
                    style={animStyle}
                  >
                    <div className="podio-avatar-col">
                      {slot.isChamp && (
                        <div className="podio-crown" aria-hidden="true">
                          <PixelSprite art={ESTRELA} palette={SPRITE_PALETTE} scale={2} title="" />
                          <PixelSprite art={TROFEU} palette={SPRITE_PALETTE} scale={2} title="" />
                          <PixelSprite art={ESTRELA} palette={SPRITE_PALETTE} scale={2} title="" />
                        </div>
                      )}
                      <PixelSprite
                        art={HEROI_BAIXO_A}
                        palette={HEROI_PALETTE}
                        scale={slot.place === 1 ? 4 : 3}
                        title={slot.entry.name}
                        className="podio-hero-sprite"
                      />
                    </div>
                    <div className="podio-label">
                      <span className="podio-name">{slot.entry.name}</span>
                      {slot.isChamp && <span className="podio-champ-tag">Campeão</span>}
                      <span className="podio-pts">{slot.entry.total} PTS</span>
                    </div>
                    <div className={`podio-pedestal podio-pedestal-${slot.place}`}>
                      <span className="podio-pedestal-rank">{slot.rank}º</span>
                    </div>
                  </li>
                )
              })}
            </ol>
            <div className="retro-ground-strip podio-ground" aria-hidden="true" />
          </div>
        )}
      </RetroStage>

      <RetroStage
        kicker="Placar final · Top 5"
        title="PLACAR DA AULA"
        className={`result-sheet podio-board-panel ${!reduced && slots.length > 0 ? 'podio-board-reveal' : ''}`.trim()}
      >
        <div className="podio-board-inner" style={boardStyle}>
          <ArcadeScore entries={entries} highlightChampion />
        </div>
      </RetroStage>
    </div>
  )
}
