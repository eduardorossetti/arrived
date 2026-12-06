import { expect, it } from 'vitest'

import { translate } from '../i18n'
import { localizedRounds } from '../i18n/lesson'
import { bloomProgress, PHASES } from './phases'

it('walks through all six levels in order, with 21 phases, timers, and instructor cues defined', () => {
  expect(PHASES).toHaveLength(21)
  expect([...new Set(PHASES.flatMap((p) => (p.bloom ? [p.bloom] : [])))]).toEqual([
    'Remember',
    'Understand',
    'Apply',
    'Analyze',
    'Evaluate',
    'Create',
  ])
  expect(PHASES.filter((p) => p.timer).map((p) => [p.id, p.timer])).toEqual([
    ['word', 30],
    ['r1', 60],
    ['r2', 40],
    ['r3', 40],
    ['e1', 60],
    ['e2', 120],
    ['e3', 60],
    ['order', 120],
  ])
  expect(PHASES.find((p) => p.id === 'r3_result')?.step).toBe('vote')
  const fairIdx = PHASES.findIndex((p) => p.id === 'fair')
  const podiumIdx = PHASES.findIndex((p) => p.id === 'podium')
  const reportIdx = PHASES.findIndex((p) => p.id === 'report')
  expect(podiumIdx).toBe(fairIdx + 1)
  expect(reportIdx).toBe(podiumIdx + 1)
  expect(PHASES[podiumIdx]).toEqual({ id: 'podium' })
  expect(translate('phases:podium')).toBe('Final podium')
  expect(PHASES.every((p) => translate(`host:cues.${p.id}`) !== `cues.${p.id}`)).toBe(true)
  expect(translate('phases:r1')).toBe('Round 1 — Visit the store')
  expect(translate('phases:r2')).toBe('Round 2 — The store notifies everyone')
  expect(translate('phases:r3')).toBe('Round 3 — Subscription')
  for (const r of localizedRounds()) {
    expect(translate(`phases:${r.id}`)).toBe(r.name)
  }
})

it('Bloom ruler identifies current, past, and future levels, including pauses and report', () => {
  expect(bloomProgress('opening').map((b) => b.state)).toEqual(Array(6).fill('future'))
  expect(bloomProgress('r1')[1].state).toBe('current')
  expect(bloomProgress('r3_result')[1].state).toBe('current')
  expect(bloomProgress('diagnosis').map((b) => b.state)).toEqual([
    'done',
    'done',
    'future',
    'future',
    'future',
    'future',
  ])
  expect(bloomProgress('e2').map((b) => b.state)).toEqual(['done', 'done', 'done', 'current', 'future', 'future'])
  expect(bloomProgress('fair').map((b) => b.state)).toEqual(['done', 'done', 'done', 'done', 'done', 'current'])
  expect(bloomProgress('podium').every((b) => b.state === 'done')).toBe(true)
  expect(bloomProgress('report').every((b) => b.state === 'done')).toBe(true)
})
