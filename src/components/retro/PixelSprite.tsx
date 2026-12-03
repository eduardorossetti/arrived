import { useMemo } from 'react'

export type SpriteRun = {
  x: number
  y: number
  width: number
  fill: string
}

/** Agrupa pixels contíguos da mesma cor em cada linha para reduzir nós SVG. */
export function compileSpriteRuns(art: readonly string[], palette: Readonly<Record<string, string>>): SpriteRun[] {
  const runs: SpriteRun[] = []
  for (let y = 0; y < art.length; y++) {
    const row = art[y]
    let x = 0
    while (x < row.length) {
      const ch = row[x]
      if (ch === '.') {
        x++
        continue
      }
      let end = x + 1
      while (end < row.length && row[end] === ch) end++
      const fill = palette[ch]
      if (fill) {
        runs.push({ x, y, width: end - x, fill })
      }
      x = end
    }
  }
  return runs
}

export function PixelSprite({
  art,
  palette,
  scale = 3,
  title,
  className = '',
}: {
  art: readonly string[]
  palette: Readonly<Record<string, string>>
  scale?: number
  title?: string
  className?: string
}) {
  const height = art.length
  const width = height > 0 ? art[0].length : 0
  const intScale = Math.max(1, Math.round(scale))
  const runs = useMemo(() => compileSpriteRuns(art, palette), [art, palette])

  const decorative = title === ''
  return (
    <svg
      className={`pixel-sprite ${className}`.trim()}
      viewBox={`0 0 ${width} ${height}`}
      width={width * intScale}
      height={height * intScale}
      shapeRendering="crispEdges"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : (title ?? 'Ilustração pixel art')}
      aria-hidden={decorative ? true : undefined}
    >
      {runs.map((r) => (
        <rect key={`${r.y}-${r.x}`} x={r.x} y={r.y} width={r.width} height={1} fill={r.fill} />
      ))}
    </svg>
  )
}
