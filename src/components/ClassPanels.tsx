import {
  extractTextAnswers,
  namedSubs,
  summarizeE1,
  summarizeE2,
  summarizeE3,
  summarizeVotes,
  type TextAnswerItem,
} from '../lib/classStats'
import { ESTACAO1 } from '../lib/content'
import { analyzeR1Tradeoff, formatAvg, formatDelay, pct, summarizeR1, summarizeR2, summarizeR3 } from '../lib/game'
import { RetroStage } from './retro/RetroStage'
import { RoundCompareChart } from './retro/RoundCompareChart'
import { Bar, Sheet } from './ui'

import type { Submission } from '../lib/room'

export function WordCloud({
  words,
  compact = false,
}: {
  words: readonly { word: string; count: number }[]
  compact?: boolean
}) {
  const max = Math.max(1, ...words.map((w) => w.count))
  if (compact && words.length === 0) {
    return <p className="hint">As palavras da turma aparecem aqui ao vivo.</p>
  }
  return (
    <div className={compact ? 'word-cloud word-cloud-compact' : 'word-cloud'} aria-live="polite">
      {words.map((w) => (
        <span
          key={w.word}
          style={{
            fontSize: compact ? `${0.92 + (1.15 * w.count) / max}rem` : `${1 + (3 * w.count) / max}rem`,
          }}
        >
          {w.word}
          <small> ×{w.count}</small>
        </span>
      ))}
    </div>
  )
}

export function AnswersList({
  items,
  emptyText = 'As respostas da turma aparecem aqui.',
  compact = false,
}: {
  items: readonly TextAnswerItem[]
  emptyText?: string
  compact?: boolean
}) {
  if (items.length === 0) return <p className="hint">{emptyText}</p>
  return (
    <ul className={compact ? 'answers answers-compact' : 'answers'} aria-live="polite">
      {items.map((a) => (
        <li key={a.id}>
          <b>{a.who}:</b> {a.text}
        </li>
      ))}
    </ul>
  )
}

export function R1vsR2Table({
  s1,
  s2,
  compact = false,
}: {
  s1: ReturnType<typeof summarizeR1>
  s2: ReturnType<typeof summarizeR2>
  compact?: boolean
}) {
  return (
    <table className={compact ? 'compare-table compare-table-compact' : 'compare-table'}>
      <thead>
        <tr>
          <th>Métrica</th>
          <th>1. Ir à loja</th>
          <th>2. A loja avisa todo mundo</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Visitas perdidas (média)</td>
          <td>{formatAvg(s1.mediaVisitas)}</td>
          <td>0</td>
        </tr>
        <tr>
          <td>Avisos inúteis (média)</td>
          <td>0</td>
          <td>{formatAvg(s2.mediaInuteis)}</td>
        </tr>
        <tr>
          <td>Atraso médio</td>
          <td>{formatDelay(s1.mediaAtrasoMs)}</td>
          <td>{formatDelay(s2.mediaAtrasoMs)}</td>
        </tr>
        <tr>
          <td>Compraram errado</td>
          <td>0</td>
          <td>{s2.compraramErrado}</td>
        </tr>
      </tbody>
    </table>
  )
}

export function StudentR1ClassSummary({
  subs,
  names,
}: {
  subs: readonly Submission[]
  names: ReadonlyMap<string, string>
}) {
  const entries = namedSubs(subs, 'r1', names)
  const s = summarizeR1(entries)
  const tradeoff = analyzeR1Tradeoff(entries)
  return (
    <RetroStage kicker="Turma · Rodada 1 — Ir à loja" title="NÚMEROS DA TURMA" className="student-class-stage">
      <div className="cards2 stat-grid student-stat-grid">
        <article className="stat-card retro-stat-card">
          <small>Visitas perdidas (média)</small>
          <p className="big-number student-big-number">{formatAvg(s.mediaVisitas)}</p>
          <p className="hint">
            Máximo: {s.maxVisitas ?? '—'} · Total na turma: {s.totalVisitas}
          </p>
        </article>
        <article className="stat-card retro-stat-card">
          <small>Atraso médio</small>
          <p className="big-number student-big-number">{formatDelay(s.mediaAtrasoMs)}</p>
          <p className="hint">
            Compraram: {s.compraram}/{s.total} · Não compraram: {s.naoCompraram}
          </p>
        </article>
      </div>
      <div className="tradeoff-card retro-tradeoff-card student-tradeoff-card">
        <small className="tradeoff-kicker">Visitando a loja · Trade-off</small>
        {tradeoff.hasData && (
          <div className="tradeoff-pills">
            <span>
              <b>Mais visitas:</b> {formatAvg(tradeoff.maisVisitas.mediaVisitas)} visitas →{' '}
              {formatDelay(tradeoff.maisVisitas.mediaAtrasoMs)}
            </span>
            <span>
              <b>Menos visitas:</b> {formatAvg(tradeoff.menosVisitas.mediaVisitas)} visitas →{' '}
              {formatDelay(tradeoff.menosVisitas.mediaAtrasoMs)}
            </span>
          </div>
        )}
        <p className="tradeoff-text">{tradeoff.summary}</p>
      </div>
    </RetroStage>
  )
}

export function StudentR2ClassSummary({
  subs,
  names,
}: {
  subs: readonly Submission[]
  names: ReadonlyMap<string, string>
}) {
  const s1 = summarizeR1(namedSubs(subs, 'r1', names))
  const s2 = summarizeR2(namedSubs(subs, 'r2', names))
  return (
    <RetroStage
      kicker="Turma · Rodada 2 — A loja avisa todo mundo"
      title="NÚMEROS DA TURMA"
      className="student-class-stage"
    >
      <div className="cards2 stat-grid student-stat-grid">
        <article className="stat-card retro-stat-card">
          <small>Avisos inúteis (média)</small>
          <p className="big-number student-big-number">{formatAvg(s2.mediaInuteis)}</p>
          <p className="hint">Total de ruído na turma: {s2.totalInuteis}</p>
        </article>
        <article className="stat-card retro-stat-card">
          <small>Atraso médio (certos)</small>
          <p className="big-number student-big-number">{formatDelay(s2.mediaAtrasoMs)}</p>
          <p className="hint">
            Compraram errado: {s2.compraramErrado} · Não compraram: {s2.naoCompraram}
          </p>
        </article>
      </div>
      <div className="stat-card retro-stat-card compare-card student-compare-card">
        <h3>Rodada 1 vs Rodada 2</h3>
        <R1vsR2Table s1={s1} s2={s2} compact />
      </div>
    </RetroStage>
  )
}

export function StudentR3ClassCompare({
  subs,
  names,
}: {
  subs: readonly Submission[]
  names: ReadonlyMap<string, string>
}) {
  const s1 = summarizeR1(namedSubs(subs, 'r1', names))
  const s2 = summarizeR2(namedSubs(subs, 'r2', names))
  const s3 = summarizeR3(namedSubs(subs, 'r3', names))
  return (
    <RetroStage kicker="Turma · As três soluções" title="COMPARAÇÃO DA TURMA" className="student-class-stage">
      <RoundCompareChart
        compact
        visitas={{ r1: s1.mediaVisitas, r2: 0, r3: 0 }}
        inuteis={{ r1: 0, r2: s2.mediaInuteis, r3: s3.mediaInuteis }}
        atrasoMs={{ r1: s1.mediaAtrasoMs, r2: s2.mediaAtrasoMs, r3: s3.mediaAtrasoMs }}
        r2Errors={s2.compraramErrado}
        r3Bought={s3.compraram}
        r3Total={s3.total}
      />
    </RetroStage>
  )
}

export function StudentVoteResults({
  subs,
  names,
  totalPlayers,
}: {
  subs: readonly Submission[]
  names: ReadonlyMap<string, string>
  totalPlayers: number
}) {
  const summary = summarizeVotes(subs)
  const justifications = extractTextAnswers(subs, 'voto', names, 'justificativa')
  return (
    <Sheet kicker="Ao vivo" title="Votação da turma" className="student-class-sheet">
      <div className="student-vote-bars">
        {summary.options.map((o) => (
          <Bar key={o.id} label={o.nome} value={o.count} total={summary.total} correct={o.correct} />
        ))}
      </div>
      <p className="hint student-class-count">
        {summary.total} de {totalPlayers} votaram.
      </p>
      <div className="student-subpanel">
        <h3>Justificativas da turma</h3>
        <AnswersList items={justifications} compact />
      </div>
    </Sheet>
  )
}

export function StudentStationClassSummary({
  phase,
  subs,
  names,
}: {
  phase: 'e1_resultado' | 'e2_resultado' | 'e3_resultado'
  subs: readonly Submission[]
  names: ReadonlyMap<string, string>
}) {
  if (phase === 'e1_resultado') {
    const s = summarizeE1(subs)
    return (
      <Sheet kicker="Turma · Estação 1" title="Desempenho da turma" className="student-class-sheet">
        <p className="hint student-class-count">
          {s.total > 0 ? (
            <>
              <b>{pct(s.allCorrectRatio)}</b> acertaram todos os {ESTACAO1.perguntas.length} papéis ({s.allCorrect}/
              {s.total}).
            </>
          ) : (
            'Sem envios da turma registrados ainda.'
          )}
        </p>
        <div className="cards2 e1-bars-grid student-station-grid">
          {s.questions.map((q) => (
            <article key={q.id} className="stat-card e1-q-result">
              <h3>{q.rotulo}</h3>
              <div className="e1-q-bars">
                {q.options.map((o) => (
                  <Bar key={o.id} label={o.texto} value={o.count} total={s.total} correct={o.correct} />
                ))}
              </div>
            </article>
          ))}
        </div>
      </Sheet>
    )
  }

  if (phase === 'e2_resultado') {
    const s = summarizeE2(subs)
    const justifications = extractTextAnswers(subs, 'e2', names, 'justificativa')
    return (
      <Sheet kicker="Turma · Estação 2" title="Desempenho da turma" className="student-class-sheet">
        <p className="hint student-class-count">
          {s.total} {s.total === 1 ? 'resposta' : 'respostas'} da turma
          {s.total > 0 ? ` · ${pct(s.allCorrectRatio)} acertaram o gabarito completo` : ''}
        </p>
        <div className="cards2 student-station-grid">
          <div className="stat-card">
            <h3>1. Formas de desacoplamento no artigo</h3>
            {s.dimensoes.map((o) => (
              <Bar key={o.id} label={o.nome} value={o.count} total={s.total} correct={o.correct} />
            ))}
          </div>
          <div className="stat-card">
            <h3>2. Garantidas na rodada 3</h3>
            {s.rodada3.map((o) => (
              <Bar key={o.id} label={o.nome} value={o.count} total={s.total} correct={o.correct} />
            ))}
          </div>
        </div>
        <div className="student-subpanel">
          <h3>Justificativas da turma</h3>
          <AnswersList items={justifications} compact />
        </div>
      </Sheet>
    )
  }

  const s = summarizeE3(subs)
  const justifications = extractTextAnswers(subs, 'e3', names, 'justificativa')
  return (
    <Sheet kicker="Turma · Estação 3" title="Desempenho da turma" className="student-class-sheet">
      <p className="hint student-class-count">
        Escolhas da turma ({s.total} {s.total === 1 ? 'resposta' : 'respostas'})
      </p>
      <div className="e3-proposals student-e3-proposals">
        {s.options.map((o) => (
          <div key={o.id} className={`e3-proposal-stat ${o.correct ? 'e3-proposal-correct' : ''}`.trim()}>
            <div className="e3-proposal-head">
              <b>
                {o.titulo}
                {o.correct ? ' ✓' : ''}
              </b>
              <span className="e3-proposal-pct">{pct(o.ratio)}</span>
            </div>
            <div className="bar-track e3-bar-track">
              <div className="bar-fill" style={{ width: `${o.ratio * 100}%` }} />
            </div>
            <small>
              {o.count} de {s.total} {s.total === 1 ? 'voto' : 'votos'}
            </small>
          </div>
        ))}
      </div>
      <div className="student-subpanel">
        <h3>Justificativas da turma</h3>
        <AnswersList items={justifications} compact />
      </div>
    </Sheet>
  )
}
