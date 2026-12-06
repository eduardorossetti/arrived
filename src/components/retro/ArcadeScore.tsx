import { useTranslation } from 'react-i18next'

import { formatOrdinal } from '../../i18n/lesson'
import { formatLessonBreakdown, type LessonLeaderboardEntry } from '../../lib/report'
import { PixelSprite } from './PixelSprite'
import { SPRITE_PALETTE, STAR, TROPHY } from './sprites'

/** Computes a student's rank (with ties) from any leaderboard sorted by `total`. */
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
  const { t } = useTranslation('common')
  const top5 = entries.slice(0, 5)
  const topScore = top5[0]?.total ?? 0
  const iconScale = compact ? 1 : 2

  return (
    <div className={`arcade-score ${compact ? 'arcade-score-compact' : ''}`}>
      {top5.length === 0 ? (
        <p className="hint arcade-score-empty">{t('no_scores_yet')}</p>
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
                    <PixelSprite art={TROPHY} palette={SPRITE_PALETTE} scale={iconScale} title={t('trophy_1st')} />
                  ) : (
                    formatOrdinal(rank)
                  )}
                </span>
                <div className="arcade-info">
                  <div className="arcade-name-row">
                    <b>{p.name}</b>
                    {isChamp && (
                      <span className="arcade-champ-badge">
                        <PixelSprite
                          art={STAR}
                          palette={SPRITE_PALETTE}
                          scale={1}
                          title={t('champion_star')}
                          className="arcade-star"
                        />
                        {t('champion')}
                      </span>
                    )}
                  </div>
                  <span className="arcade-breakdown">{formatLessonBreakdown(p)}</span>
                </div>
                <span className="arcade-total">
                  {p.total} {t('pts_upper')}
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
