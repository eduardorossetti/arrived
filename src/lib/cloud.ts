/** Comparison key: ignores case, diacritics, and extra whitespace. */
export function normalizeWord(value: unknown): string {
  return typeof value === 'string'
    ? value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('en').trim().replace(/\s+/g, ' ')
    : ''
}

/** Display form: preserves diacritics while normalizing case and whitespace. */
function displayWord(value: string): string {
  return value.normalize('NFC').toLocaleLowerCase('en').trim().replace(/\s+/g, ' ')
}

/**
 * Groups answers by their diacritic-stripped key. The canonical label for each group is
 * the most frequent spelling, breaking ties alphabetically using English collation.
 */
export function countWords(values: unknown[]): { word: string; count: number }[] {
  const groups = new Map<string, { count: number; variants: Map<string, number> }>()
  for (const value of values) {
    const key = normalizeWord(value)
    if (!key) continue
    const shown = displayWord(value as string)
    const group = groups.get(key) ?? { count: 0, variants: new Map<string, number>() }
    group.count++
    group.variants.set(shown, (group.variants.get(shown) ?? 0) + 1)
    groups.set(key, group)
  }
  return [...groups.values()]
    .map(({ count, variants }) => {
      const [word] = [...variants].sort(([a, na], [b, nb]) => nb - na || a.localeCompare(b, 'en'))[0]
      return { word, count }
    })
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, 'en'))
}
