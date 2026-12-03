import { SCORE_RULE_SUMMARY } from '../../lib/game'
import { formatLessonBreakdown, type LessonLeaderboardEntry } from '../../lib/report'
import { PixelSprite } from './PixelSprite'
import { ESTRELA, SPRITE_PALETTE, TROFEU } from './sprites'

/** Calcula a posição do aluno (com empates) a partir de qualquer placar ordenado por `total`. */
export function computeStudentRank(
  board: readonly { userId: string; total: number }[],
  userId: string,
): { rank: number; total: number; isLeader: boolean } | null {
  const me = board.find((e) => e.userId === userId)
  if (!me) return null
  const rank = 1 + board.filter((e) => e.total > me.total).length
  return { rank, total: board.length, isLeader: rank === 1 && me.total > 0 }
}

export function ArcadeScore({
  entries,
  highlightChampion = false,
  compact = false,
}: {
  entries: LessonLeaderboardEntry[]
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
          {top5.map((p) => {
            const rank = 1 + entries.filter((e) => e.total > p.total).length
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
                    `${rank}º`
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
                  <span className="arcade-breakdown">{formatLessonBreakdown(p)}</span>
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
