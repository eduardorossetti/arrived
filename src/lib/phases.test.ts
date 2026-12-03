import { expect, it } from 'vitest'

import { FALAS, RODADAS } from './content'
import { bloomProgress, PHASES } from './phases'

it('percorre os seis níveis em ordem, com 21 fases, timers e falas definidos', () => {
  expect(PHASES).toHaveLength(21)
  expect([...new Set(PHASES.flatMap((p) => (p.bloom ? [p.bloom] : [])))]).toEqual([
    'Lembrar',
    'Entender',
    'Aplicar',
    'Analisar',
    'Avaliar',
    'Criar',
  ])
  expect(PHASES.filter((p) => p.timer).map((p) => [p.id, p.timer])).toEqual([
    ['palavra', 30],
    ['r1', 40],
    ['r2', 40],
    ['r3', 40],
    ['e1', 60],
    ['e2', 120],
    ['e3', 60],
    ['encomenda', 120],
  ])
  expect(PHASES.find((p) => p.id === 'r3_resultado')?.step).toBe('voto')
  const muralIdx = PHASES.findIndex((p) => p.id === 'mural')
  const podioIdx = PHASES.findIndex((p) => p.id === 'podio')
  const relatorioIdx = PHASES.findIndex((p) => p.id === 'relatorio')
  expect(podioIdx).toBe(muralIdx + 1)
  expect(relatorioIdx).toBe(podioIdx + 1)
  expect(PHASES[podioIdx]).toEqual({ id: 'podio', titulo: 'Pódio final' })
  expect(PHASES.every((p) => Boolean(FALAS[p.id]))).toBe(true)
  expect(PHASES.find((p) => p.id === 'r1')?.titulo).toBe('Rodada 1 — Ir à loja')
  expect(PHASES.find((p) => p.id === 'r2')?.titulo).toBe('Rodada 2 — A loja avisa todo mundo')
  expect(PHASES.find((p) => p.id === 'r3')?.titulo).toBe('Rodada 3 — Assinatura')
  for (const r of RODADAS) {
    expect(PHASES.find((p) => p.id === r.id)?.titulo).toBe(r.nome)
  }
})

it('régua de Bloom identifica atual, anteriores e futuros, inclusive nas pausas e no relatório', () => {
  expect(bloomProgress('abertura').map((b) => b.state)).toEqual(Array(6).fill('future'))
  expect(bloomProgress('r1')[1].state).toBe('current')
  expect(bloomProgress('r3_resultado')[1].state).toBe('current')
  expect(bloomProgress('diagnostico').map((b) => b.state)).toEqual([
    'done',
    'done',
    'future',
    'future',
    'future',
    'future',
  ])
  expect(bloomProgress('e2').map((b) => b.state)).toEqual(['done', 'done', 'done', 'current', 'future', 'future'])
  expect(bloomProgress('mural').map((b) => b.state)).toEqual(['done', 'done', 'done', 'done', 'done', 'current'])
  expect(bloomProgress('podio').every((b) => b.state === 'done')).toBe(true)
  expect(bloomProgress('relatorio').every((b) => b.state === 'done')).toBe(true)
})
