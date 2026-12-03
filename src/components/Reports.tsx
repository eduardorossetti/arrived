import { AULA, ESTACAO1, RELATORIO, VOTO } from '../lib/content'
import { generateObserverSkeleton } from '../lib/encomenda'
import { formatAvg, formatDelay, pct, TARGET_PRODUCT_ID } from '../lib/game'
import { classReport, formatLessonBreakdown, type ReportRow, studentReport } from '../lib/report'
import { References } from './docs'
import { Bar, BloomRail, Code, Sheet } from './ui'

const score = (v: number | null) => (v === null ? 'Sem envio' : pct(v))
const verdict = (v: boolean | null) => (v === null ? 'Sem envio' : v ? '✔ Correto' : '✘ Rever')

export function StudentReport({
  name,
  rows,
  feira,
}: {
  name: string
  rows: ReportRow[]
  feira?: { assinou: number; disparou: number; recebeu: number } | null
}) {
  const r = studentReport(rows)
  return (
    <section className="student-report sheet">
      <h2>{RELATORIO.titulo}</h2>
      <p>
        {name} · {AULA.disciplina} · {AULA.curso}
      </p>
      <div className="report-metrics">
        <div>
          <h3>Jogo “Chegou?” (Entender)</h3>
          <ul className="report-game-list">
            <li>
              <b>Rodada 1 — Ir à loja:</b>{' '}
              {r.r1
                ? `${r.r1.visitas} visitas em vão · ${r.r1.atraso_ms !== null ? `atraso ${formatDelay(r.r1.atraso_ms)}` : r.r1.esgotado ? 'esgotado (chegou tarde)' : 'não comprou'} · ${r.gameScore.r1} pts`
                : 'Sem envio'}
            </li>
            <li>
              <b>Rodada 2 — A loja avisa todo mundo:</b>{' '}
              {r.r2
                ? `${r.r2.inuteis} avisos inúteis · ${r.r2.certo ? `atraso ${formatDelay(r.r2.atraso_ms)}` : r.r2.comprou ? 'comprou errado' : 'não comprou'} · ${r.gameScore.r2} pts`
                : 'Sem envio'}
            </li>
            <li>
              <b>Rodada 3 — Assinatura:</b>{' '}
              {r.r3
                ? `${
                    r.r3.assinou === TARGET_PRODUCT_ID
                      ? `assinou Nébula · ${r.r3.atraso_ms !== null ? `atraso ${formatDelay(r.r3.atraso_ms)}` : 'não comprou'}`
                      : 'não assinou o Nébula'
                  } · ${r.gameScore.r3} pts`
                : 'Sem envio'}
            </li>
            {(r.r1 || r.r2 || r.r3) && (
              <li>
                <b>Total no jogo:</b> {r.gameScore.total} pts
              </li>
            )}
          </ul>
        </div>
        <div>
          <h3>Estações e criação</h3>
          <ul className="report-game-list">
            <li>
              <b>Estação 1 (Aplicar):</b>{' '}
              {r.e1 ? `${r.e1.hits}/${r.e1.total} (${pct(r.e1.ratio)}) · ${r.lessonScore.e1} pts` : 'Sem envio'}
            </li>
            <li>
              <b>Estação 2 (Analisar):</b> {r.e2 !== null ? `${verdict(r.e2)} · ${r.lessonScore.e2} pts` : 'Sem envio'}
            </li>
            <li>
              <b>Estação 3 (Avaliar):</b> {r.e3 !== null ? `${verdict(r.e3)} · ${r.lessonScore.e3} pts` : 'Sem envio'}
            </li>
            <li>
              <b>Encomenda (Criar):</b> {r.order ? `Publicado no mural · ${r.lessonScore.encomenda} pts` : 'Sem envio'}
            </li>
            {feira && (
              <li>
                <b>Feira de Observers:</b> Assinou {feira.assinou} Observers · Disparou {feira.disparou} · Recebeu{' '}
                {feira.recebeu}
              </li>
            )}
          </ul>
        </div>
      </div>
      <div className="report-total-bar">
        <b>Total na aula: {r.lessonScore.total} pts</b>
        <span>{formatLessonBreakdown(r.lessonScore)}</span>
      </div>
      <div className="report-responses">
        <p>
          <b>Sua palavra:</b> {r.word || 'Sem envio'}
        </p>
        <p>
          <b>Seu palpite:</b> {r.guess || 'Sem envio'}
          {r.guessFeedback && <span className="report-feedback-inline"> — {r.guessFeedback.text}</span>}
        </p>
      </div>
      <div className="report-order">
        <h3>Seu padrão Observer</h3>
        {r.order ? <Code>{generateObserverSkeleton(r.order)}</Code> : <p>Sem publicação registrada.</p>}
      </div>
      <BloomRail phase="relatorio" />
      <ul className="report-levels">
        {r.bloom.map((b) => (
          <li key={b.level}>
            <b>{b.level}</b>
            <div className="report-level-body">
              <span>{b.text}</span>
              {b.notes.length > 0 && (
                <ul className="report-notes">
                  {b.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        ))}
      </ul>
      <p className="closing-line">{RELATORIO.frase}</p>
      <References />
    </section>
  )
}

export function ClassReport({ rows, names }: { rows: ReportRow[]; names?: ReadonlyMap<string, string> }) {
  const r = classReport(rows, names)
  const top5 = r.lessonScores.leaderboard.slice(0, 5)
  const topScore = top5[0]?.total ?? 0
  return (
    <Sheet title={RELATORIO.titulo}>
      <div className="cards3">
        <article className="stat-card">
          <small>Visitando a loja</small>
          <h3>Rodada 1 — Ir à loja</h3>
          <p className="mid-number">{formatAvg(r.r1.mediaVisitas)} visitas/aluno</p>
          <p className="hint">
            Tempo médio até comprar: {formatDelay(r.r1.mediaAtrasoMs)} · {r.r1.compraram}/{r.r1.total} compraram ·
            Média: {formatAvg(r.gameScores.r1Mean)} pts
          </p>
        </article>
        <article className="stat-card">
          <small>Enviando spam</small>
          <h3>Rodada 2 — A loja avisa todo mundo</h3>
          <p className="mid-number">{formatAvg(r.r2.mediaInuteis)} inúteis/aluno</p>
          <p className="hint">
            Tempo médio até comprar: {formatDelay(r.r2.mediaAtrasoMs)} · {r.r2.compraramErrado} errado(s) · Média:{' '}
            {formatAvg(r.gameScores.r2Mean)} pts
          </p>
        </article>
        <article className="stat-card stat-card-highlight">
          <small>Mecanismo de assinatura (Observer)</small>
          <h3>Rodada 3 — Assinatura</h3>
          <p className="mid-number">{formatDelay(r.r3.mediaAtrasoMs)} até comprar (média)</p>
          <p className="hint">
            0 visitas · {r.r3.compraram}/{r.r3.total} compraram · Média: {formatAvg(r.gameScores.r3Mean)} pts
          </p>
        </article>
      </div>

      {top5.length > 0 && (
        <div className="report-votes">
          <h3>Placar acumulado da aula (Top 5)</h3>
          <ol className="podium report-podium">
            {top5.map((p) => {
              const rank = 1 + r.lessonScores.leaderboard.filter((e) => e.total > p.total).length
              const isChamp = topScore > 0 && p.total === topScore
              return (
                <li key={p.userId} className={isChamp ? 'champion-row' : undefined}>
                  <span className="podium-rank">{isChamp ? '★' : `${rank}º`}</span>
                  <b>
                    {p.name}
                    {isChamp ? ' · Campeão' : ''}
                  </b>
                  <span className="podium-meta">
                    {formatLessonBreakdown(p)} · <b>{p.total} pts</b>
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
      )}

      {r.votes.total > 0 && (
        <div className="report-votes">
          <h3>Decisão da turma para a loja ({r.votes.total} votos)</h3>
          {VOTO.opcoes.map((o, i) => (
            <Bar key={o.id} label={o.nome} value={r.votes.counts[i]} total={r.votes.total} correct={o.id === 3} />
          ))}
        </div>
      )}

      <div className="cards3 report-summary">
        <article>
          <h3>Estação 1 — Aplicar</h3>
          <p className="mid-number">{score(r.e1.correct)}</p>
          <p>
            {r.e1.count} envios · acertaram {ESTACAO1.perguntas.length}/{ESTACAO1.perguntas.length}
          </p>
          {r.e1.mean !== null && (
            <p className="hint">
              Média de acertos: {pct(r.e1.mean)} · Média: {formatAvg(r.lessonScores.e1Mean)} pts
            </p>
          )}
        </article>
        <article>
          <h3>Estação 2 — Analisar</h3>
          <p className="mid-number">{score(r.e2.correct)}</p>
          <p>{r.e2.count} envios · gabarito completo</p>
          {r.lessonScores.e2Mean !== null && <p className="hint">Média: {formatAvg(r.lessonScores.e2Mean)} pts</p>}
        </article>
        <article>
          <h3>Estação 3 — Avaliar</h3>
          <p className="mid-number">{score(r.e3.correct)}</p>
          <p>{r.e3.count} envios · aprovaram Proposta B</p>
          {r.lessonScores.e3Mean !== null && <p className="hint">Média: {formatAvg(r.lessonScores.e3Mean)} pts</p>}
        </article>
      </div>

      <p className="lead">
        {r.orders} modelo(s) Observer publicado(s) no mural{' '}
        {r.lessonScores.encomendaMean !== null && (
          <small>(Média: {formatAvg(r.lessonScores.encomendaMean)} pts · +50 pts por publicação)</small>
        )}
      </p>
      <p className="closing-line">{RELATORIO.frase}</p>
      <References />
    </Sheet>
  )
}
