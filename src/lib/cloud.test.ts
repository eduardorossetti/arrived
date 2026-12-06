import { expect, it } from 'vitest'

import { countWords, normalizeWord } from './cloud'

it('normalizes case, Unicode diacritics, and whitespace without merging distinct words', () => {
  expect(normalizeWord('  CAFE\u0301  ')).toBe('cafe')
  expect(normalizeWord(' step  by\n step ')).toBe('step by step')
  expect(normalizeWord(null)).toBe('')
})

it('counts frequencies, ignores empty inputs, and sorts deterministically', () => {
  expect(countWords(['Alert', ' alert ', 'ALERT', '', null, 'steps'])).toEqual([
    { word: 'alert', count: 3 },
    { word: 'steps', count: 1 },
  ])
})

it('groups diacritic variants and picks the most frequent spelling, then English alphabetical order', () => {
  expect(countWords(['Caf\u00e9'])).toEqual([{ word: 'caf\u00e9', count: 1 }])
  expect(countWords(['cafe', 'cafe', 'Caf\u00e9'])).toEqual([{ word: 'cafe', count: 3 }])
  expect(countWords(['Caf\u00e9', 'Caf\u00e9', 'cafe'])).toEqual([{ word: 'caf\u00e9', count: 3 }])
  expect(countWords(['cafe', 'CAFE\u0301'])).toEqual([{ word: 'cafe', count: 2 }])
})
