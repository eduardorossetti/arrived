import { useTranslation } from 'react-i18next'

import { useLesson } from '../i18n/lesson'
import {
  extractTextAnswers,
  namedSubs,
  summarizeE1,
  summarizeE2,
  summarizeE3,
  summarizeVotes,
  type TextAnswerItem,
} from '../lib/classStats'
import { STATION1 } from '../lib/content'
import { analyzeR1Tradeoff, formatAvg, formatDelay, pct, summarizeR1, summarizeR2, summarizeR3 } from '../lib/game'
import { RgCredit, RgFigure } from './docs'
import { RetroStage } from './retro/RetroStage'
import { RoundCompareChart } from './retro/RoundCompareChart'
import { Bar, Sheet } from './ui'

import type { Submission } from '../lib/room'

function ClassJustificationsHeading() {
  const lesson = useLesson()
  return <h3>{lesson.ui.classJustifications}</h3>
}

export function WordCloud({
  words,
  compact = false,
}: {
  words: readonly { word: string; count: number }[]
  compact?: boolean
}) {
  const { t } = useTranslation('panels')
  const max = Math.max(1, ...words.map((w) => w.count))
  if (compact && words.length === 0) {
    return <p className="hint">{t('words_live')}</p>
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
  emptyText,
  compact = false,
}: {
  items: readonly TextAnswerItem[]
  emptyText?: string
  compact?: boolean
}) {
  const { t } = useTranslation('panels')
  if (items.length === 0) return <p className="hint">{emptyText ?? t('responses_empty')}</p>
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
  const { t } = useTranslation('panels')
  return (
    <table className={compact ? 'compare-table compare-table-compact' : 'compare-table'}>
      <thead>
        <tr>
          <th>{t('metric')}</th>
          <th>{t('col_r1')}</th>
          <th>{t('col_r2')}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>{t('wasted_visits_avg')}</td>
          <td>{formatAvg(s1.meanVisits)}</td>
          <td>0</td>
        </tr>
        <tr>
          <td>{t('useless_alerts_avg')}</td>
          <td>0</td>
          <td>{formatAvg(s2.meanWasted)}</td>
        </tr>
        <tr>
          <td>{t('avg_time_to_buy')}</td>
          <td>{formatDelay(s1.meanDelayMs)}</td>
          <td>{formatDelay(s2.meanDelayMs)}</td>
        </tr>
        <tr>
          <td>{t('wrong_purchases')}</td>
          <td>0</td>
          <td>{s2.boughtWrongCount}</td>
        </tr>
      </tbody>
    </table>
  )
}

export function R1OutcomeItems({
  boughtCount,
  total,
  sold_out,
  notBoughtCount,
}: {
  boughtCount: number
  total: number
  sold_out: number
  notBoughtCount: number
}) {
  const { t } = useTranslation('panels')
  const noPurchaseTimeout = Math.max(0, notBoughtCount - sold_out)
  return (
    <ul className="stat-meta-list" aria-label={t('r1_summary_aria')}>
      <li className="stat-meta-item stat-meta-ok">
        {t('bought')}{' '}
        <b>
          {boughtCount}/{total}
        </b>
      </li>
      <li className="stat-meta-item stat-meta-warn">
        {t('sold_out_colon')} <b>{sold_out}</b>
      </li>
      <li className="stat-meta-item">
        {t('no_purchase_timeout_colon')} <b>{noPurchaseTimeout}</b>
      </li>
    </ul>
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
  const { t } = useTranslation('panels')
  return (
    <RetroStage title={t('class_numbers')} className="student-class-stage student-result-class">
      <div className="cards2 stat-grid student-stat-grid">
        <article className="stat-card retro-stat-card">
          <small>{t('wasted_visits_avg')}</small>
          <p className="big-number student-big-number">{formatAvg(s.meanVisits)}</p>
          <ul className="stat-meta-list" aria-label={t('wasted_details_aria')}>
            <li className="stat-meta-item">
              {t('max_colon')} <b>{s.maxVisits ?? '—'}</b>
            </li>
            <li className="stat-meta-item">
              {t('class_total_colon')} <b>{s.totalVisits}</b>
            </li>
          </ul>
        </article>
        <article className="stat-card retro-stat-card">
          <small>{t('avg_time_to_buy')}</small>
          <p className="big-number student-big-number">{formatDelay(s.meanDelayMs)}</p>
          <R1OutcomeItems
            boughtCount={s.boughtCount}
            total={s.total}
            sold_out={s.lateCount}
            notBoughtCount={s.notBoughtCount}
          />
        </article>
      </div>
      <div className="result-insight-row student-insight-row">
        <div className="tradeoff-card retro-tradeoff-card student-tradeoff-card">
          <small className="tradeoff-kicker">{t('tradeoff_kicker')}</small>
          {tradeoff.hasData && (
            <div className="tradeoff-pills">
              <span>
                <b>{t('more_visits_colon')}</b> {formatAvg(tradeoff.moreVisits.meanVisits)} {t('visits_arrow')}{' '}
                {formatDelay(tradeoff.moreVisits.meanDelayMs)}
              </span>
              <span>
                <b>{t('fewer_visits_colon')}</b> {formatAvg(tradeoff.fewerVisits.meanVisits)} {t('visits_arrow')}{' '}
                {formatDelay(tradeoff.fewerVisits.meanDelayMs)}
              </span>
            </div>
          )}
          <p className="tradeoff-text">{tradeoff.summary}</p>
        </div>
        <RgFigure
          src="/img/refactoring-guru/problema-visitar-loja.png"
          alt={t('fig_r1_alt')}
          caption={t('fig_r1_caption')}
          className="rg-card-thumb rg-card-student-inline"
        />
      </div>
      <RgCredit compact />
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
  const { t } = useTranslation('panels')
  return (
    <RetroStage title={t('class_numbers')} className="student-class-stage student-result-class">
      <div className="cards2 stat-grid student-stat-grid">
        <article className="stat-card retro-stat-card">
          <small>{t('useless_alerts_avg')}</small>
          <p className="big-number student-big-number">{formatAvg(s2.meanWasted)}</p>
          <ul className="stat-meta-list" aria-label={t('useless_details_aria')}>
            <li className="stat-meta-item">
              {t('class_noise_total_colon')} <b>{s2.totalWasted}</b>
            </li>
          </ul>
        </article>
        <article className="stat-card retro-stat-card">
          <small>{t('avg_time_to_buy_correct')}</small>
          <p className="big-number student-big-number">{formatDelay(s2.meanDelayMs)}</p>
          <ul className="stat-meta-list" aria-label={t('r2_summary_aria')}>
            <li className="stat-meta-item stat-meta-warn">
              {t('wrong_purchases_colon')} <b>{s2.boughtWrongCount}</b>
            </li>
            <li className="stat-meta-item">
              {t('did_not_buy_colon')} <b>{s2.notBoughtCount}</b>
            </li>
          </ul>
        </article>
      </div>
      <div className="result-insight-row student-insight-row">
        <div className="stat-card retro-stat-card compare-card student-compare-card">
          <h3>{t('r1_vs_r2')}</h3>
          <R1vsR2Table s1={s1} s2={s2} compact />
        </div>
        <RgFigure
          src="/img/refactoring-guru/problema-spam.png"
          alt={t('fig_r2_alt')}
          caption={t('fig_r2_caption')}
          className="rg-card-thumb rg-card-student-inline"
        />
      </div>
      <RgCredit compact />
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
  const { t } = useTranslation('panels')
  return (
    <RetroStage title={t('class_comparison')} className="student-class-stage student-result-class">
      <RoundCompareChart
        compact
        visits={{ r1: s1.meanVisits, r2: 0, r3: 0 }}
        wasted={{ r1: 0, r2: s2.meanWasted, r3: s3.meanWasted }}
        delayMs={{ r1: s1.meanDelayMs, r2: s2.meanDelayMs, r3: s3.meanDelayMs }}
        r2Errors={s2.boughtWrongCount}
        r3Bought={s3.boughtCount}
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
  const justifications = extractTextAnswers(subs, 'vote', names, 'justification')
  const { t } = useTranslation('panels')
  return (
    <Sheet title={t('class_vote')} className="student-class-sheet student-result-vote-results">
      <div className="student-vote-bars">
        {summary.options.map((o) => (
          <Bar key={o.id} label={o.name} value={o.count} total={summary.total} correct={o.correct} />
        ))}
      </div>
      <p className="hint student-class-count">{t('voted_of_short', { voted: summary.total, total: totalPlayers })}</p>
      <div className="student-subpanel">
        <ClassJustificationsHeading />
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
  phase: 'e1_result' | 'e2_result' | 'e3_result'
  subs: readonly Submission[]
  names: ReadonlyMap<string, string>
}) {
  const { t } = useTranslation('panels')
  const lesson = useLesson()
  if (phase === 'e1_result') {
    const s = summarizeE1(subs)
    return (
      <Sheet title={t('class_performance')} className="student-class-sheet student-result-class">
        <p className="hint student-class-count">
          {s.total > 0 ? (
            <>
              <b>{pct(s.allCorrectRatio)}</b>{' '}
              {t('e1_all_right', { count: STATION1.questions.length, correct: s.allCorrect, total: s.total })}
            </>
          ) : (
            t('no_class_subs')
          )}
        </p>
        <div className="cards2 e1-bars-grid student-station-grid">
          {s.questions.map((q) => (
            <article key={q.id} className="stat-card e1-q-result">
              <h3>{q.label}</h3>
              <div className="e1-q-bars">
                {q.options.map((o) => (
                  <Bar key={o.id} label={o.text} value={o.count} total={s.total} correct={o.correct} />
                ))}
              </div>
            </article>
          ))}
        </div>
      </Sheet>
    )
  }

  if (phase === 'e2_result') {
    const s = summarizeE2(subs)
    const justifications = extractTextAnswers(subs, 'e2', names, 'justification')
    return (
      <Sheet title={t('class_performance')} className="student-class-sheet student-result-class">
        <p className="hint student-class-count">
          {t('class_responses', { count: s.total, total: s.total })}
          {s.total > 0 ? t('matched_key', { pct: pct(s.allCorrectRatio) }) : ''}
        </p>
        <div className="stat-card e2-single-chart">
          <h3>{t('class_selections')}</h3>
          {s.options.map((o) => (
            <Bar key={o.id} label={o.name} value={o.count} total={s.total} correct={o.correct} />
          ))}
        </div>
        {justifications.length > 0 && (
          <div className="student-subpanel">
            <ClassJustificationsHeading />
            <AnswersList items={justifications} compact />
          </div>
        )}
      </Sheet>
    )
  }

  const s = summarizeE3(subs)
  const justifications = extractTextAnswers(subs, 'e3', names, 'justification')
  return (
    <Sheet title={t('class_performance')} className="student-class-sheet student-result-class">
      <p className="hint student-class-count">{lesson.ui.classChoices(s.total)}</p>
      <div className="e3-proposals student-e3-proposals">
        {s.options.map((o) => (
          <div key={o.id} className={`e3-proposal-stat ${o.correct ? 'e3-proposal-correct' : ''}`.trim()}>
            <div className="e3-proposal-head">
              <b>
                {o.title}
                {o.correct ? ' ✓' : ''}
              </b>
              <span className="e3-proposal-pct">{pct(o.ratio)}</span>
            </div>
            <div className="bar-track e3-bar-track">
              <div className="bar-fill" style={{ width: `${o.ratio * 100}%` }} />
            </div>
            <small>{t('votes_of_total', { n: o.count, count: s.total })}</small>
          </div>
        ))}
      </div>
      <div className="student-subpanel">
        <ClassJustificationsHeading />
        <AnswersList items={justifications} compact />
      </div>
    </Sheet>
  )
}
