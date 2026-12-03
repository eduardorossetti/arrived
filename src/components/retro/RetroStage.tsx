import type { ReactNode } from 'react'

export function RetroStage({
  kicker,
  title,
  children,
  className = '',
  showHorizon = false,
}: {
  kicker?: string
  title?: ReactNode
  children?: ReactNode
  className?: string
  showHorizon?: boolean
}) {
  return (
    <section className={`retro-stage ${showHorizon ? 'retro-stage-horizon' : ''} ${className}`.trim()}>
      {kicker && <p className="retro-kicker">{kicker}</p>}
      {title && <h2 className="retro-title">{title}</h2>}
      {children}
    </section>
  )
}
