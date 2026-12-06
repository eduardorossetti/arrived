import { useTranslation } from 'react-i18next'

import { formatAvg, formatDelay } from '../../lib/game'

type MetricBar = {
  round: 'R1' | 'R2' | 'R3'
  tone: 'r1' | 'r2' | 'r3'
  value: number | null
  label: string
}

function PixelMetricCard({ title, bars, footnote }: { title: string; bars: readonly MetricBar[]; footnote?: string }) {
  const maxVal = Math.max(0, ...bars.map((b) => (b.value !== null && Number.isFinite(b.value) ? b.value : 0)))

  return (
    <article className="retro-metric-card">
      <h3 className="retro-metric-title">{title}</h3>
      <div className="retro-bars">
        {bars.map((b) => {
          const ratio = maxVal > 0 && b.value !== null && b.value > 0 ? Math.max(6, (b.value / maxVal) * 100) : 0
          return (
            <div key={b.round} className="retro-bar-row">
              <span className={`retro-bar-round retro-tone-${b.tone}`}>{b.round}</span>
              <div className="retro-bar-track" role="img" aria-label={`${title} ${b.round}: ${b.label}`}>
                {ratio > 0 && <div className={`retro-bar-fill retro-fill-${b.tone}`} style={{ width: `${ratio}%` }} />}
              </div>
              <span className="retro-bar-val">{b.label}</span>
            </div>
          )
        })}
      </div>
      {footnote && <p className="retro-metric-foot">{footnote}</p>}
    </article>
  )
}

export function RoundCompareChart({
  visits,
  wasted,
  delayMs,
  r2Errors,
  r3Bought,
  r3Total,
  compact = false,
}: {
  visits: { r1: number | null; r2: number; r3: number }
  wasted: { r1: number; r2: number | null; r3: number | null }
  delayMs: { r1: number | null; r2: number | null; r3: number | null }
  r2Errors: number
  r3Bought: number
  r3Total: number
  compact?: boolean
}) {
  const { t } = useTranslation('panels')
  return (
    <div className={compact ? 'cards3 retro-chart-grid retro-chart-compact' : 'cards3 retro-chart-grid'}>
      <PixelMetricCard
        title={t('chart_wasted_visits')}
        bars={[
          { round: 'R1', tone: 'r1', value: visits.r1, label: formatAvg(visits.r1) },
          { round: 'R2', tone: 'r2', value: visits.r2, label: String(visits.r2) },
          { round: 'R3', tone: 'r3', value: visits.r3, label: String(visits.r3) },
        ]}
        footnote={t('chart_wasted_visits_foot')}
      />
      <PixelMetricCard
        title={t('chart_useless_alerts')}
        bars={[
          { round: 'R1', tone: 'r1', value: wasted.r1, label: String(wasted.r1) },
          { round: 'R2', tone: 'r2', value: wasted.r2, label: formatAvg(wasted.r2) },
          { round: 'R3', tone: 'r3', value: wasted.r3, label: formatAvg(wasted.r3) },
        ]}
        footnote={t('chart_useless_alerts_foot', { errors: r2Errors })}
      />
      <PixelMetricCard
        title={t('chart_time_to_buy')}
        bars={[
          { round: 'R1', tone: 'r1', value: delayMs.r1, label: formatDelay(delayMs.r1) },
          { round: 'R2', tone: 'r2', value: delayMs.r2, label: formatDelay(delayMs.r2) },
          { round: 'R3', tone: 'r3', value: delayMs.r3, label: formatDelay(delayMs.r3) },
        ]}
        footnote={t('chart_time_to_buy_foot', { bought: r3Bought, total: r3Total })}
      />
    </div>
  )
}
