import { useState } from 'react'

import { ABERTURA, DIAGNOSTICO, ESTACAO1, ESTACAO2, ESTACAO3, OBJETIVO, REFERENCIAS, REVELACAO } from '../lib/content'
import { DialogBox } from './retro/DialogBox'
import { PixelSprite } from './retro/PixelSprite'
import { RetroStage } from './retro/RetroStage'
import { LOJA, NEBULA, SPRITE_PALETTE } from './retro/sprites'
import { Code, Sheet } from './ui'

export function AberturaLoja({ compact = false }: { compact?: boolean }) {
  const goalsContent = (
    <>
      <h3>Objetivos da disciplina</h3>
      <ul>
        {ABERTURA.objetivosDisciplina.map((obj) => (
          <li key={obj}>{obj}</li>
        ))}
      </ul>
      <h3 className="bloom-goals-title">Nesta aula, nível a nível</h3>
      <ol className="bloom-goals">
        {ABERTURA.objetivosBloom.map((o, i) => (
          <li key={o.nivel}>
            <strong>
              {i + 1}. {o.nivel}:
            </strong>{' '}
            {o.texto}
          </li>
        ))}
      </ol>
    </>
  )

  return (
    <RetroStage
      kicker={ABERTURA.disciplina}
      title={ABERTURA.assunto}
      className={compact ? 'abertura-stage abertura-stage-compact' : 'abertura-stage'}
    >
      <figure className="retro-opening-scene" aria-label="Cena da loja fechada com o Console Nébula na vitrine">
        <div className="retro-opening-sprites">
          <div className="retro-shop-wrap">
            <PixelSprite art={LOJA} palette={SPRITE_PALETTE} scale={compact ? 2 : 3} title="Fachada da loja fechada" />
          </div>
          <div className="retro-showcase-box">
            <span className="retro-soon-badge">EM BREVE</span>
            <PixelSprite
              art={NEBULA}
              palette={SPRITE_PALETTE}
              scale={compact ? 2 : 3}
              title="Console Nébula na vitrine"
            />
            <span className="retro-showcase-name">Nébula</span>
          </div>
        </div>
        <div className="retro-ground-strip" aria-hidden="true" />
      </figure>
      <DialogBox speaker="LOJA" text="O Nébula chega hoje. Seja o primeiro!" className="abertura-dialog" />
      <p className="lead abertura-relato">{ABERTURA.relato}</p>
      <p className="abertura-chamada">{ABERTURA.chamada}</p>
      {compact ? (
        <details open className="discipline-goals discipline-goals-collapsible">
          <summary className="discipline-goals-summary">Objetivos da disciplina e desta aula (Bloom)</summary>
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
        {REFERENCIAS.map((r) => (
          <li key={r}>{linkifyReference(r)}</li>
        ))}
      </ul>
    </footer>
  )
}

/** Cartão claro para ilustrações do Refactoring.Guru (sempre em fundo branco, sem inversão de cores). */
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

/** Crédito obrigatório do Refactoring.Guru em toda tela que exibe imagens da página. */
export function RgCredit({ extra, compact = false }: { extra?: string; compact?: boolean }) {
  return (
    <footer className={`rg-credit ${compact ? 'rg-credit-compact' : ''}`.trim()}>
      <span>
        Imagens e termos:{' '}
        <a href={DIAGNOSTICO.credito.url} target="_blank" rel="noopener noreferrer">
          Refactoring.Guru — refactoring.guru/pt-br/design-patterns/observer
        </a>
        {extra ? ` · ${extra}` : ''}
      </span>
    </footer>
  )
}

export function TeoriaObserver({
  mode = 'student',
  frame = 0,
  onToggleFrame,
}: {
  mode?: 'host' | 'student'
  frame?: 0 | 1
  onToggleFrame?: () => void
}) {
  const gamma = DIAGNOSTICO.fonteExtra
  const sheetClass =
    mode === 'host'
      ? 'theory-sheet theory-host-sheet result-sheet'
      : 'theory-sheet theory-host-sheet theory-student-sheet result-sheet'

  return (
    <Sheet className={sheetClass}>
      <div className="theory-head-bar">
        <div>
          <p className="kicker theory-kicker">
            {frame === 0 ? 'Quadro 1/2 · Problema e analogia' : 'Quadro 2/2 · Solução — Padrão Observer'}
          </p>
          <h2 className="sheet-title">{DIAGNOSTICO.titulo}</h2>
        </div>
        {mode === 'host' && onToggleFrame && (
          <button
            type="button"
            className={frame === 0 ? 'primary rg-frame-btn' : 'ghost rg-frame-btn'}
            onClick={onToggleFrame}
          >
            {frame === 0 ? 'Próximo quadro →' : '← Quadro anterior'}
          </button>
        )}
      </div>

      {frame === 0 ? (
        <div className="theory-frame-grid theory-frame-problem">
          <div className="theory-problem-col">
            <div className="theory-two-figs">
              <RgFigure
                src="/img/refactoring-guru/problema-visitar-loja.png"
                alt="Ilustração do cliente indo e voltando várias vezes à loja enquanto a placa anuncia o produto para logo"
                caption="Rodada 1 — visitando a loja: viagens inúteis"
                className="rg-card-fill"
              />
              <RgFigure
                src="/img/refactoring-guru/problema-spam.png"
                alt="Ilustração da loja enviando e-mails para todas as casas; a maioria responde QUE?! e só um cliente comemora OBA!"
                caption="Rodada 2 — enviando spam: avisos para quem não quer"
                className="rg-card-fill"
              />
            </div>
          </div>
          <div className="theory-bridge-col">
            <div className="theory-rounds-stack">
              {DIAGNOSTICO.rodadas.map((c) => (
                <article key={c.rodada} className="concept theory-round-compact">
                  <small>{c.rodada}</small>
                  <h3>{c.nome}</h3>
                  <p>{c.texto}</p>
                </article>
              ))}
            </div>
            <RgFigure
              src="/img/refactoring-guru/analogia-comic.png"
              alt="Analogia de assinaturas de revistas e jornais: o cliente assina no notebook e o entregador entrega apenas na casa assinante"
              caption="Assinaturas de revistas e jornais"
              className="rg-card-analogy"
            />
          </div>
        </div>
      ) : (
        <div className="theory-frame-solution">
          <blockquote className="answer-key rg-quote">
            <p>{DIAGNOSTICO.proposito}</p>
          </blockquote>
          <div className="theory-solution-grid">
            <div className="theory-solution-left">
              <RgFigure
                src="/img/refactoring-guru/solucao-assinatura.png"
                alt="Diagrama do mecanismo de assinatura: assinantes pedem inscrição à publicadora que mantém subscribers[], addSubscriber e removeSubscriber"
                caption="Mecanismo de assinatura: a publicadora guarda a lista de assinantes e oferece métodos para adicionar e remover"
                className="rg-card-sub"
              />
              <ul className="theory-mech-list">
                {DIAGNOSTICO.mecanismo.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="theory-solution-right">
              <RgFigure
                src="/img/refactoring-guru/solucao-notificacao.png"
                alt="Diagrama da notificação: a publicadora executa notifySubscribers() e chama update() em cada assinante da lista"
                caption="Notificação: no evento, a publicadora chama atualizar (update) em cada assinante"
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

export function ObjetivoRevelado() {
  return (
    <Sheet kicker="Objetivo" title={OBJETIVO.titulo} className="objetivo-sheet result-sheet">
      <div className="objective-hero">
        <div className="answer-key objective-main-key">
          <p>{OBJETIVO.aula}</p>
        </div>
        <RgFigure
          src="/img/refactoring-guru/observer.png"
          alt="Ilustração de abertura do padrão Observer: uma publicadora no palco cercada por assinantes observando com binóculos"
          caption="Observer: publicadora e assinantes"
          className="rg-card-objective"
        />
      </div>
      <div className="discipline-goals">
        <h3>Objetivos da disciplina ({ABERTURA.disciplina})</h3>
        <ul>
          {OBJETIVO.disciplina.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
      <RgCredit compact />
    </Sheet>
  )
}

export function PaperCard({ compact = false }: { compact?: boolean }) {
  const a = ESTACAO2.artigo
  return (
    <div className={`paper-card${compact ? ' paper-card-compact' : ''}`}>
      <p className="paper-fonte-rotulo">{a.fonteRotulo}</p>
      <p className="paper-cite">{a.citacao}</p>
      <p className="paper-primary-link">
        <a className="paper-pdf-btn" href={a.pdfUrl} target="_blank" rel="noopener noreferrer">
          {a.pdfRotulo} ↗
        </a>
      </p>
      <p className="paper-links hint">
        Referência (DOI):{' '}
        <a href={a.doiUrl} target="_blank" rel="noopener noreferrer">
          {a.doiUrl}
        </a>
      </p>
    </div>
  )
}

type ExcerptPair = { original: string; traducao: string }

function isDecouplingParagraph(original: string) {
  return (
    original.startsWith('— Space decoupling') ||
    original.startsWith('— Time decoupling') ||
    original.startsWith('— Synchronization decoupling')
  )
}

function ExcerptPairBlock({
  pair,
  compact = false,
  highlight = false,
  translated = false,
}: {
  pair: ExcerptPair
  compact?: boolean
  highlight?: boolean
  translated?: boolean
}) {
  const classes = [
    'article-excerpt-item',
    compact ? 'article-excerpt-item-compact' : '',
    highlight ? 'article-excerpt-item-highlight' : '',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <div className={classes}>
      {translated ? (
        <p className="article-excerpt-traducao" lang="pt-BR">
          {pair.traducao}
        </p>
      ) : (
        <p className="article-excerpt-text" lang="en">
          {pair.original}
        </p>
      )}
    </div>
  )
}

export function ArticleExcerpt({ compact = false }: { compact?: boolean }) {
  const t = ESTACAO2.trecho
  const [translated, setTranslated] = useState(false)
  return (
    <aside className={`article-excerpt${compact ? ' article-excerpt-compact' : ''}`}>
      <div className="article-excerpt-head">
        <h3 className="article-excerpt-title">Seção 2 do artigo (na íntegra)</h3>
        <button
          type="button"
          className="ghost article-excerpt-toggle"
          aria-pressed={translated}
          onClick={() => setTranslated((v) => !v)}
        >
          {translated ? 'Ver original (inglês)' : 'Traduzir para português'}
        </button>
      </div>
      <p className="article-excerpt-local hint">
        {t.local}
        {translated ? ' · tradução livre' : ''}
      </p>
      <div className="article-excerpt-body">
        {t.paragrafos.map((item) => (
          <ExcerptPairBlock
            key={item.original.slice(0, 48)}
            pair={item}
            compact={compact}
            highlight={isDecouplingParagraph(item.original)}
            translated={translated}
          />
        ))}
      </div>
    </aside>
  )
}

export function StationPrompt({ id, host = false }: { id: 'e1' | 'e2' | 'e3'; host?: boolean }) {
  if (id === 'e1') {
    return (
      <>
        <p className="lead">{ESTACAO1.enunciado}</p>
        {host && (
          <div className="cards2 e1-prompt-grid">
            {ESTACAO1.perguntas.map((q, i) => (
              <article key={q.id} className="concept">
                <small>Papel {i + 1}</small>
                <h3>{q.rotulo}</h3>
                <p className="hint">{q.opcoes.map((o) => o.texto).join(' · ')}</p>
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
        <p className="lead">{ESTACAO2.enunciado}</p>
        <ArticleExcerpt compact={host} />
        {host && (
          <div className="cards2 e2-host-questions">
            <article className="concept">
              <h3>{ESTACAO2.pergunta}</h3>
              <p className="hint">{ESTACAO2.opcoes.map((o) => o.nome).join(' · ')}</p>
              <p className="hint">Marque as opções; justificativa opcional.</p>
            </article>
          </div>
        )}
      </div>
    )
  }
  if (host) {
    return (
      <>
        <p className="lead e3-host-lead">{ESTACAO3.enunciado}</p>
        <div className="cards2 e3-host-cards">
          {ESTACAO3.ordens.map((o) => (
            <article key={o.id} className="e3-host-card">
              <h3>{o.titulo}</h3>
              <pre className="code e3-host-code">{o.codigo}</pre>
            </article>
          ))}
        </div>
        <p className="e3-host-question">{ESTACAO3.pergunta}</p>
      </>
    )
  }
  return (
    <>
      <p className="lead">{ESTACAO3.enunciado}</p>
      <div className="cards2 e3-cards">
        {ESTACAO3.ordens.map((o) => (
          <article key={o.id} className="e3-card">
            <h3>{o.titulo}</h3>
            <Code>{o.codigo}</Code>
          </article>
        ))}
      </div>
      <p>{ESTACAO3.pergunta}</p>
    </>
  )
}

export function PlatformReveal() {
  return (
    <Sheet kicker={REVELACAO.kicker} title={REVELACAO.titulo} className="reveal-sheet">
      <p className="lead">{REVELACAO.frase}</p>
      <Code big>{REVELACAO.codigo}</Code>
      <div className="cards3 reveal-roles">
        {REVELACAO.papeis.map((p) => (
          <article key={p.papel} className="concept">
            <h3>{p.papel}</h3>
            <p>{p.valor}</p>
          </article>
        ))}
      </div>
    </Sheet>
  )
}

export function E2Explicacao() {
  return (
    <div className="e2-explicacao">
      <p className="e2-explicacao-intro">{ESTACAO2.explicacao}</p>
      <ul className="e2-explicacao-list">
        {ESTACAO2.explicacaoItens.map((item) => (
          <li key={item.nome} className={item.garantido ? 'e2-exp-ok' : 'e2-exp-no'}>
            <span className="e2-exp-mark" aria-hidden="true">
              {item.garantido ? '✔' : '✘'}
            </span>
            <span>
              <b>{item.nome}:</b> {item.definicao} <b>{item.rodada3.slice(0, item.rodada3.indexOf(':') + 1)}</b>
              {item.rodada3.slice(item.rodada3.indexOf(':') + 1)}
            </span>
          </li>
        ))}
      </ul>
      <p className="e2-explicacao-nota">{ESTACAO2.explicacaoNota}</p>
    </div>
  )
}
