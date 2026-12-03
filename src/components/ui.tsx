import { type ReactNode, useEffect, useState } from 'react'

import QRCode from 'qrcode'

import { bloomProgress } from '../lib/phases'

export function Timer({
  remaining,
  total,
  paused = false,
  waiting = false,
}: {
  remaining: number | null
  total: number | null
  paused?: boolean
  waiting?: boolean
}) {
  if (remaining === null || total === null) return null
  const s = Math.ceil(remaining)
  const label = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  const state = s === 0 ? 'timer-done' : paused ? 'timer-paused' : s <= 10 ? 'timer-low' : ''
  return (
    <div className={`timer ${state}`} role="timer" aria-live="off">
      {paused && s > 0 && <span className="timer-badge">{waiting ? 'Aguardando início' : '⏸ Pausado'}</span>}
      <div className="timer-bar">
        <div className="timer-fill" style={{ width: `${Math.min(100, (total > 0 ? remaining / total : 0) * 100)}%` }} />
      </div>
      <span className="timer-label">{s === 0 ? 'Tempo esgotado' : label}</span>
    </div>
  )
}

export function QR({ value, size = 220 }: { value: string; size?: number }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    QRCode.toDataURL(value, { margin: 1, width: size * 2, color: { dark: '#14213d', light: '#ffffff' } }).then(setSrc)
  }, [value, size])
  return (
    <div className="qr" style={{ width: `min(${size}px, 25dvh)`, aspectRatio: '1' }}>
      {src && <img src={src} alt={`QR code para ${value}`} width={size} height={size} />}
    </div>
  )
}

/** Painel de conteúdo da tela. */
export function Sheet({
  kicker,
  title,
  children,
  className = '',
}: {
  kicker?: string
  title?: ReactNode
  children?: ReactNode
  className?: string
}) {
  return (
    <section className={`sheet ${className}`}>
      {kicker && <p className="kicker">{kicker}</p>}
      {title && <h2 className="sheet-title">{title}</h2>}
      {children}
    </section>
  )
}

export function BloomRail({ phase }: { phase: string }) {
  return (
    <nav className="bloom-rail" aria-label="Percurso de Bloom">
      <ol>
        {bloomProgress(phase).map((b, i) => (
          <li key={b.level} className={`bloom-${b.state}`} aria-current={b.state === 'current' ? 'step' : undefined}>
            <span aria-hidden>{b.state === 'done' ? '✓' : i + 1}</span> {b.level}
            <small>{b.state === 'done' ? 'Concluído' : b.state === 'current' ? 'Em atividade' : 'A seguir'}</small>
          </li>
        ))}
      </ol>
    </nav>
  )
}

export function Code({ children, big }: { children: string; big?: boolean }) {
  return <pre className={`code ${big ? 'code-big' : ''}`}>{children}</pre>
}

export function Bar({
  label,
  value,
  total,
  correct,
}: {
  label: string
  value: number
  total: number
  correct?: boolean
}) {
  const p = total === 0 ? 0 : value / total
  return (
    <div className={`bar-row ${correct ? 'bar-correct' : ''}`}>
      <span className="bar-label">{label}</span>
      <div className="bar-track">
        <div className="bar-fill" style={{ width: `${p * 100}%` }} />
      </div>
      <span className="bar-value">
        {value} <small>({Math.round(p * 100)}%)</small>
      </span>
    </div>
  )
}

export function Counter({ done, total, label = 'enviaram' }: { done: number; total: number; label?: string }) {
  return (
    <div className="counter">
      <strong>{done}</strong>
      <span>de {total}</span>
      <small>{label}</small>
    </div>
  )
}
