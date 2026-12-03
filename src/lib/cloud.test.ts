import { expect, it } from 'vitest'

import { countWords, normalizeWord } from './cloud'

it('normaliza caixa, acentos Unicode e espaços sem juntar palavras distintas', () => {
  expect(normalizeWord('  SEQUÊNCIA  ')).toBe('sequencia')
  expect(normalizeWord(' passo  a\n passo ')).toBe('passo a passo')
  expect(normalizeWord(null)).toBe('')
})
it('conta frequências, ignora entradas vazias e ordena deterministicamente', () => {
  expect(countWords(['Ação', ' ação ', 'ACAO', '', null, 'passos'])).toEqual([
    { word: 'ação', count: 3 },
    { word: 'passos', count: 1 },
  ])
})
it('exibe a palavra com acento, como foi escrita', () => {
  expect(countWords(['Sequência'])).toEqual([{ word: 'sequência', count: 1 }])
  expect(countWords(['sequencia', 'SEQUÊNCIA'])).toEqual([{ word: 'sequência', count: 2 }])
  // Mesmo que a maioria escreva sem acento, a forma acentuada é a exibida.
  expect(countWords(['logica', 'logica', 'Lógica'])).toEqual([{ word: 'lógica', count: 3 }])
})
