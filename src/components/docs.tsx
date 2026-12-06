import { useTranslation } from 'react-i18next'

import { useLesson } from '../i18n/lesson'
import { REFERENCES } from '../lib/content'
import { DialogBox } from './retro/DialogBox'
import { PixelSprite } from './retro/PixelSprite'
import { RetroStage } from './retro/RetroStage'
import { NEBULA, SPRITE_PALETTE, STORE_FRONT } from './retro/sprites'
import { Code, Sheet } from './ui'

export function OpeningStore({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation()
  const lesson = useLesson()
  const goalsContent = (
    <>
      <h3>{lesson.ui.courseObjectives}</h3>
      <ul>
        {lesson.opening.courseObjectives.map((obj) => (
          <li key={obj}>{obj}</li>
        ))}
      </ul>
      <h3 className="bloom-goals-title">{lesson.ui.lessonLevels}</h3>
      <ol className="bloom-goals">
        {lesson.opening.objectivesBloom.map((o, i) => (
          <li key={o.level}>
            <strong>
              {i + 1}. {t(`phases:bloom.${o.level}`)}:
            </strong>{' '}
            {o.text}
          </li>
        ))}
      </ol>
    </>
  )

  return (
    <RetroStage
      kicker={lesson.opening.subject}
      title={lesson.opening.topic}
      className={compact ? 'opening-stage opening-stage-compact' : 'opening-stage'}
    >
      <figure className="retro-opening-scene" aria-label={lesson.docs.openingAria}>
        <div className="retro-opening-sprites">
          <div className="retro-shop-wrap">
            <PixelSprite
              art={STORE_FRONT}
              palette={SPRITE_PALETTE}
              scale={compact ? 2 : 3}
              title={lesson.docs.storefrontTitle}
            />
          </div>
          <div className="retro-showcase-box">
            <span className="retro-soon-badge">{lesson.docs.comingSoonBadge}</span>
            <PixelSprite
              art={NEBULA}
              palette={SPRITE_PALETTE}
              scale={compact ? 2 : 3}
              title={lesson.docs.nebulaTitle}
            />
            <span className="retro-showcase-name">{lesson.docs.nebulaName}</span>
          </div>
        </div>
        <div className="retro-ground-strip" aria-hidden="true" />
      </figure>
      <DialogBox speaker={lesson.docs.storeSpeaker} text={lesson.docs.storeLine} className="opening-dialog" />
      <p className="lead opening-relato">{lesson.opening.story}</p>
      <p className="opening-chamada">{lesson.opening.call}</p>
      {compact ? (
        <details open className="discipline-goals discipline-goals-collapsible">
          <summary className="discipline-goals-summary">{lesson.ui.courseAndLessonGoals}</summary>
          <div className="discipline-goals-body">{goalsContent}</div>
        </details>
      ) : (
        <div className="discipline-goals">{goalsContent}</div>
      )}
    </RetroStage>
  )
}

function linkifyReference(ref: string) {
  const match = ref.match(/(https?:\/\/\S+)/)
  if (!match) return ref
  const url = match[1]
  const idx = ref.indexOf(url)
  return (
    <>
      {ref.slice(0, idx)}
      <a href={url} target="_blank" rel="noopener noreferrer">
        {url}
      </a>
      {ref.slice(idx + url.length)}
    </>
  )
}

export function References() {
  return (
    <footer className="source">
      <ul>
        {REFERENCES.map((r) => (
          <li key={r}>{linkifyReference(r)}</li>
        ))}
      </ul>
    </footer>
  )
}

/** Light card for Refactoring.Guru illustrations (always on a white background, no color inversion). */
export function RgFigure({
  src,
  alt,
  caption,
  className = '',
}: {
  src: string
  alt: string
  caption: string
  className?: string
}) {
  return (
    <figure className={`rg-card ${className}`.trim()}>
      <div className="rg-img-wrap">
        <img src={src} alt={alt} loading="lazy" />
      </div>
      <figcaption className="rg-caption">{caption}</figcaption>
    </figure>
  )
}

/** Required Refactoring.Guru credit on every screen that shows images from the page. */
export function RgCredit({ extra, compact = false }: { extra?: string; compact?: boolean }) {
  const lesson = useLesson()
  return (
    <footer className={`rg-credit ${compact ? 'rg-credit-compact' : ''}`.trim()}>
      <span>
        {lesson.docs.rgCreditPrefix}{' '}
        <a href={lesson.docs.rgUrl} target="_blank" rel="noopener noreferrer">
          {lesson.docs.rgLabel}
        </a>
        {extra ? ` · ${extra}` : ''}
      </span>
    </footer>
  )
}

export function ObserverTheory({
  mode = 'student',
  frame = 0,
  onToggleFrame,
}: {
  mode?: 'host' | 'student'
  frame?: 0 | 1
  onToggleFrame?: () => void
}) {
  const lesson = useLesson()
  const gamma = lesson.diagnosis.extraSource
  const sheetClass =
    mode === 'host'
      ? 'theory-sheet theory-host-sheet result-sheet'
      : 'theory-sheet theory-host-sheet theory-student-sheet result-sheet'

  return (
    <Sheet className={sheetClass}>
      <div className="theory-head-bar">
        <div>
          <p className="kicker theory-kicker">{frame === 0 ? lesson.docs.frame1Kicker : lesson.docs.frame2Kicker}</p>
          <h2 className="sheet-title">{lesson.diagnosis.title}</h2>
        </div>
        {mode === 'host' && onToggleFrame && (
          <button
            type="button"
            className={frame === 0 ? 'primary rg-frame-btn' : 'ghost rg-frame-btn'}
            onClick={onToggleFrame}
          >
            {frame === 0 ? lesson.docs.nextFrame : lesson.docs.prevFrame}
          </button>
        )}
      </div>

      {frame === 0 ? (
        <div className="theory-frame-grid theory-frame-problem">
          <div className="theory-problem-col">
            <div className="theory-two-figs">
              <RgFigure
                src="/img/refactoring-guru/problema-visitar-loja.png"
                alt={lesson.docs.altR1}
                caption={lesson.docs.capR1}
                className="rg-card-fill"
              />
              <RgFigure
                src="/img/refactoring-guru/problema-spam.png"
                alt={lesson.docs.altR2}
                caption={lesson.docs.capR2}
                className="rg-card-fill"
              />
            </div>
          </div>
          <div className="theory-bridge-col">
            <div className="theory-rounds-stack">
              {lesson.diagnosis.rounds.map((c) => (
                <article key={c.round} className="concept theory-round-compact">
                  <small>{c.round}</small>
                  <h3>{c.name}</h3>
                  <p>{c.text}</p>
                </article>
              ))}
            </div>
            <RgFigure
              src="/img/refactoring-guru/analogia-comic.png"
              alt={lesson.docs.altAnalogy}
              caption={lesson.docs.capAnalogy}
              className="rg-card-analogy"
            />
          </div>
        </div>
      ) : (
        <div className="theory-frame-solution">
          <blockquote className="answer-key rg-quote">
            <p>{lesson.diagnosis.purpose}</p>
          </blockquote>
          <div className="theory-solution-grid">
            <div className="theory-solution-left">
              <RgFigure
                src="/img/refactoring-guru/solucao-assinatura.png"
                alt={lesson.docs.altMechanism}
                caption={lesson.docs.capMechanism}
                className="rg-card-sub"
              />
              <ul className="theory-mech-list">
                {lesson.diagnosis.mechanism.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="theory-solution-right">
              <RgFigure
                src="/img/refactoring-guru/solucao-notificacao.png"
                alt={lesson.docs.altNotify}
                caption={lesson.docs.capNotify}
                className="rg-card-fill"
              />
            </div>
          </div>
        </div>
      )}

      <RgCredit extra={gamma} compact />
    </Sheet>
  )
}

export function ObjectiveReveal() {
  const lesson = useLesson()
  return (
    <Sheet kicker={lesson.docs.objectiveKicker} title={lesson.objective.title} className="objective-sheet result-sheet">
      <div className="objective-hero">
        <div className="answer-key objective-main-key">
          <p>{lesson.objective.lesson}</p>
        </div>
        <RgFigure
          src="/img/refactoring-guru/observer.png"
          alt={lesson.docs.altObserver}
          caption={lesson.docs.capObserver}
          className="rg-card-objective"
        />
      </div>
      <div className="discipline-goals">
        <h3>{lesson.docs.courseObjectivesHeading(lesson.opening.subject)}</h3>
        <ul>
          {lesson.opening.courseObjectives.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
      <RgCredit compact />
    </Sheet>
  )
}

export function PaperCard({ compact = false }: { compact?: boolean }) {
  const lesson = useLesson()
  const a = lesson.station2.paper
  return (
    <div className={`paper-card${compact ? ' paper-card-compact' : ''}`}>
      <p className="paper-source-label">{a.sourceLabel}</p>
      <p className="paper-cite">{a.citation}</p>
      <p className="paper-primary-link">
        <a className="paper-pdf-btn" href={a.pdfUrl} target="_blank" rel="noopener noreferrer">
          {a.pdfLabel} ↗
        </a>
      </p>
      <p className="paper-links hint">
        {lesson.docs.doiLabel}{' '}
        <a href={a.doiUrl} target="_blank" rel="noopener noreferrer">
          {a.doiUrl}
        </a>
      </p>
    </div>
  )
}

export function ArticleExcerpt({ compact = false }: { compact?: boolean }) {
  const { i18n } = useTranslation()
  const lesson = useLesson()
  const excerpt = lesson.station2.excerpt
  return (
    <aside className={`article-excerpt${compact ? ' article-excerpt-compact' : ''}`}>
      <div className="article-excerpt-head">
        <h3 className="article-excerpt-title">{excerpt.local}</h3>
      </div>
      <div className="article-excerpt-body">
        {excerpt.paragraphs.map(({ text: paragraph, highlight }) => {
          const classes = [
            'article-excerpt-item',
            compact ? 'article-excerpt-item-compact' : '',
            highlight ? 'article-excerpt-item-highlight' : '',
          ]
            .filter(Boolean)
            .join(' ')
          return (
            <div key={paragraph.slice(0, 48)} className={classes}>
              <p className="article-excerpt-text" lang={i18n.language}>
                {paragraph}
              </p>
            </div>
          )
        })}
      </div>
    </aside>
  )
}

export function StationPrompt({ id, host = false }: { id: 'e1' | 'e2' | 'e3'; host?: boolean }) {
  const lesson = useLesson()
  if (id === 'e1') {
    return (
      <>
        <p className="lead">{lesson.station1.prompt}</p>
        {host && (
          <div className="cards2 e1-prompt-grid">
            {lesson.station1.questions.map((q, i) => (
              <article key={q.id} className="concept">
                <small>{lesson.ui.roleN(i + 1)}</small>
                <h3>{q.label}</h3>
                <p className="hint">{q.options.map((o) => o.text).join(' · ')}</p>
              </article>
            ))}
          </div>
        )}
      </>
    )
  }
  if (id === 'e2') {
    return (
      <div className={`e2-prompt${host ? ' e2-prompt-host' : ''}`}>
        <PaperCard compact={host} />
        <p className="lead">{lesson.station2.prompt}</p>
        <ArticleExcerpt compact={host} />
        {host && (
          <div className="cards2 e2-host-questions">
            <article className="concept">
              <h3>{lesson.station2.question}</h3>
              <p className="hint">{lesson.station2.options.map((o) => o.name).join(' · ')}</p>
              <p className="hint">{lesson.station2.hostHint}</p>
            </article>
          </div>
        )}
      </div>
    )
  }
  if (host) {
    return (
      <>
        <p className="lead e3-host-lead">{lesson.station3.prompt}</p>
        <div className="cards2 e3-host-cards">
          {lesson.station3.proposals.map((o) => (
            <article key={o.id} className="e3-host-card">
              <h3>{o.title}</h3>
              <pre className="code e3-host-code">{o.code}</pre>
            </article>
          ))}
        </div>
        <p className="e3-host-question">{lesson.station3.question}</p>
      </>
    )
  }
  return (
    <>
      <p className="lead">{lesson.station3.prompt}</p>
      <div className="cards2 e3-cards">
        {lesson.station3.proposals.map((o) => (
          <article key={o.id} className="e3-card">
            <h3>{o.title}</h3>
            <Code>{o.code}</Code>
          </article>
        ))}
      </div>
      <p>{lesson.station3.question}</p>
    </>
  )
}

export function PlatformReveal() {
  const lesson = useLesson()
  return (
    <Sheet kicker={lesson.reveal.kicker} title={lesson.reveal.title} className="reveal-sheet">
      <p className="lead">{lesson.reveal.line}</p>
      <Code big>{lesson.reveal.code}</Code>
      <div className="cards3 reveal-roles">
        {lesson.reveal.roles.map((p) => (
          <article key={p.role} className="concept">
            <h3>{p.role}</h3>
            <p>{p.value}</p>
          </article>
        ))}
      </div>
    </Sheet>
  )
}

export function E2Explanation() {
  const lesson = useLesson()
  return (
    <div className="e2-explanation">
      <p className="e2-explanation-intro">{lesson.station2.explanation}</p>
      <ul className="e2-explanation-list">
        {lesson.station2.explanationItems.map((item) => (
          <li key={item.name} className={item.guaranteed ? 'e2-exp-ok' : 'e2-exp-no'}>
            <span className="e2-exp-mark" aria-hidden="true">
              {item.guaranteed ? '✔' : '✘'}
            </span>
            <span>
              <b>{item.name}:</b> {item.definition} <b>{item.round3.slice(0, item.round3.indexOf(':') + 1)}</b>
              {item.round3.slice(item.round3.indexOf(':') + 1)}
            </span>
          </li>
        ))}
      </ul>
      <p className="e2-explanation-note">{lesson.station2.explanationNote}</p>
    </div>
  )
}
