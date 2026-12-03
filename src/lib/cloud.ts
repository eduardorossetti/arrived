/** Chave de comparação: ignora caixa, acentos e espaços extras ("Sequência" = "sequencia"). */
export function normalizeWord(value: unknown): string {
  return typeof value === 'string'
    ? value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim().replace(/\s+/g, ' ')
    : ''
}

/** Forma exibida: mantém os acentos, só uniformiza caixa e espaços ("Sequência" → "sequência"). */
function displayWord(value: string): string {
  return value.normalize('NFC').toLocaleLowerCase('pt-BR').trim().replace(/\s+/g, ' ')
}

const hasAccent = (word: string) => word.normalize('NFD') !== word.normalize('NFD').replace(/\p{M}/gu, '')

/**
 * Agrupa as respostas pela chave sem acento, mas exibe cada grupo com acento sempre que alguém o escreveu
 * assim (a forma correta em português); entre grafias equivalentes, vence a mais usada e depois a alfabética.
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
      const [word] = [...variants].sort(
        ([a, na], [b, nb]) => Number(hasAccent(b)) - Number(hasAccent(a)) || nb - na || a.localeCompare(b, 'pt-BR'),
      )[0]
      return { word, count }
    })
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, 'pt-BR'))
}
