import { type LeaderboardEntry, type RoundStep, SCORE_RULE_SUMMARY } from '../../lib/game'
import { PixelSprite } from './PixelSprite'
import { ESTRELA, SPRITE_PALETTE, TROFEU } from './sprites'

function formatRoundBreakdown(entry: LeaderboardEntry, upTo: RoundStep): string {
  const parts = [`R1: ${entry.r1 ?? '—'}`]
  if (upTo === 'r2' || upTo === 'r3') parts.push(`R2: ${entry.r2 ?? '—'}`)
  if (upTo === 'r3') parts.push(`R3: ${entry.r3 ?? '—'}`)
  return parts.join(' · ')
}

/** Calcula a posição do aluno (com empates) diretamente a partir de `buildLeaderboard`. */
export function computeStudentRank(
  board: readonly LeaderboardEntry[],
  userId: string,
): { rank: number; total: number; isLeader: boolean } | null {
  const me = board.find((e) => e.userId === userId)
  if (!me) return null
  const rank = 1 + board.filter((e) => e.total > me.total).length
  return { rank, total: board.length, isLeader: rank === 1 && me.total > 0 }
}

export function ArcadeScore({
  entries,
  upTo,
  highlightChampion = false,
  compact = false,
}: {
  entries: LeaderboardEntry[]
  upTo: RoundStep
  highlightChampion?: boolean
  compact?: boolean
}) {
  const top5 = entries.slice(0, 5)
  const topScore = top5[0]?.total ?? 0
  const iconScale = compact ? 1 : 2

  return (
    <div className={`arcade-score ${compact ? 'arcade-score-compact' : ''}`}>
      {top5.length === 0 ? (
        <p className="hint arcade-score-empty">Nenhuma pontuação registrada ainda.</p>
      ) : (
        <ol className="arcade-list">
          {top5.map((p, i) => {
            const isFirst = topScore > 0 && p.total === topScore
            const isChamp = highlightChampion && isFirst
            return (
              <li
                key={p.userId}
                className={`arcade-row ${isFirst ? 'arcade-first' : ''} ${isChamp ? 'arcade-champion' : ''}`.trim()}
              >
                <span className="arcade-rank">
                  {isFirst ? (
                    <PixelSprite art={TROFEU} palette={SPRITE_PALETTE} scale={iconScale} title="Troféu de 1º lugar" />
                  ) : (
                    `${i + 1}º`
                  )}
                </span>
                <div className="arcade-info">
                  <div className="arcade-name-row">
                    <b>{p.name}</b>
                    {isChamp && (
                      <span className="arcade-champ-badge">
                        <PixelSprite
                          art={ESTRELA}
                          palette={SPRITE_PALETTE}
                          scale={1}
                          title="Estrela de campeão"
                          className="arcade-star"
                        />
                        Campeão
                      </span>
                    )}
                  </div>
                  <span className="arcade-breakdown">{formatRoundBreakdown(p, upTo)}</span>
                </div>
                <span className="arcade-total">{p.total} PTS</span>
              </li>
            )
          })}
        </ol>
      )}
      <p className="score-rule">{SCORE_RULE_SUMMARY}</p>
    </div>
  )
}
