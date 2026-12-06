import { useTranslation } from 'react-i18next'

import { formatOrdinal, useLesson } from '../i18n/lesson'
import { STATION1 } from '../lib/content'
import { formatAvg, formatDelay, pct, TARGET_PRODUCT_ID } from '../lib/game'
import { generateObserverSkeleton } from '../lib/order'
import { classReport, formatLessonBreakdown, type ReportRow, studentReport } from '../lib/report'
import { References } from './docs'
import { Bar, BloomRail, Code, Sheet } from './ui'

export function StudentReport({
  name,
  rows,
  fair,
}: {
  name: string
  rows: ReportRow[]
  fair?: { subscribed: number; triggered: number; received: number } | null
}) {
  const { t } = useTranslation('report')
  const lesson = useLesson()
  const r = studentReport(rows)
  const none = t('common:no_submission')
  const verdict = (v: boolean | null) =>
    v === null ? none : v ? t('common:verdict_correct') : t('common:verdict_review')
  const delayOr = (delayMs: number | null, fallback: string) =>
    delayMs !== null ? t('delay_val', { delay: formatDelay(delayMs) }) : fallback
  return (
    <section className="student-report sheet">
      <h2>{lesson.report.title}</h2>
      <p>
        {name} · {lesson.meta.subject} · {lesson.meta.course}
      </p>
      <div className="report-metrics">
        <div>
          <h3>{t('game_heading')}</h3>
          <ul className="report-game-list">
            <li>
              <b>{t('r1_label')}</b>{' '}
              {r.r1
                ? `${t('wasted_visits_count', { count: r.r1.visits })} · ${delayOr(r.r1.delay_ms, r.r1.sold_out ? t('sold_out_late') : t('did_not_buy'))} · ${r.gameScore.r1} ${t('common:pts_short')}`
                : none}
            </li>
            <li>
              <b>{t('r2_label')}</b>{' '}
              {r.r2
                ? `${t('useless_alerts_count', { count: r.r2.wasted })} · ${r.r2.correct ? t('delay_val', { delay: formatDelay(r.r2.delay_ms) }) : r.r2.bought ? t('wrong_purchase') : t('did_not_buy')} · ${r.gameScore.r2} ${t('common:pts_short')}`
                : none}
            </li>
            <li>
              <b>{t('r3_label')}</b>{' '}
              {r.r3
                ? `${
                    r.r3.subscribed === TARGET_PRODUCT_ID
                      ? `${t('sub_nebula')} · ${delayOr(r.r3.delay_ms, t('did_not_buy'))}`
                      : t('not_sub_nebula')
                  } · ${r.gameScore.r3} ${t('common:pts_short')}`
                : none}
            </li>
            {(r.r1 || r.r2 || r.r3) && (
              <li>
                <b>{t('game_total_label')}</b> {r.gameScore.total} {t('common:pts_short')}
              </li>
            )}
          </ul>
        </div>
        <div>
          <h3>{t('stations_heading')}</h3>
          <ul className="report-game-list">
            <li>
              <b>{t('s1_label')}</b>{' '}
              {r.e1
                ? `${r.e1.hits}/${r.e1.total} (${pct(r.e1.ratio)}) · ${r.lessonScore.e1} ${t('common:pts_short')}`
                : none}
            </li>
            <li>
              <b>{t('s2_label')}</b>{' '}
              {r.e2 !== null ? `${verdict(r.e2)} · ${r.lessonScore.e2} ${t('common:pts_short')}` : none}
            </li>
            <li>
              <b>{t('s3_label')}</b>{' '}
              {r.e3 !== null ? `${verdict(r.e3)} · ${r.lessonScore.e3} ${t('common:pts_short')}` : none}
            </li>
            <li>
              <b>{t('model_label')}</b>{' '}
              {r.order ? `${t('published_gallery')} · ${r.lessonScore.order} ${t('common:pts_short')}` : none}
            </li>
            {fair && (
              <li>
                <b>{t('fair_label')}</b>{' '}
                {t('fair_summary', {
                  subscribed: fair.subscribed,
                  observerWord: fair.subscribed === 1 ? t('observer_one') : t('observer_other'),
                  triggered: fair.triggered,
                  received: fair.received,
                })}
              </li>
            )}
          </ul>
        </div>
      </div>
      <div className="report-total-bar">
        <b>{t('lesson_total', { total: r.lessonScore.total })}</b>
        <span>{formatLessonBreakdown(r.lessonScore)}</span>
      </div>
      <div className="report-responses">
        <p>
          <b>{t('your_word')}</b> {r.word || none}
        </p>
        <p>
          <b>{t('your_guess')}</b> {r.guess || none}
          {r.guessFeedback && <span className="report-feedback-inline"> — {r.guessFeedback.text}</span>}
        </p>
      </div>
      <div className="report-order">
        <h3>{t('your_observer_heading')}</h3>
        {r.order ? <Code>{generateObserverSkeleton(r.order)}</Code> : <p>{t('no_publication')}</p>}
      </div>
      <BloomRail phase="report" />
      <ul className="report-levels">
        {r.bloom.map((b) => (
          <li key={b.level}>
            <b>{t(`phases:bloom.${b.level}`)}</b>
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
      <p className="closing-line">{lesson.report.closing}</p>
      <References />
    </section>
  )
}

export function ClassReport({ rows, names }: { rows: ReportRow[]; names?: ReadonlyMap<string, string> }) {
  const { t } = useTranslation('report')
  const lesson = useLesson()
  const r = classReport(rows, names)
  const score = (v: number | null) => (v === null ? t('common:no_submission') : pct(v))
  const top5 = r.lessonScores.leaderboard.slice(0, 5)
  const topScore = top5[0]?.total ?? 0
  return (
    <Sheet title={lesson.report.title}>
      <div className="cards3">
        <article className="stat-card">
          <small>{t('class_r1_small')}</small>
          <h3>{t('phases:r1')}</h3>
          <p className="mid-number">{t('class_r1_visits_student', { avg: formatAvg(r.r1.meanVisits) })}</p>
          <p className="hint">
            {t('class_r1_hint', {
              delay: formatDelay(r.r1.meanDelayMs),
              bought: r.r1.boughtCount,
              total: r.r1.total,
              pts: formatAvg(r.gameScores.r1Mean),
            })}
          </p>
        </article>
        <article className="stat-card">
          <small>{t('class_r2_small')}</small>
          <h3>{t('phases:r2')}</h3>
          <p className="mid-number">{t('class_r2_useless_student', { avg: formatAvg(r.r2.meanWasted) })}</p>
          <p className="hint">
            {t('class_r2_hint', {
              delay: formatDelay(r.r2.meanDelayMs),
              wrong: r.r2.boughtWrongCount,
              pts: formatAvg(r.gameScores.r2Mean),
            })}
          </p>
        </article>
        <article className="stat-card stat-card-highlight">
          <small>{t('class_r3_small')}</small>
          <h3>{t('phases:r3')}</h3>
          <p className="mid-number">{t('class_r3_delay', { delay: formatDelay(r.r3.meanDelayMs) })}</p>
          <p className="hint">
            {t('class_r3_hint', { bought: r.r3.boughtCount, total: r.r3.total, pts: formatAvg(r.gameScores.r3Mean) })}
          </p>
        </article>
      </div>

      {top5.length > 0 && (
        <div className="report-votes">
          <h3>{t('class_leaderboard_title')}</h3>
          <ol className="podium report-podium">
            {top5.map((p) => {
              const rank = 1 + r.lessonScores.leaderboard.filter((e) => e.total > p.total).length
              const isChamp = topScore > 0 && p.total === topScore
              return (
                <li key={p.userId} className={isChamp ? 'champion-row' : undefined}>
                  <span className="podium-rank">{isChamp ? '★' : formatOrdinal(rank)}</span>
                  <b>
                    {p.name}
                    {isChamp ? ` · ${t('common:champion')}` : ''}
                  </b>
                  <span className="podium-meta">
                    {formatLessonBreakdown(p)} ·{' '}
                    <b>
                      {p.total} {t('common:pts_short')}
                    </b>
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
      )}

      {r.votes.total > 0 && (
        <div className="report-votes">
          <h3>
            {t('class_decision_title', {
              count: r.votes.total,
              voteWord: r.votes.total === 1 ? t('vote_one') : t('vote_other'),
            })}
          </h3>
          {lesson.vote.options.map((o, i) => (
            <Bar key={o.id} label={o.name} value={r.votes.counts[i]} total={r.votes.total} correct={o.id === 3} />
          ))}
        </div>
      )}

      <div className="cards3 report-summary">
        <article>
          <h3>{t('class_s1_title')}</h3>
          <p className="mid-number">{score(r.e1.correct)}</p>
          <p>{t('class_s1_sub', { count: r.e1.count, total: STATION1.questions.length })}</p>
          {r.e1.mean !== null && (
            <p className="hint">{t('class_s1_hint', { acc: pct(r.e1.mean), pts: formatAvg(r.lessonScores.e1Mean) })}</p>
          )}
        </article>
        <article>
          <h3>{t('class_s2_title')}</h3>
          <p className="mid-number">{score(r.e2.correct)}</p>
          <p>{t('class_s2_sub', { count: r.e2.count })}</p>
          {r.lessonScores.e2Mean !== null && (
            <p className="hint">{t('avg_pts_hint', { pts: formatAvg(r.lessonScores.e2Mean) })}</p>
          )}
        </article>
        <article>
          <h3>{t('class_s3_title')}</h3>
          <p className="mid-number">{score(r.e3.correct)}</p>
          <p>{t('class_s3_sub', { count: r.e3.count })}</p>
          {r.lessonScores.e3Mean !== null && (
            <p className="hint">{t('avg_pts_hint', { pts: formatAvg(r.lessonScores.e3Mean) })}</p>
          )}
        </article>
      </div>

      <p className="lead">
        {t('class_models', { count: r.orders })}{' '}
        {r.lessonScores.orderMean !== null && (
          <small>{t('class_models_mean_hint', { pts: formatAvg(r.lessonScores.orderMean) })}</small>
        )}
      </p>
      <p className="closing-line">{lesson.report.closing}</p>
      <References />
    </Sheet>
  )
}
