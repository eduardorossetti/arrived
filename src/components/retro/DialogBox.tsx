import { type ReactNode, useEffect, useRef, useState } from 'react'

import { prefersReducedMotion } from './fx'

export function DialogBox({
  text,
  speaker,
  onDone,
  speedMs = 30,
  className = '',
  actions,
}: {
  text: string
  speaker?: string
  onDone?: () => void
  speedMs?: number
  className?: string
  actions?: ReactNode
}) {
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? text.length : 0))
  const doneRef = useRef(onDone)
  doneRef.current = onDone
  const firedRef = useRef(false)

  useEffect(() => {
    firedRef.current = false
    if (prefersReducedMotion() || speedMs <= 0) {
      setShown(text.length)
      firedRef.current = true
      doneRef.current?.()
      return
    }
    setShown(0)
    const id = setInterval(() => {
      setShown((prev) => {
        if (prev >= text.length) {
          clearInterval(id)
          if (!firedRef.current) {
            firedRef.current = true
            doneRef.current?.()
          }
          return prev
        }
        const next = prev + 1
        if (next >= text.length) {
          clearInterval(id)
          if (!firedRef.current) {
            firedRef.current = true
            doneRef.current?.()
          }
        }
        return next
      })
    }, speedMs)
    return () => clearInterval(id)
  }, [text, speedMs])

  const finished = shown >= text.length

  const skip = () => {
    if (finished) return
    setShown(text.length)
    if (!firedRef.current) {
      firedRef.current = true
      doneRef.current?.()
    }
  }

  if (actions) {
    return (
      <section
        className={`retro-dialog retro-dialog-interactive ${finished ? 'retro-dialog-done' : ''} ${className}`.trim()}
        aria-label={speaker ? `${speaker}: ${text}` : text}
      >
        <button type="button" className="retro-dialog-skip-area" onClick={skip}>
          {speaker && <span className="retro-dialog-speaker">{speaker}</span>}
          <span className="retro-dialog-body">
            <span className="retro-dialog-ghost" aria-hidden="true">
              {text}
            </span>
            <span className="retro-dialog-text" aria-live="polite">
              {text.slice(0, shown)}
            </span>
          </span>
        </button>
        <div className="retro-dialog-actions">{actions}</div>
      </section>
    )
  }

  return (
    <button
      type="button"
      className={`retro-dialog ${finished ? 'retro-dialog-done' : ''} ${className}`.trim()}
      aria-label={speaker ? `${speaker}: ${text}` : text}
      onClick={skip}
    >
      {speaker && <span className="retro-dialog-speaker">{speaker}</span>}
      <span className="retro-dialog-body">
        <span className="retro-dialog-ghost" aria-hidden="true">
          {text}
        </span>
        <span className="retro-dialog-text" aria-live="polite">
          {text.slice(0, shown)}
        </span>
      </span>
      <span className="retro-dialog-caret" aria-hidden="true">
        ▼
      </span>
    </button>
  )
}
