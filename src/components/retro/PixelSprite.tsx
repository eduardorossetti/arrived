import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

export type SpriteRun = {
  x: number
  y: number
  width: number
  fill: string
}

/** Merges contiguous same-color pixels per row to reduce SVG rect nodes. */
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

  const { t } = useTranslation('common')
  const decorative = title === ''
  return (
    <svg
      className={`pixel-sprite ${className}`.trim()}
      viewBox={`0 0 ${width} ${height}`}
      width={width * intScale}
      height={height * intScale}
      shapeRendering="crispEdges"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : (title ?? t('pixel_art_alt'))}
      aria-hidden={decorative ? true : undefined}
    >
      {runs.map((r) => (
        <rect key={`${r.y}-${r.x}`} x={r.x} y={r.y} width={r.width} height={1} fill={r.fill} />
      ))}
    </svg>
  )
}
