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
  visitas,
  inuteis,
  atrasoMs,
  r2Errors,
  r3Bought,
  r3Total,
  compact = false,
}: {
  visitas: { r1: number | null; r2: number; r3: number }
  inuteis: { r1: number; r2: number | null; r3: number | null }
  atrasoMs: { r1: number | null; r2: number | null; r3: number | null }
  r2Errors: number
  r3Bought: number
  r3Total: number
  compact?: boolean
}) {
  return (
    <div className={compact ? 'cards3 retro-chart-grid retro-chart-compact' : 'cards3 retro-chart-grid'}>
      <PixelMetricCard
        title="Visitas perdidas"
        bars={[
          { round: 'R1', tone: 'r1', value: visitas.r1, label: formatAvg(visitas.r1) },
          { round: 'R2', tone: 'r2', value: visitas.r2, label: String(visitas.r2) },
          { round: 'R3', tone: 'r3', value: visitas.r3, label: String(visitas.r3) },
        ]}
        footnote="Média por cliente · R1 sofre com consultas"
      />
      <PixelMetricCard
        title="Avisos inúteis"
        bars={[
          { round: 'R1', tone: 'r1', value: inuteis.r1, label: String(inuteis.r1) },
          { round: 'R2', tone: 'r2', value: inuteis.r2, label: formatAvg(inuteis.r2) },
          { round: 'R3', tone: 'r3', value: inuteis.r3, label: formatAvg(inuteis.r3) },
        ]}
        footnote={`Erros na R2: ${r2Errors} · R3 filtra o ruído`}
      />
      <PixelMetricCard
        title="Tempo até comprar"
        bars={[
          { round: 'R1', tone: 'r1', value: atrasoMs.r1, label: formatDelay(atrasoMs.r1) },
          { round: 'R2', tone: 'r2', value: atrasoMs.r2, label: formatDelay(atrasoMs.r2) },
          { round: 'R3', tone: 'r3', value: atrasoMs.r3, label: formatDelay(atrasoMs.r3) },
        ]}
        footnote={`Compraram na R3: ${r3Bought}/${r3Total}`}
      />
    </div>
  )
}
